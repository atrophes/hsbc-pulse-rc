/**
 * Client-Side HSBC Statement Importer (CSV, Pasted Statement Text, and PDF eStatements)
 *
 * Runs 100% locally in the browser — statement data never leaves the user's device.
 */

let pdfjsPromise = null;

async function loadPdfJs() {
  if (!pdfjsPromise) {
    pdfjsPromise = import('https://cdn.jsdelivr.net/npm/pdfjs-dist@4.8.69/build/pdf.min.mjs').then(
      (pdfjs) => {
        pdfjs.GlobalWorkerOptions.workerSrc =
          'https://cdn.jsdelivr.net/npm/pdfjs-dist@4.8.69/build/pdf.worker.min.mjs';
        return pdfjs;
      }
    );
  }
  return pdfjsPromise;
}

/**
 * Auto-classify HSBC statement merchant description into payment channel & region.
 */
export function classifyMerchant(description, currency = 'RMB') {
  const text = (description || '').toUpperCase();
  const curr = (currency || 'RMB').toUpperCase();

  const isExcluded =
    /\b(TOP[\s-]?UP|RELOAD|OCTOPUS|FPS|P2P|ANNUAL FEE|FINANCE CHARGE|LATE CHARGE|INTEREST|CASH ADVANCE|TAX|IRD|BILL PAY|AUTOPAY PAYMENT|PAYMENT RECEIVED|THANK YOU)\b/.test(
      text
    ) || /充值|转账|繳費|交稅|還款/.test(description || '');

  const isTravelBooking =
    /\b(AIRLINE|AIRWAYS|CATHAY|ANA|JAL|HOTEL|MARRIOTT|HILTON|HYATT|IHG|ACCOR|TRIP\.COM|CTRIP|AGODA|BOOKING\.COM|EXPEDIA|CRUISE|KLOOK)\b/.test(
      text
    ) || /航空|酒店|携程|飛豬|去哪兒/.test(description || '');

  let channel = 'pos_physical';
  if (isExcluded) {
    channel = 'excluded';
  } else if (/\b(APPLE\s?PAY|APPLEPAY|GOOGLE\s?PAY|SAMSUNG\s?PAY|HUAWEI\s?PAY|QUICKPASS\s?NFC)\b/.test(text)) {
    channel = 'apple_pay';
  } else if (/\b(QR|CLOUDQUICKPASS|UNIONPAY\s?QR|REWARD\+?\s?QR)\b/.test(text) || /云闪付|銀聯二維碼/.test(description || '')) {
    channel = /\b(TAOBAO|TMALL|PDD|PINDUODUO)\b/.test(text) || /淘宝|天猫|拼多多/.test(description || '')
      ? 'taobao_unionpay'
      : 'unionpay_qr';
  } else if (/\b(TAOBAO|TMALL)\b/.test(text) || /淘宝|天猫/.test(description || '')) {
    channel = /\b(UNIONPAY|CUP)\b/.test(text) ? 'taobao_unionpay' : 'wechat_alipay';
  } else if (/\b(WECHAT|TENPAY|ALIPAY)\b/.test(text) || /微信|支付宝|財付通/.test(description || '')) {
    channel = 'wechat_alipay';
  } else if (isTravelBooking) {
    channel = 'travel_booking';
  } else if (/\b(ONLINE|WWW\.|\.COM|APP STORE|AMAZON|JD\.COM|MEITUAN)\b/.test(text)) {
    channel = 'online';
  }

  let region = 'hk';
  if (curr === 'RMB' || curr === 'CNY') {
    region = 'mainland';
  } else if (curr === 'MOP' || /\bMACAU\b|澳門/.test(text)) {
    region = 'macau';
  } else if (curr !== 'HKD') {
    region = 'overseas';
  } else if (/\b(SHENZHEN|GUANGZHOU|SHANGHAI|BEIJING|CHINA|CN)\b/.test(text)) {
    region = 'mainland';
  }

  return { channel, region, isTravelBooking };
}

