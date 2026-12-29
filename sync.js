/**
 * Private GitHub Repo Cloud Sync & iPhone Shortcuts Webhook Parser
 *
 * Uses a private GitHub repository (e.g. atrophes/hsbc-pulse-rc-data):
 *  - iPhone Shortcuts (Apple Pay Transaction / #HSBCnotice SMS) sends 1 simple
 *    POST request to /repos/{owner}/{repo}/issues with a fine-grained PAT.
 *  - This web app pulls open webhook issues, parses & deduplicates them
 *    (merging Apple Pay + SMS alerts for the same spend), merges with
 *    ledger.json in the private repo, saves back to ledger.json, and closes
 *    processed issues.
 */

import { classifyMerchant } from './importer.js';

const GH_API = 'https://api.github.com';

export const DEFAULT_SYNC_CONFIG = {
  repo: 'atrophes/hsbc-pulse-rc-data',
  token: '',
  autoSyncOnLoad: true,
  lastSyncedAt: '',
};

function utf8ToBase64(str) {
  const bytes = new TextEncoder().encode(str);
  let bin = '';
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin);
}

function base64ToUtf8(b64) {
  const bin = atob((b64 || '').replace(/\s+/g, ''));
  const bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0));
  return new TextDecoder().decode(bytes);
}

function ghHeaders(token) {
  return {
    Authorization: `Bearer ${token.trim()}`,
    Accept: 'application/vnd.github+json',
    'Content-Type': 'application/json',
    'X-GitHub-Api-Version': '2022-11-28',
  };
}

function normalizeCurrency(raw) {
  const s = (raw || '').toUpperCase().trim();
  if (s === 'CNY' || s === '¥' || s === 'RMB' || s.includes('人民币') || s.includes('人民幣')) return 'RMB';
  if (s === 'HK$' || s === 'HKD' || s.includes('港币') || s.includes('港幣')) return 'HKD';
  if (s === 'MOP' || s.includes('澳门') || s.includes('澳門')) return 'MOP';
  if (s === 'JPY' || s.includes('日元')) return 'JPY';
  if (s === 'USD' || s === '$') return 'USD';
  return s || 'RMB';
}

function parseAmountAndCurrency(raw) {
  const text = String(raw || '').trim();
  // Match "¥125.50", "CNY 125.50", "RMB 1,250.00", "HKD 450.00", "HK$450.00", "125.50 RMB"
  let m = text.match(/(HK\$|HKD|RMB|CNY|MOP|USD|JPY|EUR|GBP|¥|人民币|人民幣|港币|港幣)\s*([\d,]+(?:\.\d{1,2})?)/i);
  if (m) {
    return {
      currency: normalizeCurrency(m[1]),
      amount: parseFloat(m[2].replace(/,/g, '')),
    };
  }
  m = text.match(/([\d,]+(?:\.\d{1,2})?)\s*(HKD|RMB|CNY|MOP|USD|JPY|EUR|GBP|元|人民币|港币)/i);
  if (m) {
    return {
      currency: normalizeCurrency(m[2] === '元' ? 'RMB' : m[2]),
      amount: parseFloat(m[1].replace(/,/g, '')),
    };
  }
  m = text.match(/([\d,]+(?:\.\d{1,2})?)/);
  if (m) {
    return { currency: 'RMB', amount: parseFloat(m[1].replace(/,/g, '')) };
  }
  return null;
}

/**
 * Parse a single iPhone Shortcut webhook issue into a transaction object.
 * Supports:
 *  1) JSON body from Apple Pay Wallet Shortcut:
 *     {"source":"apple_pay","merchant":"OLE SUPERMARKET","amount":"¥125.50","date":"2026-12-29"}
 *  2) Plain text / key=value body from Apple Pay Shortcut
 *  3) Raw #HSBCnotice SMS text (English or Chinese):
 *     "#HSBCnotice: Card ending X1234 was used for RMB 1,250.00 at SHENZHEN OLE on 29-DEC-2026"
 */
