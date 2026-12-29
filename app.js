import {
  CHANNELS,
  CHANNEL_MAP,
  DEFAULT_RC_ACCOUNT,
  DEFAULT_SETTINGS,
  REGIONS,
  SAMPLE_TRANSACTIONS,
  evaluateLedger,
  reconcileRcAccount,
  simulatePurchase,
} from './engine.js';
import { TRANSLATIONS } from './i18n.js';
import { parseCsvText, parsePdfStatement, parseStatementText } from './importer.js';
import { DEFAULT_SYNC_CONFIG, sendTestWebhook, syncWithPrivateRepo } from './sync.js';

const STORAGE_TX_KEY = 'hsbc_pulse_rc_transactions_v1';
const STORAGE_SETTINGS_KEY = 'hsbc_pulse_rc_settings_v1';
const STORAGE_RC_ACC_KEY = 'hsbc_pulse_rc_account_v1';
const STORAGE_SYNC_KEY = 'hsbc_pulse_rc_sync_v1';

// State
let transactions = loadStored(STORAGE_TX_KEY, SAMPLE_TRANSACTIONS);
let settings = { ...DEFAULT_SETTINGS, ...loadStored(STORAGE_SETTINGS_KEY, {}) };
if (!['zh', 'en'].includes(settings.lang)) settings.lang = 'zh';
let rcAccount = {
  rmb: { ...DEFAULT_RC_ACCOUNT.rmb, ...(loadStored(STORAGE_RC_ACC_KEY, DEFAULT_RC_ACCOUNT).rmb || {}) },
  hkd: { ...DEFAULT_RC_ACCOUNT.hkd, ...(loadStored(STORAGE_RC_ACC_KEY, DEFAULT_RC_ACCOUNT).hkd || {}) },
};
let syncConfig = { ...DEFAULT_SYNC_CONFIG, ...loadStored(STORAGE_SYNC_KEY, {}) };
let filters = { query: '', currency: 'all', channel: 'all', status: 'all' };
let currentEval = null;

const t = () => TRANSLATIONS[settings.lang] || TRANSLATIONS.zh;

// DOM refs
const els = {
  toast: document.getElementById('toast-banner'),
  btnLang: document.getElementById('btn-lang-toggle'),

  cfgRulesYear: document.getElementById('cfg-rules-year'),
  cfgGuruTier: document.getElementById('cfg-guru-tier'),
  cfgActiveMonth: document.getElementById('cfg-active-month'),
  cfgFxRate: document.getElementById('cfg-fx-rate'),
  cfgWorldReg: document.getElementById('cfg-world-reg'),

  kpiSpend: document.getElementById('kpi-spend'),
  kpiSpendPools: document.getElementById('kpi-spend-pools'),
  kpiExpRc: document.getElementById('kpi-exp-rc'),
  kpiBlendedRate: document.getElementById('kpi-blended-rate'),
  kpiActRc: document.getElementById('kpi-act-rc'),
  kpiPendingRc: document.getElementById('kpi-pending-rc'),
  kpiHealth: document.getElementById('kpi-health'),
  kpiTxCount: document.getElementById('kpi-tx-count'),

  capsContainer: document.getElementById('caps-container'),
  remindersList: document.getElementById('reminders-list'),

  rcRmbOpening: document.getElementById('rc-rmb-opening'),
  rcRmbRedeemed: document.getElementById('rc-rmb-redeemed'),
  rcRmbBatch: document.getElementById('rc-rmb-batch'),
  rcRmbActual: document.getElementById('rc-rmb-actual'),
  rcRmbBadge: document.getElementById('rc-rmb-badge'),
  rcRmbSummary: document.getElementById('rc-rmb-summary'),

  rcHkdOpening: document.getElementById('rc-hkd-opening'),
  rcHkdRedeemed: document.getElementById('rc-hkd-redeemed'),
  rcHkdBatch: document.getElementById('rc-hkd-batch'),
  rcHkdActual: document.getElementById('rc-hkd-actual'),
  rcHkdBadge: document.getElementById('rc-hkd-badge'),
  rcHkdSummary: document.getElementById('rc-hkd-summary'),

  simScenario: document.getElementById('sim-scenario'),
  simAmount: document.getElementById('sim-amount'),
  simCurrency: document.getElementById('sim-currency'),
  simResults: document.getElementById('sim-results'),

  fltQuery: document.getElementById('flt-query'),
  fltCurrency: document.getElementById('flt-currency'),
  fltChannel: document.getElementById('flt-channel'),
  fltStatus: document.getElementById('flt-status'),
  ledgerBody: document.getElementById('ledger-body'),

  txDialog: document.getElementById('tx-dialog'),
  txDialogTitle: document.getElementById('tx-dialog-title'),
  txForm: document.getElementById('tx-form'),
  txId: document.getElementById('tx-id'),
  txDate: document.getElementById('tx-date'),
  txPostDate: document.getElementById('tx-post-date'),
  txMerchant: document.getElementById('tx-merchant'),
  txCurrency: document.getElementById('tx-currency'),
  txAmount: document.getElementById('tx-amount'),
  txRegion: document.getElementById('tx-region'),
  txChannel: document.getElementById('tx-channel'),
  txChannelHint: document.getElementById('tx-channel-hint'),
  txBooking: document.getElementById('tx-booking'),
  txActBase: document.getElementById('tx-act-base'),
  txActWorld: document.getElementById('tx-act-world'),
  txActPromo: document.getElementById('tx-act-promo'),
  txActGuru: document.getElementById('tx-act-guru'),
  txNotes: document.getElementById('tx-notes'),

  importDialog: document.getElementById('import-dialog'),
  importForm: document.getElementById('import-form'),
  importFile: document.getElementById('import-file'),
  importPdfPwd: document.getElementById('import-pdf-pwd'),
  importText: document.getElementById('import-text'),
  importReplace: document.getElementById('import-replace'),
  importFeedback: document.getElementById('import-feedback'),
  importStepsList: document.getElementById('import-steps-list'),

  syncDialog: document.getElementById('sync-dialog'),
  syncForm: document.getElementById('sync-form'),
  syncStatusDot: document.getElementById('sync-status-dot'),
  syncRepo: document.getElementById('sync-repo'),
  syncToken: document.getElementById('sync-token'),
  syncAutoLoad: document.getElementById('sync-auto-load'),
  syncWebhookUrl: document.getElementById('sync-webhook-url'),
  syncFeedback: document.getElementById('sync-feedback'),
  syncAuto1List: document.getElementById('sync-auto1-list'),
  syncAuto2List: document.getElementById('sync-auto2-list'),
};