function makeId(prefix = 'imp') {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

/**
 * Parse RFC-4180 CSV text (supports both our template & HSBC Online Banking exports).
 */
export function parseCsvText(csvText) {
  const rows = [];
  let row = [];
  let field = '';
  let inQuotes = false;

  for (let i = 0; i < csvText.length; i += 1) {
    const ch = csvText[i];
    const next = csvText[i + 1];
    if (inQuotes) {
      if (ch === '"' && next === '"') {
        field += '"';
        i += 1;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        field += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      row.push(field.trim());
      field = '';
    } else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && next === '\n') i += 1;
      row.push(field.trim());
      if (row.some((cell) => cell !== '')) rows.push(row);
      row = [];
      field = '';
    } else {
      field += ch;
    }
  }
  if (field !== '' || row.length > 0) {
    row.push(field.trim());
    if (row.some((cell) => cell !== '')) rows.push(row);
  }

  if (rows.length < 2) return [];

  const headers = rows[0].map((h) => h.toLowerCase().replace(/[^a-z0-9_]/g, ''));
  const idx = (names) => {
    for (const n of names) {
      const i = headers.indexOf(n);
      if (i !== -1) return i;
    }
    return -1;
  };

  const iTxDate = idx(['tx_date', 'txdate', 'transactiondate', 'date']);
  const iPostDate = idx(['post_date', 'postdate', 'postingdate']);
  const iMerchant = idx(['merchant', 'description', 'details', 'transactiondescription']);
  const iCurrency = idx(['currency', 'curr', 'ccy']);
  const iAmount = idx(['amount', 'billingamount', 'debit', 'hkd', 'rmb']);
  const iRegion = idx(['region']);
  const iChannel = idx(['channel']);
  const iActBase = idx(['actual_base_rc', 'actualbaserc', 'baserc']);
  const iActWorld = idx(['actual_world_rc', 'actualworldrc', 'worldrc']);
  const iActPromo = idx(['actual_promo_rc', 'actualpromorc', 'promorc']);
  const iActGuru = idx(['actual_guru_rc', 'actualgururc', 'gururc']);
  const iNotes = idx(['notes', 'note', 'remarks']);

  const parsed = [];
  for (let r = 1; r < rows.length; r += 1) {
    const cols = rows[r];
    const rawAmt = (iAmount >= 0 ? cols[iAmount] : '').replace(/[^\d.-]/g, '');
    const amount = Math.abs(parseFloat(rawAmt));
    if (!amount || Number.isNaN(amount)) continue;

    // Skip credit/repayment lines if explicitly negative in HSBC export
    if (rawAmt.startsWith('-') && /PAYMENT|CR/i.test(cols[iMerchant] || '')) continue;

    const merchant = (iMerchant >= 0 ? cols[iMerchant] : 'Unknown Merchant') || 'Unknown Merchant';
    const currency = ((iCurrency >= 0 ? cols[iCurrency] : '') || 'RMB').toUpperCase();
    const txDate = normalizeDate(iTxDate >= 0 ? cols[iTxDate] : '');
    const postDate = normalizeDate(iPostDate >= 0 ? cols[iPostDate] : '') || txDate;
    const auto = classifyMerchant(merchant, currency);

    parsed.push({
      id: makeId('csv'),
      txDate,
      postDate,
      merchant,
      currency,
      amount,
      region: (iRegion >= 0 && cols[iRegion] ? cols[iRegion].toLowerCase() : auto.region),
      channel: (iChannel >= 0 && cols[iChannel] ? cols[iChannel].toLowerCase() : auto.channel),
      isTravelBooking: auto.isTravelBooking,
      actualBaseRc: parseFloat(iActBase >= 0 ? cols[iActBase] : '0') || 0,
      actualWorldRc: parseFloat(iActWorld >= 0 ? cols[iActWorld] : '0') || 0,
      actualPromoRc: parseFloat(iActPromo >= 0 ? cols[iActPromo] : '0') || 0,
      actualGuruRc: parseFloat(iActGuru >= 0 ? cols[iActGuru] : '0') || 0,
      notes: (iNotes >= 0 ? cols[iNotes] : '') || 'Imported from CSV',
    });
  }

  return parsed;
}

const MONTHS = {
  JAN: '01', FEB: '02', MAR: '03', APR: '04', MAY: '05', JUN: '06',
  JUL: '07', AUG: '08', SEP: '09', OCT: '10', NOV: '11', DEC: '12',
};

function normalizeDate(raw, defaultYear = '2026') {
  const s = (raw || '').trim();
  if (!s) return `${defaultYear}-12-01`;
  // YYYY-MM-DD or YYYY/MM/DD
  let m = s.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})$/);
  if (m) return `${m[1]}-${m[2].padStart(2, '0')}-${m[3].padStart(2, '0')}`;
  // DD/MM/YYYY
  m = s.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{4})$/);
  if (m) return `${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`;
  // DD MMM YYYY or DD MMM (HSBC HK statement format e.g. "04 DEC" or "04DEC26")
  m = s.toUpperCase().match(/^(\d{1,2})\s?([A-Z]{3})(?:\s?(\d{2,4}))?$/);
  if (m && MONTHS[m[2]]) {
    const yr = m[3] ? (m[3].length === 2 ? `20${m[3]}` : m[3]) : defaultYear;
    return `${yr}-${MONTHS[m[2]]}-${m[1].padStart(2, '0')}`;
  }
  return `${defaultYear}-12-01`;
}