export function parseWebhookIssue(issue) {
  const title = String(issue.title || '').trim();
  const body = String(issue.body || '').trim();
  const createdDate = String(issue.created_at || new Date().toISOString()).slice(0, 10);
  const combined = `${title}\n${body}`;

  const isApplePaySignal =
    /APPLE[\s_-]?PAY/i.test(title) || /"source"\s*:\s*"apple_pay"/i.test(body);

  // 1. Try JSON payload first
  let json = null;
  if (body.startsWith('{')) {
    try {
      json = JSON.parse(body);
    } catch {
      json = null;
    }
  }

  let merchant = '';
  let amount = 0;
  let currency = 'RMB';
  let txDate = createdDate;
  let source = isApplePaySignal ? 'apple_pay' : 'hsbc_sms';

  if (json && typeof json === 'object') {
    merchant = String(json.merchant || json.name || json.description || '').trim();
    const parsedAmt = parseAmountAndCurrency(
      json.currency ? `${json.currency} ${json.amount}` : json.amount
    );
    if (parsedAmt) {
      amount = parsedAmt.amount;
      currency = json.currency ? normalizeCurrency(json.currency) : parsedAmt.currency;
    }
    if (json.date && /^\d{4}-\d{2}-\d{2}/.test(String(json.date))) {
      txDate = String(json.date).slice(0, 10);
    }
    if (json.source) source = String(json.source).toLowerCase();
  } else {
    // 2. Parse HSBC SMS or plain-text Shortcut format
    const parsedAmt = parseAmountAndCurrency(combined);
    if (parsedAmt) {
      amount = parsedAmt.amount;
      currency = parsedAmt.currency;
    }

    // Extract merchant from common HSBC SMS patterns:
    // EN: "... for RMB 1,250.00 at MERCHANT NAME on 29-DEC-2026 ..."
    // ZH: "... 於/在 MERCHANT NAME 簽賬/消费 RMB 1,250.00 ..."
    const enMerchant = combined.match(/\bat\s+([A-Za-z0-9\s\-\.\*\/&'#\u4e00-\u9fff]+?)(?:\s+on\s+\d|\s+at\s+\d|[.\n]|$)/i);
    const zhMerchant = combined.match(/(?:於|于|在)\s*([^\n，,。]+?)\s*(?:簽賬|签账|消费|消費|交易)/);
    const kvMerchant = combined.match(/(?:merchant|商户|商戶)\s*[:=]\s*([^\n|]+)/i);
    const pipeParts = title.includes('|') ? title.split('|').map((s) => s.trim()) : [];

    if (kvMerchant) {
      merchant = kvMerchant[1].trim();
    } else if (enMerchant) {
      merchant = enMerchant[1].trim();
    } else if (zhMerchant) {
      merchant = zhMerchant[1].trim();
    } else if (pipeParts.length >= 4) {
      merchant = pipeParts[3];
    } else {
      merchant = title.replace(/^(APPLEPAY|HSBC_SMS|HSBC|SMS)\s*[:|-]?\s*/i, '').trim() || 'HSBC Pulse Spend';
    }
  }

  if (!amount || Number.isNaN(amount) || amount <= 0) return null;

  const auto = classifyMerchant(merchant, currency);
  const channel = source === 'apple_pay' || isApplePaySignal ? 'apple_pay' : auto.channel;
  const region = auto.region;

  return {
    id: `gh-${issue.number}`,
    webhookIssueNumber: issue.number,
    source,
    txDate,
    postDate: txDate,
    merchant: merchant || 'HSBC Pulse Spend',
    currency,
    amount,
    region,
    channel,
    isTravelBooking: auto.isTravelBooking,
    actualBaseRc: 0,
    actualWorldRc: 0,
    actualPromoRc: 0,
    actualGuruRc: 0,
    notes:
      source === 'apple_pay'
        ? `Auto-captured via iPhone Apple Pay Shortcut (#${issue.number})`
        : `Auto-captured via #HSBCnotice SMS Shortcut (#${issue.number})`,
  };
}

function dayDiff(d1, d2) {
  const t1 = Date.parse(`${d1}T00:00:00Z`);
  const t2 = Date.parse(`${d2}T00:00:00Z`);
  if (Number.isNaN(t1) || Number.isNaN(t2)) return 999;
  return Math.abs(t1 - t2) / 86_400_000;
}

/**
 * Merge incoming transactions into existing ledger with smart deduplication:
 *  - Exact ID match is skipped.
 *  - If an Apple Pay capture and an HSBC SMS capture share the same amount & currency
 *    within +/- 1 day, merge into ONE transaction preserving channel = 'apple_pay'.
 */
export function mergeTransactionsWithDedup(existing, incoming) {
  const merged = existing.map((t) => ({ ...t }));
  let addedCount = 0;
  let mergedDupCount = 0;

  for (const inc of incoming) {
    if (merged.some((t) => t.id === inc.id)) continue;

    const dup = merged.find(
      (t) =>
        t.currency === inc.currency &&
        Math.abs(Number(t.amount) - Number(inc.amount)) < 0.01 &&
        dayDiff(t.txDate, inc.txDate) <= 1 &&
        (t.source !== inc.source || t.merchant.toUpperCase() === inc.merchant.toUpperCase())
    );

    if (dup) {
      // Preserve Apple Pay channel if either capture came from Apple Pay Wallet
      if (inc.channel === 'apple_pay') {
        dup.channel = 'apple_pay';
      }
      if (inc.merchant && inc.merchant.length > dup.merchant.length) {
        dup.merchant = inc.merchant;
      }
      dup.notes = `${dup.notes ? `${dup.notes} | ` : ''}Merged #${inc.webhookIssueNumber || 'dup'}`;
      mergedDupCount += 1;
    } else {
      merged.push(inc);
      addedCount += 1;
    }
  }

  return { transactions: merged, addedCount, mergedDupCount };
}

/**
 * Full 2-way sync with private GitHub repo:
 *  1. Read ledger.json (if present).
 *  2. Fetch open webhook issues from iPhone Shortcuts.
 *  3. Parse & deduplicate new webhook transactions into the ledger.
 *  4. Write updated ledger.json back to the private repo.
 *  5. Close processed webhook issues so they are never re-imported.
 */
export async function syncWithPrivateRepo({ repo, token, localTransactions, localSettings, localRcAccount }) {
  const cleanRepo = (repo || '').trim();
  const cleanToken = (token || '').trim();
  if (!cleanRepo || !cleanRepo.includes('/')) {
    throw new Error('Invalid repository format. Use owner/repo (e.g. atrophes/hsbc-pulse-rc-data).');
  }
  if (!cleanToken) {
    throw new Error('Please enter your GitHub Personal Access Token (PAT) first.');
  }

  const headers = ghHeaders(cleanToken);

  // Step 1: Read ledger.json
  let remoteSha = null;
  let remoteLedger = null;
  const fileRes = await fetch(`${GH_API}/repos/${cleanRepo}/contents/ledger.json`, { headers });
  if (fileRes.ok) {
    const fileJson = await fileRes.json();
    remoteSha = fileJson.sha;
    remoteLedger = JSON.parse(base64ToUtf8(fileJson.content));
  } else if (fileRes.status !== 404) {
    const errText = await fileRes.text();
    throw new Error(`GitHub read failed (${fileRes.status}): ${errText.slice(0, 160)}`);
  }

  // Step 2: Fetch open iPhone Shortcut webhook issues
  const issuesRes = await fetch(
    `${GH_API}/repos/${cleanRepo}/issues?state=open&per_page=100&sort=created&direction=asc`,
    { headers }
  );
  if (!issuesRes.ok) {
    const errText = await issuesRes.text();
    throw new Error(`GitHub issues read failed (${issuesRes.status}): ${errText.slice(0, 160)}`);
  }
  const openIssues = (await issuesRes.json()).filter((i) => !i.pull_request);

  const parsedWebhooks = [];
  const processedIssueNumbers = [];
  for (const issue of openIssues) {
    const parsed = parseWebhookIssue(issue);
    if (parsed) {
      parsedWebhooks.push(parsed);
      processedIssueNumbers.push(issue.number);
    }
  }

  // Step 3: Merge remote ledger + local ledger + webhook events
  const baseList = remoteLedger?.transactions?.length ? remoteLedger.transactions : localTransactions;
  const firstMerge = mergeTransactionsWithDedup(baseList, localTransactions);
  const finalMerge = mergeTransactionsWithDedup(firstMerge.transactions, parsedWebhooks);

  const syncedPayload = {
    updatedAt: new Date().toISOString(),
    settings: localSettings,
    rcAccount: localRcAccount,
    transactions: finalMerge.transactions,
  };

  // Step 4: Save updated ledger.json back to private repo
  const putBody = {
    message: `sync: ${finalMerge.transactions.length} transactions (+${finalMerge.addedCount} webhook)`,
    content: utf8ToBase64(JSON.stringify(syncedPayload, null, 2)),
  };
  if (remoteSha) putBody.sha = remoteSha;

  const putRes = await fetch(`${GH_API}/repos/${cleanRepo}/contents/ledger.json`, {
    method: 'PUT',
    headers,
    body: JSON.stringify(putBody),
  });
  if (!putRes.ok) {
    const errText = await putRes.text();
    throw new Error(`GitHub save failed (${putRes.status}): ${errText.slice(0, 160)}`);
  }

  // Step 5: Close processed webhook issues
  for (const num of processedIssueNumbers) {
    await fetch(`${GH_API}/repos/${cleanRepo}/issues/${num}`, {
      method: 'PATCH',
      headers,
      body: JSON.stringify({ state: 'closed' }),
    });
  }

  return {
    transactions: finalMerge.transactions,
    webhookImported: finalMerge.addedCount,
    webhookMerged: finalMerge.mergedDupCount,
    syncedAt: syncedPayload.updatedAt,
  };
}

/**
 * Send a simulated iPhone Apple Pay Shortcut POST directly to the private repo
 * so the user can verify end-to-end webhook ingestion in 1 click.
 */
export async function sendTestWebhook({ repo, token }) {
  const cleanRepo = (repo || '').trim();
  const cleanToken = (token || '').trim();
  if (!cleanRepo || !cleanToken) {
    throw new Error('Configure your private repo and GitHub PAT first.');
  }
  const today = new Date().toISOString().slice(0, 10);
  const res = await fetch(`${GH_API}/repos/${cleanRepo}/issues`, {
    method: 'POST',
    headers: ghHeaders(cleanToken),
    body: JSON.stringify({
      title: `APPLEPAY | TEST | ${today}`,
      body: JSON.stringify({
        source: 'apple_pay',
        merchant: 'APPLEPAY SHENZHEN TEST COFFEE',
        amount: '38.00',
        currency: 'RMB',
        date: today,
      }),
    }),
  });
  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Test webhook failed (${res.status}): ${errText.slice(0, 160)}`);
  }
  return res.json();
}