function loadStored(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : structuredClone(fallback);
  } catch {
    return structuredClone(fallback);
  }
}

function saveState() {
  localStorage.setItem(STORAGE_TX_KEY, JSON.stringify(transactions));
  localStorage.setItem(STORAGE_SETTINGS_KEY, JSON.stringify(settings));
  localStorage.setItem(STORAGE_RC_ACC_KEY, JSON.stringify(rcAccount));
  localStorage.setItem(STORAGE_SYNC_KEY, JSON.stringify(syncConfig));
}

function showToast(message) {
  els.toast.textContent = message;
  els.toast.hidden = false;
  clearTimeout(showToast._timer);
  showToast._timer = setTimeout(() => {
    els.toast.hidden = true;
  }, 4500);
}

function fmtNum(n, digits = 2) {
  return Number(n || 0).toLocaleString(undefined, {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  });
}

function escapeHtml(str) {
  return String(str ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function setupDialogLightDismissFallback() {
  if ('closedBy' in HTMLDialogElement.prototype) return;
  const outside = (e, dialog) => {
    const r = dialog.getBoundingClientRect();
    return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
  };
  for (const dialog of document.querySelectorAll('dialog[closedby="any"]')) {
    let pressedOutside = false;
    dialog.addEventListener('pointerdown', (e) => {
      pressedOutside = outside(e, dialog);
    });
    dialog.addEventListener('pointerup', (e) => {
      if (pressedOutside && outside(e, dialog)) dialog.close();
    });
  }
}

function applyLanguage() {
  const dict = t();
  document.documentElement.lang = settings.lang === 'zh' ? 'zh-CN' : 'en';
  document.title = dict.pageTitle;
  els.btnLang.textContent = settings.lang === 'zh' ? 'EN / 中文' : '中文 / EN';
  els.btnLang.setAttribute('aria-label', dict.langSwitchLabel);

  for (const node of document.querySelectorAll('[data-i18n]')) {
    const key = node.dataset.i18n;
    const val = dict[key];
    if (typeof val === 'string') {
      node.textContent = val;
    }
  }

  els.fltQuery.placeholder = dict.fltQueryPlaceholder;

  // Populate dynamic selects while preserving current selection
  const curSim = els.simScenario.value || 'mainland_offline';
  els.simScenario.innerHTML = Object.entries(dict.simScenarios)
    .map(([k, label]) => `<option value="${escapeHtml(k)}">${escapeHtml(label)}</option>`)
    .join('');
  els.simScenario.value = curSim;

  const curFltCh = els.fltChannel.value || 'all';
  els.fltChannel.innerHTML =
    `<option value="all">${escapeHtml(dict.fltChannelAll)}</option>` +
    CHANNELS.map(
      (c) => `<option value="${escapeHtml(c.id)}">${escapeHtml(dict.channelLabels[c.id]?.short || c.shortLabel)}</option>`
    ).join('');
  els.fltChannel.value = curFltCh;

  const curTxCh = els.txChannel.value || 'apple_pay';
  els.txChannel.innerHTML = CHANNELS.map(
    (c) => `<option value="${escapeHtml(c.id)}">${escapeHtml(dict.channelLabels[c.id]?.label || c.label)}</option>`
  ).join('');
  els.txChannel.value = curTxCh;

  const curReg = els.txRegion.value || 'mainland';
  els.txRegion.innerHTML = REGIONS.map(
    (r) => `<option value="${escapeHtml(r.id)}">${escapeHtml(dict.regionLabels[r.id] || r.label)}</option>`
  ).join('');
  els.txRegion.value = curReg;

  // Populate import & sync how-to steps
  els.importStepsList.innerHTML = dict.importHowToSteps
    .map((s) => `<li>${escapeHtml(s)}</li>`)
    .join('');
  els.syncAuto1List.innerHTML = dict.syncGuideAuto1Steps
    .map((s) => `<li>${escapeHtml(s)}</li>`)
    .join('');
  els.syncAuto2List.innerHTML = dict.syncGuideAuto2Steps
    .map((s) => `<li>${escapeHtml(s)}</li>`)
    .join('');

  updateChannelHint();
}

function updateSyncIndicator() {
  const connected = Boolean(syncConfig.repo && syncConfig.token);
  els.syncStatusDot.classList.toggle('connected', connected);
  els.syncWebhookUrl.value = `https://api.github.com/repos/${(syncConfig.repo || 'atrophes/hsbc-pulse-rc-data').trim()}/issues`;
}

function syncInputsFromState() {
  els.cfgRulesYear.value = settings.rulesYear;
  els.cfgGuruTier.value = settings.guruTier;
  els.cfgActiveMonth.value = settings.activeMonth;
  els.cfgFxRate.value = String(settings.rmbToHkd);
  els.cfgWorldReg.checked = Boolean(settings.worldRegistered);

  els.rcRmbOpening.value = String(rcAccount.rmb.openingBalance);
  els.rcRmbRedeemed.value = String(rcAccount.rmb.redeemedRc);
  els.rcRmbBatch.value = String(rcAccount.rmb.batchCreditsRc);
  els.rcRmbActual.value = String(rcAccount.rmb.actualRewardPlusBalance);

  els.rcHkdOpening.value = String(rcAccount.hkd.openingBalance);
  els.rcHkdRedeemed.value = String(rcAccount.hkd.redeemedRc);
  els.rcHkdBatch.value = String(rcAccount.hkd.batchCreditsRc);
  els.rcHkdActual.value = String(rcAccount.hkd.actualRewardPlusBalance);

  els.syncRepo.value = syncConfig.repo || 'atrophes/hsbc-pulse-rc-data';
  els.syncToken.value = syncConfig.token || '';
  els.syncAutoLoad.checked = Boolean(syncConfig.autoSyncOnLoad);
  updateSyncIndicator();
}

function renderAll() {
  currentEval = evaluateLedger(transactions, settings);
  renderKpis(currentEval);
  renderCaps(currentEval);
  renderRcAccountCheck(currentEval);
  renderReminders(currentEval);
  renderSimulator(currentEval);
  renderLedger(currentEval);
}

function renderKpis(ev) {
  const dict = t();
  const { kpis, pools } = ev;
  els.kpiSpend.textContent = `HK$${fmtNum(kpis.totalSpendHkd)}`;
  const poolParts = Object.entries(pools).map(([c, d]) => `${c} ${fmtNum(d.spend, 0)}`);
  els.kpiSpendPools.textContent = poolParts.length ? poolParts.join(' · ') : dict.noTxYet;

  els.kpiExpRc.textContent = `${fmtNum(kpis.totalExpRc)} RC`;
  els.kpiBlendedRate.textContent = dict.kpiBlended(fmtNum(kpis.blendedRatePct));

  els.kpiActRc.textContent = `${fmtNum(kpis.totalActRc)} RC`;
  els.kpiPendingRc.textContent = dict.kpiPending(fmtNum(kpis.totalPendingRc));

  if (kpis.mismatchCount > 0) {
    els.kpiHealth.textContent = dict.kpiMismatch(kpis.mismatchCount);
    els.kpiHealth.style.color = 'var(--brand)';
  } else {
    els.kpiHealth.textContent = dict.kpiAligned;
    els.kpiHealth.style.color = 'var(--good)';
  }
  els.kpiTxCount.textContent = dict.kpiTxCount(kpis.txCount);
}

function renderCaps(ev) {
  const dict = t();
  const { caps, pools } = ev;
  const rmbPool = pools.RMB || { expRc: 0, actRc: 0 };
  const hkdPool = pools.HKD || { expRc: 0, actRc: 0 };

  const cards = [];

  // Layer 1
  cards.push(`
    <article class="cap-card">
      <div class="cap-top">
        <h3 class="cap-title">${escapeHtml(dict.layer1Title)}</h3>
        <span class="cap-rate">${escapeHtml(dict.layer1Rate)}</span>
      </div>
      <div class="cap-nums">
        <strong>${escapeHtml(dict.layer1NoCap)}</strong>
        <span>${escapeHtml(dict.layer1Unit)}</span>
      </div>
      <div class="meter"><div class="meter-fill good" style="width: 100%"></div></div>
      <div class="cap-foot">
        <span>${escapeHtml(dict.layer1RmbPool(fmtNum(rmbPool.expRc), fmtNum(rmbPool.actRc)))}</span>
        <span>${escapeHtml(dict.layer1HkdPool(fmtNum(hkdPool.expRc), fmtNum(hkdPool.actRc)))}</span>
      </div>
    </article>
  `);

  // Layer 2
  const w = caps.world;
  const wFillClass = !w.registered ? 'warn' : w.pct >= 90 ? '' : 'good';
  cards.push(`
    <article class="cap-card">
      <div class="cap-top">
        <h3 class="cap-title">${escapeHtml(dict.layer2Title(w.period))}</h3>
        <span class="cap-rate">${escapeHtml(w.registered ? dict.layer2Active : dict.layer2Unreg)}</span>
      </div>
      <div class="cap-nums">
        <strong>HK$${fmtNum(w.usedSpendHkd, 0)}</strong>
        <span>${escapeHtml(dict.layer2CapOf(fmtNum(w.limitSpendHkd, 0), w.pct))}</span>
      </div>
      <div class="meter"><div class="meter-fill ${wFillClass}" style="width: ${w.pct}%"></div></div>
      <div class="cap-foot">
        <span><strong>${escapeHtml(dict.layer2Rem(fmtNum(w.remainingSpendHkd, 0)))}</strong></span>
        <span>${escapeHtml(dict.layer2Earned(fmtNum(w.usedRc), w.limitRc))}</span>
      </div>
    </article>
  `);

  // Layer 3
  const p = caps.promo;
  if (p.mode === '2026') {
    cards.push(`
      <article class="cap-card">
        <div class="cap-top">
          <h3 class="cap-title">${escapeHtml(dict.layer3Title(p.period))}</h3>
          <span class="cap-rate">${escapeHtml(dict.layer3Rate2026)}</span>
        </div>
        <div class="cap-nums">
          <strong>HK$${fmtNum(p.usedSpendHkd, 0)}</strong>
          <span>${escapeHtml(dict.layer2CapOf(fmtNum(p.limitSpendHkd, 0), p.pct))}</span>
        </div>
        <div class="meter"><div class="meter-fill ${p.pct >= 90 ? '' : 'good'}" style="width: ${p.pct}%"></div></div>
        <div class="cap-foot">
          <span><strong>${escapeHtml(dict.layer3Rem2026(fmtNum(p.remainingSpendHkd, 0)))}</strong></span>
          <span>${escapeHtml(dict.layer3Earned2026(fmtNum(p.usedRc), p.limitRc))}</span>
        </div>
      </article>
    `);
  } else {
    const unlocked = p.remainingToThresholdRmb === 0;
    cards.push(`
      <article class="cap-card">
        <div class="cap-top">
          <h3 class="cap-title">${escapeHtml(dict.layer3Title(p.period))}</h3>
          <span class="cap-rate">${escapeHtml(dict.layer3Rate2027)}</span>
        </div>
        <div class="cap-nums">
          <strong>${fmtNum(p.usedRc)} / ${p.limitRc} RC</strong>
          <span>${escapeHtml(dict.layer3QrSpend(fmtNum(p.usedSpendRmb, 0)))}</span>
        </div>
        <div class="meter"><div class="meter-fill ${unlocked ? 'good' : 'warn'}" style="width: ${unlocked ? p.pct : Math.min(100, (p.usedSpendRmb / p.thresholdRmb) * 100)}%"></div></div>
        <div class="cap-foot">
          <span><strong>${escapeHtml(
            unlocked
              ? dict.layer3Unlocked2027(fmtNum(p.remainingToSweetSpotRmb, 0))
              : dict.layer3Need2027(fmtNum(p.remainingToThresholdRmb, 0))
          )}</strong></span>
          <span>${escapeHtml(dict.layer3SweetSpot)}</span>
        </div>
      </article>
    `);
  }

  // Layer 4: Travel Guru
  const g = caps.guru;
  const tierLabel = {
    off: dict.cfgGuruOff,
    go: dict.cfgGuruGo,
    ging: dict.cfgGuruGing,
    guru: dict.cfgGuruGuru,
  }[g.tier];

  cards.push(`
    <article class="cap-card guru-card">
      <div class="cap-top">
        <h3 class="cap-title">${escapeHtml(dict.layer4Title)}</h3>
        <span class="cap-rate">${escapeHtml(tierLabel)}</span>
      </div>
      <div class="cap-nums">
        <strong>${g.tier === 'off' ? escapeHtml(dict.layer4Disabled) : `${fmtNum(g.usedRc)} / ${g.limitRc} RC`}</strong>
        <span>${g.tier === 'off' ? escapeHtml(dict.layer4EnableHint) : escapeHtml(dict.layer4CapUsed(g.pct))}</span>
      </div>
      <div class="meter"><div class="meter-fill guru" style="width: ${g.pct}%"></div></div>
      <div class="cap-foot">
        ${
          g.tier === 'off'
            ? `<span>${escapeHtml(dict.layer4OffFx(fmtNum(g.totalFxSpendHkd, 0), g.bookingCount))}</span>
               <span>${escapeHtml(dict.layer4OffHint)}</span>`
            : `<span><strong>${escapeHtml(
                g.tier === 'go' && !g.activated
                  ? dict.layer4GoNeed(fmtNum(g.rolling3MoHkd, 0))
                  : dict.layer4Active(g.ratePct, fmtNum(g.remainingRc))
              )}</strong></span>
               <span>${escapeHtml(
                 g.nextTier
                   ? dict.layer4Next(
                       g.nextTier.toUpperCase(),
                       fmtNum(g.totalFxSpendHkd, 0),
                       fmtNum(g.nextTierSpendHkd, 0),
                       g.bookingCount,
                       g.nextTierBookings
                     )
                   : dict.layer4Top(g.bookingCount)
               )}</span>`
        }
      </div>
    </article>
  `);

  els.capsContainer.innerHTML = cards.join('');
}

function renderRcAccountCheck(ev) {
  const dict = t();
  const check = reconcileRcAccount(ev, rcAccount);

  const renderPool = (poolData, badgeEl, summaryEl) => {
    let badgeText = dict.rcAccStatusAligned;
    let badgeClass = 'badge-MATCH';
    if (poolData.state === 'PENDING_ONLY') {
      badgeText = dict.rcAccStatusPendingOnly;
      badgeClass = 'badge-PENDING_BONUS';
    } else if (poolData.state === 'SHORT') {
      badgeText = dict.rcAccStatusShort(fmtNum(Math.abs(poolData.variance)));
      badgeClass = 'badge-MISMATCH';
    } else if (poolData.state === 'EXTRA') {
      badgeText = dict.rcAccStatusExtra(fmtNum(poolData.variance));
      badgeClass = 'badge-PENDING_BONUS';
    }
    badgeEl.textContent = badgeText;
    badgeEl.className = `badge ${badgeClass}`;

    const diffSign = poolData.variance >= 0 ? '+' : '';
    const diffColor =
      poolData.state === 'SHORT'
        ? 'var(--brand)'
        : poolData.state === 'ALIGNED'
          ? 'var(--good)'
          : 'var(--warn)';

    summaryEl.innerHTML = `
      <div class="rc-pool-stat">
        <span>${escapeHtml(dict.rcAccExpectedPosted)}</span>
        <strong>${fmtNum(poolData.expectedPostedNow)} RC</strong>
      </div>
      <div class="rc-pool-stat">
        <span>${escapeHtml(dict.rcAccExpectedTotal)}</span>
        <strong>${fmtNum(poolData.expectedTotalEnding)} RC</strong>
      </div>
      <div class="rc-pool-stat">
        <span>${escapeHtml(dict.rcAccPendingNote)}</span>
        <strong>${fmtNum(poolData.remainingPending)} RC</strong>
      </div>
      <div class="rc-pool-stat">
        <span>${escapeHtml(dict.rcAccDiffLabel)}</span>
        <strong style="color: ${diffColor}">${diffSign}${fmtNum(poolData.variance)} RC</strong>
      </div>
    `;
  };

  renderPool(check.rmb, els.rcRmbBadge, els.rcRmbSummary);
  renderPool(check.hkd, els.rcHkdBadge, els.rcHkdSummary);
}

function renderReminders(ev) {
  if (!ev.reminders.length) {
    els.remindersList.innerHTML = `
      <li class="reminder-item sev-good">
        <h3>${settings.lang === 'zh' ? '一切状态良好' : 'Everything looks optimized'}</h3>
        <p>${settings.lang === 'zh' ? '你的卡片设置、渠道和 RC 记录均已对齐。' : 'Your card settings, channels, and RC records are aligned.'}</p>
      </li>`;
    return;
  }

  els.remindersList.innerHTML = ev.reminders
    .map(
      (r) => `
      <li class="reminder-item sev-${escapeHtml(r.severity)}">
        <h3>${escapeHtml(r.title)}</h3>
        <p>${escapeHtml(r.detail)}</p>
      </li>`
    )
    .join('');
}

function renderSimulator(ev) {
  const dict = t();
  const zh = settings.lang === 'zh';
  const amount = parseFloat(els.simAmount.value) || 0;
  const currency = els.simCurrency.value;
  const scenario = els.simScenario.value;

  const opts = simulatePurchase({ amount, currency, scenario }, ev);
  if (!opts.length) {
    els.simResults.innerHTML = `<p class="field-hint">${escapeHtml(dict.simEnterPositive)}</p>`;
    return;
  }

  els.simResults.innerHTML = opts
    .map((o, idx) => {
      const breakdown = [
        `${zh ? '基本' : 'Base'} ${fmtNum(o.baseRc)}`,
        o.worldRc > 0 ? `${zh ? '赏世界' : 'World'} ${fmtNum(o.worldRc)}` : null,
        o.promoRc > 0 ? `${zh ? '二维码/移动' : 'QR/Pay'} ${fmtNum(o.promoRc)}` : null,
        o.guruRc > 0 ? `Guru ${fmtNum(o.guruRc)}` : null,
        o.feeCost > 0 ? `${zh ? '手续费' : 'Fee'} -${fmtNum(o.feeCost)}` : null,
      ]
        .filter(Boolean)
        .join(' + ');

      return `
        <div class="sim-row ${idx === 0 ? 'best' : ''}">
          <div>
            <div class="sim-row-title">${idx === 0 ? escapeHtml(dict.simBestPrefix) : ''}${escapeHtml(o.label)}</div>
            <div class="sim-row-sub">${escapeHtml(breakdown || '0 RC')}</div>
          </div>
          <div class="sim-row-rc">
            <strong>${o.netGain >= 0 ? '+' : ''}${fmtNum(o.netGain)} RC</strong>
            <span>${escapeHtml(dict.simNet(fmtNum(o.netRatePct)))}</span>
          </div>
        </div>`;
    })
    .join('');
}

function renderLedger(ev) {
  const dict = t();
  const q = filters.query.trim().toLowerCase();
  const filtered = ev.rows.filter((r) => {
    if (q && !`${r.merchant} ${r.notes} ${r.channel}`.toLowerCase().includes(q)) return false;
    if (filters.currency === 'RMB' && r.currency !== 'RMB') return false;
    if (filters.currency === 'HKD' && r.currency !== 'HKD') return false;
    if (filters.currency === 'OTHER' && (r.currency === 'RMB' || r.currency === 'HKD')) return false;
    if (filters.channel !== 'all' && r.channel !== filters.channel) return false;
    if (filters.status !== 'all' && r.status !== filters.status) return false;
    return true;
  });

  if (!filtered.length) {
    els.ledgerBody.innerHTML = `
      <tr>
        <td colspan="11" style="text-align:center; padding: 2rem; color: var(--muted);">
          ${escapeHtml(dict.emptyLedger)}
        </td>
      </tr>`;
    return;
  }

  const displayRows = [...filtered].reverse();

  els.ledgerBody.innerHTML = displayRows
    .map((r) => {
      const chShort = dict.channelLabels[r.channel]?.short || CHANNEL_MAP[r.channel]?.shortLabel || r.channel;
      const regLabel = dict.regionLabels[r.region] || r.region.toUpperCase();
      const statusLabel = dict.statusLabels[r.status] || r.status;

      return `
        <tr data-id="${escapeHtml(r.id)}">
          <td data-label="${escapeHtml(dict.thPostDate)}">${escapeHtml(r.postDate)}</td>
          <td data-label="${escapeHtml(dict.thMerchant)}" class="merchant-cell">
            <div class="merchant-name" title="${escapeHtml(r.merchant)}">${escapeHtml(r.merchant)}</div>
            <div class="merchant-meta">
              <span class="tag">${escapeHtml(chShort)}</span>
              <span class="tag">${escapeHtml(regLabel)}</span>
              ${r.isTravelBooking ? `<span class="tag tag-guru">${escapeHtml(dict.guruBookingTag)}</span>` : ''}
            </div>
          </td>
          <td data-label="${escapeHtml(dict.thAmount)}" class="num">${escapeHtml(r.currency)} ${fmtNum(r.amount)}</td>
          <td data-label="${escapeHtml(dict.thBase)}" class="num">${fmtNum(r.expBase)}</td>
          <td data-label="${escapeHtml(dict.thWorld)}" class="num">${fmtNum(r.expWorld)}</td>
          <td data-label="${escapeHtml(dict.thPromo)}" class="num">${fmtNum(r.expPromo)}</td>
          <td data-label="${escapeHtml(dict.thGuru)}" class="num">${fmtNum(r.expGuru)}</td>
          <td data-label="${escapeHtml(dict.thExpRc)}" class="num">
            <span class="rc-total">${fmtNum(r.expTotal)}</span>
            <span class="rc-rate-mini">${fmtNum(r.effectiveRate)}%</span>
          </td>
          <td data-label="${escapeHtml(dict.thCredited)}" class="num">${fmtNum(r.actTotal)}</td>
          <td data-label="${escapeHtml(dict.thStatus)}">
            <span class="badge badge-${escapeHtml(r.status)}" title="${escapeHtml(r.flags.join(' | ') || r.notes)}">
              ${escapeHtml(statusLabel)}
            </span>
          </td>
          <td data-label="${escapeHtml(dict.thActions)}">
            <div class="row-actions">
              ${
                r.status !== 'MATCH' && r.status !== 'EXCLUDED'
                  ? `<button type="button" class="btn-xs btn-reconcile" data-action="reconcile" data-id="${escapeHtml(r.id)}">${escapeHtml(dict.btnMarkCredited)}</button>`
                  : ''
              }
              <button type="button" class="btn-xs" data-action="edit" data-id="${escapeHtml(r.id)}">${escapeHtml(dict.btnEdit)}</button>
              <button type="button" class="btn-xs" data-action="delete" data-id="${escapeHtml(r.id)}">${escapeHtml(dict.btnDelete)}</button>
            </div>
          </td>
        </tr>`;
    })
    .join('');
}

function openTxDialog(tx = null) {
  const dict = t();
  els.txForm.reset();
  if (tx) {
    els.txDialogTitle.textContent = dict.txModalEdit;
    els.txId.value = tx.id;
    els.txDate.value = tx.txDate;
    els.txPostDate.value = tx.postDate;
    els.txMerchant.value = tx.merchant;
    els.txCurrency.value = tx.currency;
    els.txAmount.value = String(tx.amount);
    els.txRegion.value = tx.region;
    els.txChannel.value = tx.channel;
    els.txBooking.checked = Boolean(tx.isTravelBooking);
    els.txActBase.value = String(tx.actualBaseRc || 0);
    els.txActWorld.value = String(tx.actualWorldRc || 0);
    els.txActPromo.value = String(tx.actualPromoRc || 0);
    els.txActGuru.value = String(tx.actualGuruRc || 0);
    els.txNotes.value = tx.notes || '';
  } else {
    els.txDialogTitle.textContent = dict.txModalAdd;
    els.txId.value = '';
    const today = new Date().toISOString().slice(0, 10);
    els.txDate.value = today;
    els.txPostDate.value = today;
    els.txCurrency.value = 'RMB';
    els.txRegion.value = 'mainland';
    els.txChannel.value = 'apple_pay';
  }
  updateChannelHint();
  els.txDialog.showModal();
}

function updateChannelHint() {
  const dict = t();
  const info = dict.channelLabels[els.txChannel.value];
  els.txChannelHint.textContent = info ? info.hint : '';
}

function exportCsv() {
  const headers = [
    'tx_date',
    'post_date',
    'merchant',
    'currency',
    'amount',
    'region',
    'channel',
    'exp_base_rc',
    'exp_world_rc',
    'exp_promo_rc',
    'exp_guru_rc',
    'exp_total_rc',
    'actual_base_rc',
    'actual_world_rc',
    'actual_promo_rc',
    'actual_guru_rc',
    'status',
    'notes',
  ];
  const lines = [headers.join(',')];
  for (const r of currentEval.rows) {
    const vals = [
      r.txDate,
      r.postDate,
      `"${String(r.merchant).replaceAll('"', '""')}"`,
      r.currency,
      r.amount.toFixed(2),
      r.region,
      r.channel,
      r.expBase.toFixed(2),
      r.expWorld.toFixed(2),
      r.expPromo.toFixed(2),
      r.expGuru.toFixed(2),
      r.expTotal.toFixed(2),
      r.actBase.toFixed(2),
      r.actWorld.toFixed(2),
      r.actPromo.toFixed(2),
      r.actGuru.toFixed(2),
      r.status,
      `"${String(r.notes || '').replaceAll('"', '""')}"`,
    ];
    lines.push(vals.join(','));
  }
  const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `hsbc-pulse-rc-${settings.activeMonth}.csv`;
  a.click();
  URL.revokeObjectURL(url);
  showToast(
    settings.lang === 'zh'
      ? `已导出 ${currentEval.rows.length} 笔交易到 CSV。`
      : `Exported ${currentEval.rows.length} transactions to CSV.`
  );
}

function bindEvents() {
  // Language switch
  els.btnLang.addEventListener('click', () => {
    settings.lang = settings.lang === 'zh' ? 'en' : 'zh';
    saveState();
    applyLanguage();
    renderAll();
  });

  // Settings controls
  const onSettingsChange = () => {
    settings.rulesYear = els.cfgRulesYear.value;
    settings.guruTier = els.cfgGuruTier.value;
    settings.activeMonth = els.cfgActiveMonth.value || '2026-12';
    const fx = parseFloat(els.cfgFxRate.value);
    if (!Number.isNaN(fx) && fx > 0) settings.rmbToHkd = fx;
    settings.worldRegistered = els.cfgWorldReg.checked;
    saveState();
    renderAll();
  };

  els.cfgRulesYear.addEventListener('change', onSettingsChange);
  els.cfgGuruTier.addEventListener('change', onSettingsChange);
  els.cfgActiveMonth.addEventListener('change', onSettingsChange);
  els.cfgFxRate.addEventListener('change', onSettingsChange);
  els.cfgWorldReg.addEventListener('change', onSettingsChange);

  // Reward+ RC Account Check inputs
  const onRcAccountInput = () => {
    rcAccount.rmb.openingBalance = parseFloat(els.rcRmbOpening.value) || 0;
    rcAccount.rmb.redeemedRc = parseFloat(els.rcRmbRedeemed.value) || 0;
    rcAccount.rmb.batchCreditsRc = parseFloat(els.rcRmbBatch.value) || 0;
    rcAccount.rmb.actualRewardPlusBalance = parseFloat(els.rcRmbActual.value) || 0;

    rcAccount.hkd.openingBalance = parseFloat(els.rcHkdOpening.value) || 0;
    rcAccount.hkd.redeemedRc = parseFloat(els.rcHkdRedeemed.value) || 0;
    rcAccount.hkd.batchCreditsRc = parseFloat(els.rcHkdBatch.value) || 0;
    rcAccount.hkd.actualRewardPlusBalance = parseFloat(els.rcHkdActual.value) || 0;

    saveState();
    if (currentEval) renderRcAccountCheck(currentEval);
  };

  for (const inp of [
    els.rcRmbOpening,
    els.rcRmbRedeemed,
    els.rcRmbBatch,
    els.rcRmbActual,
    els.rcHkdOpening,
    els.rcHkdRedeemed,
    els.rcHkdBatch,
    els.rcHkdActual,
  ]) {
    inp.addEventListener('input', onRcAccountInput);
  }

  // Simulator controls
  const onSimInput = () => {
    if (currentEval) renderSimulator(currentEval);
  };
  els.simScenario.addEventListener('change', onSimInput);
  els.simAmount.addEventListener('input', onSimInput);
  els.simCurrency.addEventListener('change', onSimInput);

  // Filters
  const onFilterChange = () => {
    filters.query = els.fltQuery.value;
    filters.currency = els.fltCurrency.value;
    filters.channel = els.fltChannel.value;
    filters.status = els.fltStatus.value;
    if (currentEval) renderLedger(currentEval);
  };
  els.fltQuery.addEventListener('input', onFilterChange);
  els.fltCurrency.addEventListener('change', onFilterChange);
  els.fltChannel.addEventListener('change', onFilterChange);
  els.fltStatus.addEventListener('change', onFilterChange);

  // Topbar buttons
  document.getElementById('btn-open-add').addEventListener('click', () => openTxDialog(null));
  document.getElementById('btn-open-import').addEventListener('click', () => {
    els.importForm.reset();
    els.importFeedback.textContent = '';
    els.importFeedback.className = 'import-feedback';
    els.importDialog.showModal();
  });
  document.getElementById('btn-export-csv').addEventListener('click', exportCsv);
  document.getElementById('btn-reset-demo').addEventListener('click', () => {
    transactions = structuredClone(SAMPLE_TRANSACTIONS);
    rcAccount = structuredClone(DEFAULT_RC_ACCOUNT);
    saveState();
    syncInputsFromState();
    renderAll();
    showToast(
      settings.lang === 'zh'
        ? '已加载示例账单（2026年12月）与 Reward+ 户口数据。'
        : 'Loaded sample HSBC Pulse transactions (Dec 2026) and Reward+ account balances.'
    );
  });

  // Tx dialog
  els.txChannel.addEventListener('change', updateChannelHint);
  document.getElementById('tx-dialog-close').addEventListener('click', () => els.txDialog.close());
  document.getElementById('tx-cancel-btn').addEventListener('click', () => els.txDialog.close());

  els.txForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const id = els.txId.value || `tx-${Date.now().toString(36)}`;
    const record = {
      id,
      txDate: els.txDate.value,
      postDate: els.txPostDate.value || els.txDate.value,
      merchant: els.txMerchant.value.trim(),
      currency: els.txCurrency.value,
      amount: parseFloat(els.txAmount.value) || 0,
      region: els.txRegion.value,
      channel: els.txChannel.value,
      isTravelBooking: els.txBooking.checked || els.txChannel.value === 'travel_booking',
      actualBaseRc: parseFloat(els.txActBase.value) || 0,
      actualWorldRc: parseFloat(els.txActWorld.value) || 0,
      actualPromoRc: parseFloat(els.txActPromo.value) || 0,
      actualGuruRc: parseFloat(els.txActGuru.value) || 0,
      notes: els.txNotes.value.trim(),
    };

    const existingIdx = transactions.findIndex((tx) => tx.id === id);
    if (existingIdx >= 0) {
      transactions[existingIdx] = record;
      showToast(settings.lang === 'zh' ? `已更新“${record.merchant}”。` : `Updated "${record.merchant}".`);
    } else {
      transactions.push(record);
      showToast(settings.lang === 'zh' ? `已新增“${record.merchant}”。` : `Added "${record.merchant}".`);
    }
    saveState();
    els.txDialog.close();
    renderAll();
  });

  // Ledger row actions
  els.ledgerBody.addEventListener('click', (e) => {
    const btn = e.target.closest('button[data-action]');
    if (!btn) return;
    const { action, id } = btn.dataset;
    const idx = transactions.findIndex((tx) => tx.id === id);
    if (idx < 0) return;

    if (action === 'edit') {
      openTxDialog(transactions[idx]);
    } else if (action === 'delete') {
      const removed = transactions.splice(idx, 1)[0];
      saveState();
      renderAll();
      showToast(settings.lang === 'zh' ? `已删除“${removed.merchant}”。` : `Deleted "${removed.merchant}".`);
    } else if (action === 'reconcile') {
      const evaluated = currentEval.rows.find((r) => r.id === id);
      if (evaluated) {
        transactions[idx] = {
          ...transactions[idx],
          actualBaseRc: evaluated.expBase,
          actualWorldRc: evaluated.expWorld,
          actualPromoRc: evaluated.expPromo,
          actualGuruRc: evaluated.expGuru,
        };
        saveState();
        renderAll();
        showToast(
          settings.lang === 'zh'
            ? `已标记“${evaluated.merchant}”全额入账 (${fmtNum(evaluated.expTotal)} RC)。`
            : `Marked "${evaluated.merchant}" as fully credited (${fmtNum(evaluated.expTotal)} RC).`
        );
      }
    }
  });

  // Import dialog
  document.getElementById('import-dialog-close').addEventListener('click', () => els.importDialog.close());
  document.getElementById('import-cancel-btn').addEventListener('click', () => els.importDialog.close());

  els.importForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    els.importFeedback.className = 'import-feedback';
    els.importFeedback.textContent = settings.lang === 'zh' ? '正在本地解析账单...' : 'Parsing statement locally...';

    const file = els.importFile.files?.[0];
    const pasted = els.importText.value.trim();
    const defaultYear = (settings.activeMonth || '2026-12').slice(0, 4);
    let imported = [];

    try {
      if (file) {
        if (file.name.toLowerCase().endsWith('.pdf') || file.type === 'application/pdf') {
          const pwd = els.importPdfPwd.value || '';
          const { transactions: pdfTxs } = await parsePdfStatement(file, defaultYear, pwd);
          imported = pdfTxs;
        } else {
          const text = await file.text();
          imported = parseCsvText(text);
        }
      } else if (pasted) {
        if (pasted.includes(',') && pasted.split('\n')[0].toLowerCase().includes('amount')) {
          imported = parseCsvText(pasted);
        } else {
          imported = parseStatementText(pasted, defaultYear);
        }
      } else {
        throw new Error(
          settings.lang === 'zh'
            ? '请先选择 PDF/CSV 文件，或在文本框粘贴账单行。'
            : 'Please choose a PDF/CSV file or paste statement lines first.'
        );
      }

      if (!imported.length) {
        throw new Error(
          settings.lang === 'zh'
            ? '未识别到交易行。请确认内容包含“日期 + 商户 + 金额”（例如：03 DEC 04 DEC APPLEPAY MERCHANT 1,250.00）。'
            : 'No transaction rows matched. Ensure lines contain Date + Merchant + Amount (e.g. "03 DEC 04 DEC APPLEPAY MERCHANT 1,250.00").'
        );
      }

      transactions = els.importReplace.checked ? imported : [...transactions, ...imported];
      saveState();
      renderAll();
      els.importDialog.close();
      showToast(
        settings.lang === 'zh'
          ? `成功导入 ${imported.length} 笔交易并自动识别支付渠道。`
          : `Imported ${imported.length} transaction(s) and auto-classified payment channels.`
      );
    } catch (err) {
      els.importFeedback.className = 'import-feedback error';
      els.importFeedback.textContent = err.message || 'Parse error.';
    }
  });

  // Cloud Sync & iPhone Shortcuts modal
  document.getElementById('btn-open-sync').addEventListener('click', () => {
    els.syncFeedback.textContent = syncConfig.lastSyncedAt
      ? `${settings.lang === 'zh' ? '上次同步：' : 'Last synced: '}${new Date(syncConfig.lastSyncedAt).toLocaleString()}`
      : '';
    els.syncFeedback.className = 'import-feedback';
    updateSyncIndicator();
    els.syncDialog.showModal();
  });
  document.getElementById('sync-dialog-close').addEventListener('click', () => els.syncDialog.close());

  els.syncRepo.addEventListener('input', () => {
    syncConfig.repo = els.syncRepo.value.trim();
    updateSyncIndicator();
  });

  const btnToggleToken = document.getElementById('btn-toggle-token');
  btnToggleToken.addEventListener('click', () => {
    const show = els.syncToken.type === 'password';
    els.syncToken.type = show ? 'text' : 'password';
    btnToggleToken.setAttribute('aria-pressed', String(show));
  });

  document.getElementById('btn-copy-webhook').addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(els.syncWebhookUrl.value);
      showToast(settings.lang === 'zh' ? '已复制 Webhook URL。' : 'Copied Webhook URL.');
    } catch {
      els.syncWebhookUrl.select();
    }
  });

  async function runCloudSync(silent = false) {
    syncConfig.repo = els.syncRepo.value.trim();
    syncConfig.token = els.syncToken.value.trim();
    syncConfig.autoSyncOnLoad = els.syncAutoLoad.checked;
    saveState();
    updateSyncIndicator();

    if (!silent) {
      els.syncFeedback.className = 'import-feedback';
      els.syncFeedback.textContent = settings.lang === 'zh' ? '正在同步私有云与 iPhone 交易...' : 'Syncing private repo & iPhone captures...';
    }

    try {
      const res = await syncWithPrivateRepo({
        repo: syncConfig.repo,
        token: syncConfig.token,
        localTransactions: transactions,
        localSettings: settings,
        localRcAccount: rcAccount,
      });
      transactions = res.transactions;
      syncConfig.lastSyncedAt = res.syncedAt;
      saveState();
      renderAll();

      const msg =
        settings.lang === 'zh'
          ? `同步完成！新增 ${res.webhookImported} 笔 iPhone 自动捕捉交易（合并重复 ${res.webhookMerged} 笔）。`
          : `Synced! Imported ${res.webhookImported} iPhone capture(s) (${res.webhookMerged} duplicate merged).`;
      if (!silent) els.syncFeedback.textContent = msg;
      showToast(msg);
    } catch (err) {
      if (!silent) {
        els.syncFeedback.className = 'import-feedback error';
        els.syncFeedback.textContent = err.message || 'Sync failed.';
      }
    }
  }

  els.syncForm.addEventListener('submit', (e) => {
    e.preventDefault();
    runCloudSync(false);
  });

  document.getElementById('btn-test-webhook').addEventListener('click', async () => {
    syncConfig.repo = els.syncRepo.value.trim();
    syncConfig.token = els.syncToken.value.trim();
    saveState();
    els.syncFeedback.className = 'import-feedback';
    els.syncFeedback.textContent =
      settings.lang === 'zh' ? '正在发送模拟 iPhone Apple Pay 交易...' : 'Sending test iPhone Apple Pay webhook...';
    try {
      await sendTestWebhook({ repo: syncConfig.repo, token: syncConfig.token });
      await runCloudSync(false);
    } catch (err) {
      els.syncFeedback.className = 'import-feedback error';
      els.syncFeedback.textContent = err.message || 'Test failed.';
    }
  });

  // Auto-sync on page load if configured
  if (syncConfig.token && syncConfig.autoSyncOnLoad) {
    runCloudSync(true);
  }
}

// Init
setupDialogLightDismissFallback();
applyLanguage();
syncInputsFromState();
bindEvents();
renderAll();