/**
 * Parse copied HSBC statement text (from PDF eStatement or Online Banking screen).
 * Detects HKD vs RMB sub-account headers automatically.
 */
export function parseStatementText(text, defaultYear = '2026') {
  const lines = (text || '')
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  let currentCurrency = 'HKD';
  const results = [];

  // Match HSBC HK lines like:
  // "03 DEC 04 DEC APPLEPAY SHENZHEN SUPERMARKET 1,250.00"
  // "2026-12-03 2026-12-04 MERCHANT NAME RMB 1,250.00"
  const hsbcPattern =
    /^(\d{1,2}\s?[A-Z]{3}(?:\s?\d{2,4})?|\d{4}[-/]\d{2}[-/]\d{2})\s+(?:(\d{1,2}\s?[A-Z]{3}(?:\s?\d{2,4})?|\d{4}[-/]\d{2}[-/]\d{2})\s+)?(.+?)\s+(?:(HKD|RMB|CNY|MOP|USD|JPY)\s+)?([\d,]+\.\d{2})(\s?CR)?$/i;

  for (const line of lines) {
    if (/(RMB|RENMINBI|人民币|人民幣)\s*(ACCOUNT|SUB-ACCOUNT|交易|戶口|账户)/i.test(line)) {
      currentCurrency = 'RMB';
      continue;
    }
    if (/(HKD|HONG KONG DOLLAR|港幣|港币)\s*(ACCOUNT|SUB-ACCOUNT|交易|戶口|账户)/i.test(line)) {
      currentCurrency = 'HKD';
      continue;
    }

    const match = line.match(hsbcPattern);
    if (!match) continue;

    const [, d1, d2, rawMerchant, explicitCurr, rawAmt, isCredit] = match;
    if (isCredit) continue; // skip repayments/credits

    const merchant = rawMerchant.replace(/\s+/g, ' ').trim();
    if (/^(PREVIOUS BALANCE|STATEMENT BALANCE|MINIMUM PAYMENT|TOTAL)/i.test(merchant)) continue;

    const amount = parseFloat(rawAmt.replace(/,/g, ''));
    if (!amount || Number.isNaN(amount)) continue;

    const currency = (explicitCurr || currentCurrency).toUpperCase().replace('CNY', 'RMB');
    const txDate = normalizeDate(d1, defaultYear);
    const postDate = d2 ? normalizeDate(d2, defaultYear) : txDate;
    const auto = classifyMerchant(merchant, currency);

    results.push({
      id: makeId('stmt'),
      txDate,
      postDate,
      merchant,
      currency,
      amount,
      region: auto.region,
      channel: auto.channel,
      isTravelBooking: auto.isTravelBooking,
      actualBaseRc: 0,
      actualWorldRc: 0,
      actualPromoRc: 0,
      actualGuruRc: 0,
      notes: 'Imported from statement text',
    });
  }

  return results;
}

/**
 * Parse an HSBC HK PDF eStatement file completely client-side via PDF.js.
 * Supports password-protected HSBC eStatements (e.g. HKID / DOB password).
 */
export async function parsePdfStatement(file, defaultYear = '2026', password = '') {
  const pdfjs = await loadPdfJs();
  const data = new Uint8Array(await file.arrayBuffer());
  const loadParams = password ? { data, password } : { data };
  const pdf = await pdfjs.getDocument(loadParams).promise;
  let fullText = '';

  for (let p = 1; p <= pdf.numPages; p += 1) {
    const page = await pdf.getPage(p);
    const content = await page.getTextContent();
    // Reconstruct visual lines by Y-coordinate buckets
    const lineBuckets = new Map();
    for (const item of content.items) {
      if (!('str' in item) || !item.str.trim()) continue;
      const y = Math.round(item.transform[5] / 3) * 3;
      if (!lineBuckets.has(y)) lineBuckets.set(y, []);
      lineBuckets.get(y).push({ x: item.transform[4], str: item.str });
    }
    const sortedYs = [...lineBuckets.keys()].sort((a, b) => b - a);
    for (const y of sortedYs) {
      const lineStr = lineBuckets
        .get(y)
        .sort((a, b) => a.x - b.x)
        .map((i) => i.str)
        .join(' ');
      fullText += `${lineStr}\n`;
    }
  }

  return {
    rawText: fullText,
    transactions: parseStatementText(fullText, defaultYear),
  };
}
