/**
 * HSBC Pulse Credit Card — 4-Layer RewardCash (RC) & Travel Guru Engine
 *
 * Layers modeled:
 *  1. Base Reward (0.4%): Unlimited, 1 RC per HK$250 / RMB 250.
 *  2. Red Hot Rewards of Your Choice — World (+2.0% / extra 5X):
 *     Requires manual Reward+ registration; HK$100,000/year eligible FX spend cap (2,000 RC/yr).
 *  3. Mainland China & Macau QR / Mobile Payment Bonus:
 *     - 2026 rules: +2.0%, HK$80,000 spend cap per half-year (1,600 RC/half-year).
 *     - 2027 rules: +2.6% ONLY on eligible spend above RMB 3,000/calendar month,
 *       capped at 100 RC/month (1,200 RC/year; sweet spot RMB 3,000–6,846/mo).
 *  4. HSBC Travel Guru Plan (Off / GO / GING / GURU):
 *     - GO:   +3.0% extra RC, $500 RC cap (requires HK$8,000 FX spend in 3 consecutive months).
 *     - GING: +4.0% extra RC, $1,200 RC cap (upgrade: HK$30,000 FX spend + 3 bookings >= HK$800).
 *     - GURU: +6.0% extra RC, $2,200 RC cap (upgrade: HK$70,000 FX spend + 6 bookings >= HK$800).
 *     Applies to eligible overseas/non-HKD physical store spending & travel bookings (not HKD or plain e-wallet/online).
 */

export const BASE_RATE = 0.004;
export const WORLD_RATE = 0.020;
export const WORLD_ANNUAL_CAP_HKD = 100_000;
export const WORLD_ANNUAL_CAP_RC = 2_000;

export const PROMO_2026_RATE = 0.020;
export const PROMO_2026_HALF_YEAR_CAP_HKD = 80_000;
export const PROMO_2026_HALF_YEAR_CAP_RC = 1_600;

export const PROMO_2027_RATE = 0.026;
export const PROMO_2027_MONTHLY_THRESHOLD_RMB = 3_000;
export const PROMO_2027_MONTHLY_CAP_RC = 100;
export const PROMO_2027_SWEET_SPOT_RMB =
  PROMO_2027_MONTHLY_THRESHOLD_RMB + PROMO_2027_MONTHLY_CAP_RC / PROMO_2027_RATE;

export const GURU_TIERS = {
  off: {
    id: 'off',
    label: 'Not Enrolled',
    rate: 0,
    capRc: 0,
    activationSpendHkd: 0,
    nextTier: 'go',
    upgradeSpendHkd: 8_000,
    upgradeBookings: 0,
  },
  go: {
    id: 'go',
    label: 'GO Traveller (+3%)',
    rate: 0.03,
    capRc: 500,
    activationSpendHkd: 8_000,
    nextTier: 'ging',
    upgradeSpendHkd: 30_000,
    upgradeBookings: 3,
  },
  ging: {
    id: 'ging',
    label: 'GING Traveller (+4%)',
    rate: 0.04,
    capRc: 1_200,
    activationSpendHkd: 0,
    nextTier: 'guru',
    upgradeSpendHkd: 70_000,
    upgradeBookings: 6,
  },
  guru: {
    id: 'guru',
    label: 'GURU Traveller (+6%)',
    rate: 0.06,
    capRc: 2_200,
    activationSpendHkd: 0,
    nextTier: null,
    upgradeSpendHkd: 70_000,
    upgradeBookings: 6,
  },
};

export const CHANNELS = [
  {
    id: 'apple_pay',
    label: 'Apple Pay / QuickPass NFC',
    shortLabel: 'Apple Pay',
    promoEligible: true,
    guruPhysicalEligible: true,
    hint: 'Triggers Base + World + QR/Mobile Bonus (+ Travel Guru on non-HKD physical NFC)',
  },
  {
    id: 'unionpay_qr',
    label: 'UnionPay QR (CloudQuickPass / Reward+ QR)',
    shortLabel: 'UnionPay QR',
    promoEligible: true,
    guruPhysicalEligible: false,
    hint: 'Triggers Base + World + QR/Mobile Bonus (scan/display QR in Mainland/Macau)',
  },
  {
    id: 'wechat_alipay',
    label: 'WeChat Pay / Alipay (Direct Bind)',
    shortLabel: 'WeChat / Alipay',
    promoEligible: false,
    guruPhysicalEligible: false,
    hint: 'Base + World (2.4%) only; 0% fee on Pulse UnionPay rail, but no Layer 3 bonus',
  },
  {
    id: 'taobao_unionpay',
    label: 'Taobao → UnionPay In-App Redirect',
    shortLabel: 'Taobao UnionPay',
    promoEligible: false,
    guruPhysicalEligible: false,
    hint: 'Usually settles as online gateway (2.4%), not QR/Apple Pay unless Apple Pay is invoked',
  },
  {
    id: 'pos_physical',
    label: 'Physical Card Swipe / Chip (POS)',
    shortLabel: 'Physical POS',
    promoEligible: false,
    guruPhysicalEligible: true,
    hint: 'Base + World (+ Travel Guru for non-HKD physical store spend); no Layer 3 QR/Mobile bonus',
  },
  {
    id: 'travel_booking',
    label: 'Flight / Hotel / Cruise Booking (≥ HK$800)',
    shortLabel: 'Travel Booking',
    promoEligible: false,
    guruPhysicalEligible: true,
    hint: 'Counts toward Travel Guru booking count (≥ HK$800) + Base + World (if foreign currency)',
  },
  {
    id: 'online',
    label: 'Online Merchant (Direct Card)',
    shortLabel: 'Online',
    promoEligible: false,
    guruPhysicalEligible: false,
    hint: 'Base + World if foreign/RMB currency (2.4%); HKD online earns 0.4%',
  },
  {
    id: 'excluded',
    label: 'Excluded (Top-up / P2P / Tax / Fees)',
    shortLabel: 'Excluded',
    promoEligible: false,
    guruPhysicalEligible: false,
    hint: 'Earns 0% RC (e-wallet top-ups, P2P transfers, tax, utility bills, bank fees)',
  },
];

export const CHANNEL_MAP = Object.fromEntries(CHANNELS.map((c) => [c.id, c]));

export const REGIONS = [
  { id: 'mainland', label: 'Mainland China' },
  { id: 'macau', label: 'Macau' },
  { id: 'overseas', label: 'Overseas (Non-HK)' },
  { id: 'hk', label: 'Hong Kong (Local)' },
];

export const DEFAULT_SETTINGS = {
  lang: 'zh', // 'zh' | 'en'
  rulesYear: '2026', // '2026' | '2027'
  worldRegistered: true,
  guruTier: 'go', // 'off' | 'go' | 'ging' | 'guru'
  rmbToHkd: 1.08,
  activeMonth: '2026-12', // YYYY-MM focus month for monthly caps & reminders
  tolerance: 0.5,
};

export const DEFAULT_RC_ACCOUNT = {
  rmb: {
    openingBalance: 120.0,
    redeemedRc: 0.0,
    batchCreditsRc: 0.0,
    actualRewardPlusBalance: 334.92,
  },
  hkd: {
    openingBalance: 450.0,
    redeemedRc: 0.0,
    batchCreditsRc: 0.0,
    actualRewardPlusBalance: 584.56,
  },
};

export const SAMPLE_TRANSACTIONS = [
  {
    id: 'tx-101',
    txDate: '2026-12-03',
    postDate: '2026-12-04',
    merchant: 'APPLEPAY SHENZHEN OLE SUPERMARKET',
    currency: 'RMB',
    amount: 1250.0,
    region: 'mainland',
    channel: 'apple_pay',
    isTravelBooking: false,
    actualBaseRc: 5.0,
    actualWorldRc: 25.0,
    actualPromoRc: 0.0,
    actualGuruRc: 0.0,
    notes: 'Apple Pay NFC in Shenzhen — Layer 3 promo batch pending',
  },
  {
    id: 'tx-102',
    txDate: '2026-12-06',
    postDate: '2026-12-07',
    merchant: 'QR CLOUDQUICKPASS DINING SHENZHEN',
    currency: 'RMB',
    amount: 2500.0,
    region: 'mainland',
    channel: 'unionpay_qr',
    isTravelBooking: false,
    actualBaseRc: 10.0,
    actualWorldRc: 50.0,
    actualPromoRc: 0.0,
    actualGuruRc: 0.0,
    notes: 'CloudQuickPass QR scan — Layer 3 promo batch pending',
  },
  {
    id: 'tx-103',
    txDate: '2026-12-09',
    postDate: '2026-12-10',
    merchant: 'TAOBAO UNIONPAY GATEWAY',
    currency: 'RMB',
    amount: 1680.0,
    region: 'mainland',
    channel: 'taobao_unionpay',
    isTravelBooking: false,
    actualBaseRc: 6.72,
    actualWorldRc: 33.6,
    actualPromoRc: 0.0,
    actualGuruRc: 0.0,
    notes: 'Taobao → UnionPay redirect (online gateway, 2.4%)',
  },
  {
    id: 'tx-104',
    txDate: '2026-12-12',
    postDate: '2026-12-13',
    merchant: 'WECHAT PAY MERCHANTS SHENZHEN',
    currency: 'RMB',
    amount: 1200.0,
    region: 'mainland',
    channel: 'wechat_alipay',
    isTravelBooking: false,
    actualBaseRc: 4.8,
    actualWorldRc: 24.0,
    actualPromoRc: 0.0,
    actualGuruRc: 0.0,
    notes: 'Direct WeChat bind — 0% fee, 2.4% RC',
  },
  {
    id: 'tx-105',
    txDate: '2026-12-15',
    postDate: '2026-12-16',
    merchant: 'ALIPAY ONLINE RETAIL',
    currency: 'RMB',
    amount: 750.0,
    region: 'mainland',
    channel: 'wechat_alipay',
    isTravelBooking: false,
    actualBaseRc: 3.0,
    actualWorldRc: 0.0,
    actualPromoRc: 0.0,
    actualGuruRc: 0.0,
    notes: 'Example mismatch: World 5X missing from Reward+ record',
  },
  {
    id: 'tx-106',
    txDate: '2026-12-17',
    postDate: '2026-12-18',
    merchant: 'MARRIOTT SHENZHEN HOTEL BOOKING',
    currency: 'RMB',
    amount: 2200.0,
    region: 'mainland',
    channel: 'travel_booking',
    isTravelBooking: true,
    actualBaseRc: 8.8,
    actualWorldRc: 44.0,
    actualPromoRc: 0.0,
    actualGuruRc: 0.0,
    notes: 'Eligible hotel booking >= HK$800 (counts for Travel Guru)',
  },
  {
    id: 'tx-107',
    txDate: '2026-12-19',
    postDate: '2026-12-20',
    merchant: 'TOKYO SHIBUYA DEPT STORE POS',
    currency: 'JPY',
    amount: 5500.0, // stored in HKD-equiv or foreign; here HKD-billed foreign example using USD/FX
    region: 'overseas',
    channel: 'pos_physical',
    isTravelBooking: false,
    actualBaseRc: 22.0,
    actualWorldRc: 110.0,
    actualPromoRc: 0.0,
    actualGuruRc: 0.0,
    notes: 'Overseas physical store (billed HK$5,500 equiv in foreign currency)',
  },
  {
    id: 'tx-108',
    txDate: '2026-12-21',
    postDate: '2026-12-22',
    merchant: 'HK PARKNSHOP SUPERMARKET',
    currency: 'HKD',
    amount: 640.0,
    region: 'hk',
    channel: 'pos_physical',
    isTravelBooking: false,
    actualBaseRc: 2.56,
    actualWorldRc: 0.0,
    actualPromoRc: 0.0,
    actualGuruRc: 0.0,
    notes: 'Local HKD spend — Base 0.4% only',
  },
  {
    id: 'tx-109',
    txDate: '2026-12-23',
    postDate: '2026-12-24',
    merchant: 'ALIPAYHK E-WALLET TOPUP',
    currency: 'HKD',
    amount: 1000.0,
    region: 'hk',
    channel: 'excluded',
    isTravelBooking: false,
    actualBaseRc: 0.0,
    actualWorldRc: 0.0,
    actualPromoRc: 0.0,
    actualGuruRc: 0.0,
    notes: 'Excluded e-wallet top-up',
  },
];

function round2(n) {
  return Math.round((Number(n) + Number.EPSILON) * 100) / 100;
}

export function toHkd(amount, currency, rmbToHkd = 1.08) {
  const curr = (currency || 'HKD').toUpperCase();
  if (curr === 'RMB' || curr === 'CNY') return amount * rmbToHkd;
  // For non-HKD/RMB foreign currencies entered as HKD-billed equivalent on HSBC HK statements, treat 1:1
  return amount;
}

export function toRmb(amount, currency, rmbToHkd = 1.08) {
  const curr = (currency || 'HKD').toUpperCase();
  if (curr === 'RMB' || curr === 'CNY') return amount;
  return rmbToHkd > 0 ? amount / rmbToHkd : amount;
}

export function monthKeyOf(dateStr) {
  return (dateStr || '2026-12-01').slice(0, 7);
}

export function yearKeyOf(dateStr) {
  return (dateStr || '2026-12-01').slice(0, 4);
}

export function halfYearKeyOf(dateStr) {
  const y = yearKeyOf(dateStr);
  const m = Number((dateStr || '2026-12-01').slice(5, 7)) || 1;
  return m <= 6 ? `${y}-H1` : `${y}-H2`;
}

function monthDiff(m1, m2) {
  const [y1, mo1] = m1.split('-').map(Number);
  const [y2, mo2] = m2.split('-').map(Number);
  return (y2 - y1) * 12 + (mo2 - mo1);
}

/**
 * Evaluate all transactions across all 4 RC layers, compute cap/threshold progress,
 * and generate personalized reminders.
 */
export function evaluateLedger(transactions, rawSettings = {}) {
  const settings = { ...DEFAULT_SETTINGS, ...rawSettings };
  const guruConfig = GURU_TIERS[settings.guruTier] || GURU_TIERS.off;
  const focusMonth = settings.activeMonth || '2026-12';
  const focusYear = yearKeyOf(focusMonth);
  const focusHalf = halfYearKeyOf(`${focusMonth}-01`);

  // Sort chronologically by posting date so caps & thresholds accrue accurately
  const sorted = [...transactions].sort((a, b) => {
    const p = (a.postDate || a.txDate || '').localeCompare(b.postDate || b.txDate || '');
    if (p !== 0) return p;
    return (a.txDate || '').localeCompare(b.txDate || '');
  });

  // Pre-compute Travel Guru 3-month rolling eligible FX spend for GO activation check
  let guruRolling3MoHkd = 0;
  let guruTotalPeriodHkd = 0;
  let guruBookingCount = 0;

  for (const tx of sorted) {
    const ch = CHANNEL_MAP[tx.channel] || CHANNEL_MAP.online;
    const hkd = toHkd(Number(tx.amount) || 0, tx.currency, settings.rmbToHkd);
    const isFx = tx.currency !== 'HKD' && tx.region !== 'hk';
    const isGuruEligible = tx.channel !== 'excluded' && isFx && ch.guruPhysicalEligible;
    if (isGuruEligible && hkd > 0) {
      guruTotalPeriodHkd += hkd;
      const diff = monthDiff(monthKeyOf(tx.postDate || tx.txDate), focusMonth);
      if (diff >= 0 && diff <= 2) {
        guruRolling3MoHkd += hkd;
      }
    }
    if ((tx.isTravelBooking || tx.channel === 'travel_booking') && hkd >= 800) {
      guruBookingCount += 1;
    }
  }

  const guruActivated =
    guruConfig.id === 'off'
      ? false
      : guruConfig.id === 'go'
        ? guruRolling3MoHkd >= guruConfig.activationSpendHkd
        : true;

  // Running cap accumulators
  const worldSpendHkdByYear = {};
  const worldRcByYear = {};
  const promo2026SpendHkdByHalf = {};
  const promo2026RcByHalf = {};
  const promo2027SpendRmbByMonth = {};
  const promo2027RcByMonth = {};
  let guruRcUsed = 0;

  const rows = [];

  for (const tx of sorted) {
    const amount = Number(tx.amount) || 0;
    const currency = (tx.currency || 'RMB').toUpperCase();
    const hkdEquiv = toHkd(amount, currency, settings.rmbToHkd);
    const rmbEquiv = toRmb(amount, currency, settings.rmbToHkd);
    const ch = CHANNEL_MAP[tx.channel] || CHANNEL_MAP.online;
    const post = tx.postDate || tx.txDate || `${focusMonth}-01`;
    const yk = yearKeyOf(post);
    const hk = halfYearKeyOf(post);
    const mk = monthKeyOf(post);

    let expBase = 0;
    let expWorld = 0;
    let expPromo = 0;
    let expGuru = 0;
    const flags = [];

    if (tx.channel === 'excluded' || amount <= 0) {
      flags.push('Excluded category');
    } else {
      // Layer 1: Base 0.4%
      expBase = round2(amount * BASE_RATE);
      if (amount < 250) {
        flags.push('Under 250 unit: check odd-dollar rounding');
      }

      // Layer 2: World 5X (+2.0%)
      const worldEligible =
        settings.worldRegistered &&
        ['mainland', 'macau', 'overseas'].includes(tx.region) &&
        currency !== 'HKD';

      if (worldEligible) {
        const usedHkd = worldSpendHkdByYear[yk] || 0;
        const remHkd = Math.max(0, WORLD_ANNUAL_CAP_HKD - usedHkd);
        const eligibleHkd = Math.min(hkdEquiv, remHkd);
        const ratio = hkdEquiv > 0 ? eligibleHkd / hkdEquiv : 0;
        worldSpendHkdByYear[yk] = usedHkd + eligibleHkd;
        expWorld = round2(amount * ratio * WORLD_RATE);
        worldRcByYear[yk] = round2((worldRcByYear[yk] || 0) + expWorld);
        if (ratio < 1) flags.push('World 5X annual cap reached');
      }

      // Layer 3: Mainland & Macau QR / Mobile Payment Bonus
      const promoEligible =
        ['mainland', 'macau'].includes(tx.region) && ch.promoEligible;

      if (promoEligible) {
        if (settings.rulesYear === '2026') {
          const usedHkd = promo2026SpendHkdByHalf[hk] || 0;
          const remHkd = Math.max(0, PROMO_2026_HALF_YEAR_CAP_HKD - usedHkd);
          const eligibleHkd = Math.min(hkdEquiv, remHkd);
          const ratio = hkdEquiv > 0 ? eligibleHkd / hkdEquiv : 0;
          promo2026SpendHkdByHalf[hk] = usedHkd + eligibleHkd;
          expPromo = round2(amount * ratio * PROMO_2026_RATE);
          promo2026RcByHalf[hk] = round2((promo2026RcByHalf[hk] || 0) + expPromo);
          if (ratio < 1) flags.push('2026 QR/Mobile half-year cap reached');
        } else {
          // 2027 rules: RMB 3,000 monthly threshold + 100 RC monthly cap
          const prevRmb = promo2027SpendRmbByMonth[mk] || 0;
          const nextRmb = prevRmb + rmbEquiv;
          promo2027SpendRmbByMonth[mk] = nextRmb;
          const aboveRmb =
            Math.max(0, nextRmb - PROMO_2027_MONTHLY_THRESHOLD_RMB) -
            Math.max(0, prevRmb - PROMO_2027_MONTHLY_THRESHOLD_RMB);
          const usedRc = promo2027RcByMonth[mk] || 0;
          const remRc = Math.max(0, PROMO_2027_MONTHLY_CAP_RC - usedRc);
          const rawRc = aboveRmb * PROMO_2027_RATE;
          expPromo = round2(Math.min(rawRc, remRc));
          promo2027RcByMonth[mk] = round2(usedRc + expPromo);
          if (nextRmb <= PROMO_2027_MONTHLY_THRESHOLD_RMB) {
            flags.push('Below 2027 RMB 3,000 monthly threshold');
          } else if (rawRc > remRc) {
            flags.push('2027 100 RC/mo cap reached');
          }
        }
      }

      // Layer 4: HSBC Travel Guru Plan
      const isFx = currency !== 'HKD' && tx.region !== 'hk';
      if (guruConfig.id !== 'off' && isFx && ch.guruPhysicalEligible) {
        if (guruActivated) {
          const remGuruRc = Math.max(0, guruConfig.capRc - guruRcUsed);
          const rawGuruRc = hkdEquiv * guruConfig.rate;
          expGuru = round2(Math.min(rawGuruRc, remGuruRc));
          guruRcUsed = round2(guruRcUsed + expGuru);
          if (rawGuruRc > remGuruRc) flags.push(`Travel Guru ${guruConfig.id.toUpperCase()} cap reached`);
        } else {
          flags.push('Travel Guru GO not yet activated (< HK$8,000 in 3 mo)');
        }
      }
    }

    const actBase = Number(tx.actualBaseRc) || 0;
    const actWorld = Number(tx.actualWorldRc) || 0;
    const actPromo = Number(tx.actualPromoRc) || 0;
    const actGuru = Number(tx.actualGuruRc) || 0;

    const expTotal = round2(expBase + expWorld + expPromo + expGuru);
    const actTotal = round2(actBase + actWorld + actPromo + actGuru);
    const effectiveRate = amount > 0 ? (expTotal / amount) * 100 : 0;

    const tol = settings.tolerance;
    const baseOk = Math.abs(expBase - actBase) <= tol;
    const worldOk = Math.abs(expWorld - actWorld) <= tol;
    const promoOk = Math.abs(expPromo - actPromo) <= tol;
    const guruOk = Math.abs(expGuru - actGuru) <= tol;

    let status = 'MATCH';
    if (tx.channel === 'excluded') {
      status = actTotal === 0 ? 'EXCLUDED' : 'MISMATCH';
    } else if (baseOk && worldOk && promoOk && guruOk) {
      status = 'MATCH';
    } else if (
      baseOk &&
      worldOk &&
      ((expPromo > 0 && actPromo === 0) || (expGuru > 0 && actGuru === 0))
    ) {
      status = 'PENDING_BONUS';
    } else {
      status = 'MISMATCH';
    }

    rows.push({
      ...tx,
      amount,
      currency,
      hkdEquiv: round2(hkdEquiv),
      expBase,
      expWorld,
      expPromo,
      expGuru,
      expTotal,
      actBase,
      actWorld,
      actPromo,
      actGuru,
      actTotal,
      pendingRc:
        status === 'PENDING_BONUS'
          ? round2(Math.max(0, expPromo - actPromo) + Math.max(0, expGuru - actGuru))
          : 0,
      diffRc: round2(actTotal - expTotal),
      effectiveRate: round2(effectiveRate),
      status,
      flags,
    });
  }

  // Aggregate KPIs & pools
  const pools = {};
  const channelSummary = {};
  let totalSpendHkd = 0;
  let totalExpRc = 0;
  let totalActRc = 0;
  let totalPendingRc = 0;
  let mismatchCount = 0;
  let leakedSpendRmb = 0;

  for (const r of rows) {
    totalSpendHkd += r.hkdEquiv;
    totalExpRc += r.expTotal;
    totalActRc += r.actTotal;
    totalPendingRc += r.pendingRc;
    if (r.status === 'MISMATCH') mismatchCount += 1;

    if (!pools[r.currency]) {
      pools[r.currency] = { spend: 0, expRc: 0, actRc: 0, pendingRc: 0 };
    }
    pools[r.currency].spend = round2(pools[r.currency].spend + r.amount);
    pools[r.currency].expRc = round2(pools[r.currency].expRc + r.expTotal);
    pools[r.currency].actRc = round2(pools[r.currency].actRc + r.actTotal);
    pools[r.currency].pendingRc = round2(pools[r.currency].pendingRc + r.pendingRc);

    if (!channelSummary[r.channel]) {
      channelSummary[r.channel] = { spendHkd: 0, spendNative: 0, expRc: 0, count: 0 };
    }
    channelSummary[r.channel].spendHkd = round2(channelSummary[r.channel].spendHkd + r.hkdEquiv);
    channelSummary[r.channel].spendNative = round2(channelSummary[r.channel].spendNative + r.amount);
    channelSummary[r.channel].expRc = round2(channelSummary[r.channel].expRc + r.expTotal);
    channelSummary[r.channel].count += 1;

    if (
      ['mainland', 'macau'].includes(r.region) &&
      ['wechat_alipay', 'taobao_unionpay', 'pos_physical'].includes(r.channel)
    ) {
      leakedSpendRmb += toRmb(r.amount, r.currency, settings.rmbToHkd);
    }
  }

  // Build Cap & Limit snapshots
  const worldUsedHkd = round2(worldSpendHkdByYear[focusYear] || 0);
  const worldUsedRc = round2(worldRcByYear[focusYear] || 0);

  const promo2026UsedHkd = round2(promo2026SpendHkdByHalf[focusHalf] || 0);
  const promo2026UsedRc = round2(promo2026RcByHalf[focusHalf] || 0);

  const promo2027UsedRmb = round2(promo2027SpendRmbByMonth[focusMonth] || 0);
  const promo2027UsedRc = round2(promo2027RcByMonth[focusMonth] || 0);

  const caps = {
    world: {
      period: focusYear,
      registered: settings.worldRegistered,
      usedSpendHkd: worldUsedHkd,
      limitSpendHkd: WORLD_ANNUAL_CAP_HKD,
      remainingSpendHkd: round2(Math.max(0, WORLD_ANNUAL_CAP_HKD - worldUsedHkd)),
      usedRc: worldUsedRc,
      limitRc: WORLD_ANNUAL_CAP_RC,
      pct: Math.min(100, round2((worldUsedHkd / WORLD_ANNUAL_CAP_HKD) * 100)),
    },
    promo:
      settings.rulesYear === '2026'
        ? {
            mode: '2026',
            period: focusHalf,
            usedSpendHkd: promo2026UsedHkd,
            limitSpendHkd: PROMO_2026_HALF_YEAR_CAP_HKD,
            remainingSpendHkd: round2(Math.max(0, PROMO_2026_HALF_YEAR_CAP_HKD - promo2026UsedHkd)),
            usedRc: promo2026UsedRc,
            limitRc: PROMO_2026_HALF_YEAR_CAP_RC,
            pct: Math.min(100, round2((promo2026UsedHkd / PROMO_2026_HALF_YEAR_CAP_HKD) * 100)),
          }
        : {
            mode: '2027',
            period: focusMonth,
            usedSpendRmb: promo2027UsedRmb,
            thresholdRmb: PROMO_2027_MONTHLY_THRESHOLD_RMB,
            remainingToThresholdRmb: round2(
              Math.max(0, PROMO_2027_MONTHLY_THRESHOLD_RMB - promo2027UsedRmb)
            ),
            sweetSpotRmb: round2(PROMO_2027_SWEET_SPOT_RMB),
            remainingToSweetSpotRmb: round2(
              Math.max(0, PROMO_2027_SWEET_SPOT_RMB - promo2027UsedRmb)
            ),
            usedRc: promo2027UsedRc,
            limitRc: PROMO_2027_MONTHLY_CAP_RC,
            remainingRc: round2(Math.max(0, PROMO_2027_MONTHLY_CAP_RC - promo2027UsedRc)),
            pct: Math.min(100, round2((promo2027UsedRc / PROMO_2027_MONTHLY_CAP_RC) * 100)),
          },
    guru: {
      tier: guruConfig.id,
      label: guruConfig.label,
      ratePct: round2(guruConfig.rate * 100),
      activated: guruActivated,
      rolling3MoHkd: round2(guruRolling3MoHkd),
      activationSpendHkd: guruConfig.activationSpendHkd,
      totalFxSpendHkd: round2(guruTotalPeriodHkd),
      bookingCount: guruBookingCount,
      usedRc: round2(guruRcUsed),
      limitRc: guruConfig.capRc,
      remainingRc: round2(Math.max(0, guruConfig.capRc - guruRcUsed)),
      pct: guruConfig.capRc > 0 ? Math.min(100, round2((guruRcUsed / guruConfig.capRc) * 100)) : 0,
      nextTier: guruConfig.nextTier,
      nextTierSpendHkd: guruConfig.upgradeSpendHkd,
      nextTierBookings: guruConfig.upgradeBookings,
      remainingSpendForNextHkd: round2(Math.max(0, guruConfig.upgradeSpendHkd - guruTotalPeriodHkd)),
      remainingBookingsForNext: Math.max(0, guruConfig.upgradeBookings - guruBookingCount),
    },
  };

  // Generate dynamic reminders & card-usage advice
  const reminders = buildReminders({ settings, caps, mismatchCount, leakedSpendRmb, totalPendingRc });

  return {
    settings,
    rows,
    pools,
    channelSummary,
    caps,
    reminders,
    kpis: {
      totalSpendHkd: round2(totalSpendHkd),
      totalExpRc: round2(totalExpRc),
      totalActRc: round2(totalActRc),
      totalPendingRc: round2(totalPendingRc),
      blendedRatePct: totalSpendHkd > 0 ? round2((totalExpRc / totalSpendHkd) * 100) : 0,
      mismatchCount,
      txCount: rows.length,
    },
  };
}

function buildReminders({ settings, caps, mismatchCount, leakedSpendRmb, totalPendingRc }) {
  const zh = settings.lang === 'zh';
  const list = [];

  if (!settings.worldRegistered) {
    list.push({
      severity: 'critical',
      title: zh ? '请立刻在 HSBC Reward+ 登记“赏世界 5X”' : 'Register World 5X in HSBC Reward+ immediately',
      detail: zh
        ? '未登记“最红自主奖赏（赏世界）”会导致所有内地及海外消费直接少拿 2.0%（从 2.4%/4.4% 跌至 0.4%/2.4%）。'
        : 'Without Red Hot Rewards of Your Choice allocated to World (賞世界), all Mainland/Overseas spend drops by 2.0% (from 2.4%/4.4% down to 0.4%/2.4%).',
    });
  } else if (caps.world.remainingSpendHkd <= 10_000 && caps.world.remainingSpendHkd > 0) {
    list.push({
      severity: 'warning',
      title: zh
        ? `赏世界 5X 年度上限即将用满（剩余 HK$${caps.world.remainingSpendHkd.toLocaleString()}）`
        : `World 5X annual cap almost full (HK$${caps.world.remainingSpendHkd.toLocaleString()} left)`,
      detail: zh
        ? '今年超过 HK$100,000 外币签账后，第 2 层 +2.0% 会归零。大额外币消费请提前规划。'
        : 'Once you pass HK$100,000 eligible FX spend this year, Layer 2 drops to 0%. Plan large foreign purchases accordingly.',
    });
  } else if (caps.world.remainingSpendHkd === 0) {
    list.push({
      severity: 'critical',
      title: zh ? '赏世界 5X 年度上限 (HK$100,000) 已刷满' : 'World 5X annual cap (HK$100,000) reached',
      detail: zh
        ? '今年后续外币/人民币签账不再产生 +2.0% 赏世界奖赏，非二维码大额消费建议切换其他卡。'
        : 'Further foreign/RMB spend this year will not earn +2.0% World RC. Consider shifting non-QR spend to another card until Jan 1.',
    });
  }

  if (settings.rulesYear === '2027') {
    if (caps.promo.remainingToThresholdRmb > 0) {
      list.push({
        severity: 'warning',
        title: zh
          ? `2027 新规提醒：本月还需用 Apple Pay / 云闪付二维码刷满 ¥${caps.promo.remainingToThresholdRmb.toLocaleString()}`
          : `2027 Rule: Spend RMB ${caps.promo.remainingToThresholdRmb.toLocaleString()} more via Apple Pay / UnionPay QR this month`,
        detail: zh
          ? `当前 ${caps.promo.period} 已刷 ¥${caps.promo.usedSpendRmb.toLocaleString()} / ¥3,000。2027 年第 3 层 (+2.6%) 仅对超出 ¥3,000 的部分生效。`
          : `You are at RMB ${caps.promo.usedSpendRmb.toLocaleString()} / RMB 3,000 for ${caps.promo.period}. Layer 3 (+2.6%) only activates on QR/Mobile spend ABOVE RMB 3,000 each calendar month.`,
      });
    } else if (caps.promo.remainingRc > 0) {
      list.push({
        severity: 'good',
        title: zh
          ? `2027 5.0% 甜点区已激活！本月还可刷 ¥${caps.promo.remainingToSweetSpotRmb.toLocaleString()}`
          : `2027 +5.0% zone unlocked! RMB ${caps.promo.remainingToSweetSpotRmb.toLocaleString()} sweet-spot room left`,
        detail: zh
          ? `本月 100 RC 封顶还剩 ${caps.promo.remainingRc.toFixed(1)} RC。继续优先使用 Apple Pay 或云闪付二维码，刷至约 ¥6,846 吃满。`
          : `You have ${caps.promo.remainingRc.toFixed(1)} RC remaining in your 100 RC/month cap. Route Mainland purchases through Apple Pay or UnionPay QR until ~RMB 6,846.`,
      });
    } else {
      list.push({
        severity: 'warning',
        title: zh
          ? `2027 本月二维码/移动支付上限 (100 RC) 已满 (${caps.promo.period})`
          : `2027 monthly QR/Mobile cap (100 RC) maxed for ${caps.promo.period}`,
        detail: zh
          ? '本月 +2.6% 已达 100 RC 上限。非紧急的大额内地消费建议留到下月 1 号之后再刷（按入账日计算！）。'
          : 'Extra +2.6% is full for this month. Hold non-urgent large Mainland purchases until the 1st of next month (posting date counts!).',
      });
    }
  } else {
    list.push({
      severity: 'info',
      title: zh
        ? '重要预告：2027 年 1 月 1 日起第 3 层改为按月门槛 + 月封顶'
        : 'Heads-up: Jan 1, 2027 rule change shifts Layer 3 to monthly caps',
      detail: zh
        ? '2027 年起，内地二维码/移动支付由“+2.0%（半年 8 万）”改为“每月满 ¥3,000 后 +2.6%，月封顶 100 RC”。可在上方切换“2027 年规则”提前预览。'
        : 'Starting Jan 1, 2027, QR/Mobile bonus changes from +2.0% (HK$80k/half-year) to +2.6% ONLY above RMB 3,000/month (capped at 100 RC/month). Toggle "2027 Rules" above to preview the impact.',
    });
  }

  if (caps.guru.tier !== 'off') {
    if (caps.guru.tier === 'go' && !caps.guru.activated) {
      const rem = round2(caps.guru.activationSpendHkd - caps.guru.rolling3MoHkd);
      list.push({
        severity: 'warning',
        title: zh
          ? `Travel Guru GO 级：连续 3 个月还差 HK$${rem.toLocaleString()} 外币实体消费`
          : `Travel Guru GO: HK$${rem.toLocaleString()} more physical FX spend needed in 3 months`,
        detail: zh
          ? '注意：Travel Guru 仅计入非港币的线下实体店 (POS / Apple Pay 闪付) 及合资格机酒预订，纯网购和微信/支付宝不计入。'
          : 'Remember: Travel Guru counts overseas/Mainland physical store (POS / Apple Pay NFC) & eligible bookings in non-HKD—plain online / WeChat / Alipay spend does not count.',
      });
    } else if (caps.guru.nextTier) {
      list.push({
        severity: 'info',
        title: zh
          ? `Travel Guru 升级进度 → 冲刺 ${caps.guru.nextTier.toUpperCase()} 级`
          : `Travel Guru upgrade path → ${caps.guru.nextTier.toUpperCase()}`,
        detail: zh
          ? `还差 HK$${caps.guru.remainingSpendForNextHkd.toLocaleString()} 合资格外币实体签账，以及 ${caps.guru.remainingBookingsForNext} 次机票/酒店/邮轮预订（单笔 ≥ HK$800）。`
          : `Need HK$${caps.guru.remainingSpendForNextHkd.toLocaleString()} more eligible FX spend and ${caps.guru.remainingBookingsForNext} more flight/hotel/cruise booking(s) (≥ HK$800 each) to upgrade.`,
      });
    }
    if (caps.guru.limitRc > 0 && caps.guru.remainingRc === 0) {
      list.push({
        severity: 'critical',
        title: zh
          ? `Travel Guru ${caps.guru.tier.toUpperCase()} 级上限 ($${caps.guru.limitRc} RC) 已用满`
          : `Travel Guru ${caps.guru.tier.toUpperCase()} RC cap ($${caps.guru.limitRc} RC) reached`,
        detail: zh
          ? '当前等级的 Travel Guru 额外返现已封顶，需升级至下一级或等下个会籍周期重置。'
          : 'You have maxed your current Travel Guru bonus pool until your next tier upgrade or membership renewal.',
      });
    }
  }

  if (leakedSpendRmb >= 500) {
    const potentialLost = round2(leakedSpendRmb * (settings.rulesYear === '2027' ? 0.026 : 0.02));
    list.push({
      severity: 'info',
      title: zh
        ? `渠道优化提示：有 ¥${round2(leakedSpendRmb).toLocaleString()} 走了非第 3 层渠道`
        : `Channel optimization: RMB ${round2(leakedSpendRmb).toLocaleString()} went through non-Layer-3 channels`,
      detail: zh
        ? `微信、支付宝、淘宝跳转银联和实体刷卡无法触发第 3 层加码（少拿约 ${potentialLost} RC）。线下或支持闪付的场景尽量改用 Apple Pay 或云闪付二维码。`
        : `WeChat, Alipay, Taobao UnionPay redirects, and physical card swipes miss Layer 3 (up to ~${potentialLost} RC). Where accepted, use Apple Pay NFC or UnionPay QR instead.`,
    });
  }

  if (mismatchCount > 0) {
    list.push({
      severity: 'critical',
      title: zh
        ? `发现 ${mismatchCount} 笔交易的 RC 入账存在未解释差异`
        : `${mismatchCount} transaction(s) have unexplained RC mismatches`,
      detail: zh
        ? '请在下方交易账本筛选“存在差异”，核查是否漏登赏世界、被按港币结算或命中不计奖赏 MCC。'
        : 'Filter the ledger by "Mismatch" below to check whether World 5X was missing, the merchant settled in HKD, or an excluded MCC was triggered.',
    });
  }

  if (totalPendingRc > 0) {
    list.push({
      severity: 'good',
      title: zh
        ? `另有 ${totalPendingRc.toFixed(2)} RC 推广 / Travel Guru 奖励等待汇丰批量入账`
        : `${totalPendingRc.toFixed(2)} RC in expected promotional/Guru batches still pending`,
      detail: zh
        ? '属于汇丰正常延迟：第 3 层二维码/移动支付加码和 Travel Guru 返现会在结单后数周统一入账，可在下方“Reward+ 户口总账核对”持续跟踪。'
        : 'Normal HSBC timing: Layer 3 QR/Mobile bonuses and Travel Guru rebates post weeks after statement close. Keep tracking them in the Reward+ Account Check panel.',
    });
  }

  return list;
}

/**
 * Reconcile the user's HSBC Reward+ RC Account balances (RMB pool & HKD pool)
 * against the calculated ledger.
 */
export function reconcileRcAccount(ledgerEval, rawRcAccount = {}) {
  const acc = {
    rmb: { ...DEFAULT_RC_ACCOUNT.rmb, ...(rawRcAccount.rmb || {}) },
    hkd: { ...DEFAULT_RC_ACCOUNT.hkd, ...(rawRcAccount.hkd || {}) },
  };

  // RMB transactions credit RMB RC pool; HKD + non-RMB foreign currencies credit HKD RC pool
  let rmbExpTotal = 0;
  let rmbPending = 0;
  let hkdExpTotal = 0;
  let hkdPending = 0;

  for (const r of ledgerEval.rows) {
    if (r.currency === 'RMB') {
      rmbExpTotal += r.expTotal;
      rmbPending += r.pendingRc;
    } else {
      hkdExpTotal += r.expTotal;
      hkdPending += r.pendingRc;
    }
  }

  const computePool = (poolInput, expTotal, pendingRc) => {
    const opening = Number(poolInput.openingBalance) || 0;
    const redeemed = Number(poolInput.redeemedRc) || 0;
    const batchCredits = Number(poolInput.batchCreditsRc) || 0;
    const actualBalance = Number(poolInput.actualRewardPlusBalance) || 0;

    // Expected ending balance once all pending promos land
    const expectedTotalEnding = round2(opening + expTotal - redeemed);
    // Expected balance right now (excluding still-pending promo/Guru, plus any lump-sum batches received)
    const remainingPending = round2(Math.max(0, pendingRc - batchCredits));
    const expectedPostedNow = round2(opening + (expTotal - remainingPending) - redeemed);
    const variance = round2(actualBalance - expectedPostedNow);
    const varianceVsTotal = round2(actualBalance - expectedTotalEnding);

    let state = 'ALIGNED';
    if (Math.abs(variance) <= 1.0) {
      state = remainingPending > 0 ? 'PENDING_ONLY' : 'ALIGNED';
    } else if (variance < -1.0) {
      state = 'SHORT';
    } else {
      state = 'EXTRA';
    }

    return {
      opening: round2(opening),
      redeemed: round2(redeemed),
      batchCredits: round2(batchCredits),
      actualBalance: round2(actualBalance),
      expEarned: round2(expTotal),
      remainingPending,
      expectedTotalEnding,
      expectedPostedNow,
      variance,
      varianceVsTotal,
      state,
    };
  };

  return {
    rmb: computePool(acc.rmb, rmbExpTotal, rmbPending),
    hkd: computePool(acc.hkd, hkdExpTotal, hkdPending),
  };
}

/**
 * Interactive "Before I Pay" simulator: given an upcoming purchase,
 * compare payment channels using current remaining caps & Travel Guru tier.
 */
export function simulatePurchase({ amount, currency, scenario }, ledgerState) {
  const amt = Number(amount) || 0;
  if (amt <= 0) return [];

  const { settings, caps } = ledgerState;
  const hkd = toHkd(amt, currency, settings.rmbToHkd);
  const rmb = toRmb(amt, currency, settings.rmbToHkd);
  const guruCfg = GURU_TIERS[settings.guruTier] || GURU_TIERS.off;

  const zh = settings.lang === 'zh';
  const scenarios = {
    mainland_offline: [
      { channel: 'apple_pay', label: zh ? 'Apple Pay（银联闪付 NFC）' : 'Apple Pay (UnionPay QuickPass NFC)', region: 'mainland', curr: 'RMB', feePct: 0, physical: true },
      { channel: 'unionpay_qr', label: zh ? '云闪付 / Reward+ 银联二维码' : 'UnionPay QR (CloudQuickPass / Reward+ QR)', region: 'mainland', curr: 'RMB', feePct: 0, physical: false },
      { channel: 'wechat_alipay', label: zh ? '内地微信支付 / 支付宝（直绑 Pulse）' : 'Mainland WeChat Pay / Alipay (Pulse bound)', region: 'mainland', curr: 'RMB', feePct: 0, physical: false },
      { channel: 'pos_physical', label: zh ? '实体 Pulse 卡刷卡 / 插卡' : 'Physical Pulse Card Swipe / Chip', region: 'mainland', curr: 'RMB', feePct: 0, physical: true },
    ],
    taobao_online: [
      { channel: 'apple_pay', label: zh ? '淘宝 → 云闪付 → Apple Pay（若支持唤起）' : 'Taobao → UnionPay → Apple Pay (if shown)', region: 'mainland', curr: 'RMB', feePct: 0, physical: false },
      { channel: 'taobao_unionpay', label: zh ? '淘宝 → 跳转云闪付/银联直接付款' : 'Taobao → UnionPay Card Redirect', region: 'mainland', curr: 'RMB', feePct: 0, physical: false },
      { channel: 'wechat_alipay', label: zh ? '淘宝 → 内地支付宝 / 微信支付（人民币）' : 'Taobao → Mainland Alipay / WeChat (RMB)', region: 'mainland', curr: 'RMB', feePct: 0, physical: false },
      { channel: 'online', label: zh ? '淘宝香港 / AlipayHK（港币结算 — 避坑！）' : 'Taobao HK / AlipayHK (HKD settlement — avoid!)', region: 'hk', curr: 'HKD', feePct: 1.5, physical: false },
    ],
    flight_hotel: [
      { channel: 'travel_booking', label: zh ? '外币预订机酒（≥HK$800，计入 Travel Guru）' : 'Foreign Currency Booking (≥ HK$800, counts for Guru)', region: 'overseas', curr: currency === 'HKD' ? 'RMB' : currency, feePct: 0, physical: true },
      { channel: 'online', label: zh ? '港币结算预订（错失赏世界与 Guru 外币）' : 'HKD-billed Booking (misses World 5X & Guru FX)', region: 'hk', curr: 'HKD', feePct: 0, physical: false },
    ],
    overseas_pos: [
      { channel: 'apple_pay', label: zh ? '海外实体店 Apple Pay NFC（外币）' : 'Overseas Apple Pay NFC (Foreign Currency)', region: 'overseas', curr: 'USD', feePct: 0, physical: true },
      { channel: 'pos_physical', label: zh ? '海外实体店刷卡 POS（外币）' : 'Overseas Physical POS (Foreign Currency)', region: 'overseas', curr: 'USD', feePct: 0, physical: true },
      { channel: 'pos_physical', label: zh ? '海外刷卡走 DCC 港币结算（避坑！）' : 'Overseas POS with DCC (Billed in HKD — avoid!)', region: 'hk', curr: 'HKD', feePct: 3.0, physical: false },
    ],
    hk_local: [
      { channel: 'pos_physical', label: zh ? '香港本地零售消费（港币）' : 'Hong Kong Local Retail (HKD)', region: 'hk', curr: 'HKD', feePct: 0, physical: false },
      { channel: 'excluded', label: zh ? 'AlipayHK / 八达通充值 / 缴费' : 'AlipayHK / Octopus Top-up / Bill Pay', region: 'hk', curr: 'HKD', feePct: 0, physical: false },
    ],
  };

  const options = scenarios[scenario] || scenarios.mainland_offline;

  return options
    .map((opt) => {
      const ch = CHANNEL_MAP[opt.channel];
      const baseRc = opt.channel === 'excluded' ? 0 : round2(amt * BASE_RATE);

      let worldRc = 0;
      if (settings.worldRegistered && opt.curr !== 'HKD' && opt.region !== 'hk' && opt.channel !== 'excluded') {
        const eligibleHkd = Math.min(hkd, caps.world.remainingSpendHkd);
        worldRc = round2((amt * (eligibleHkd / hkd)) * WORLD_RATE);
      }

      let promoRc = 0;
      if (['mainland', 'macau'].includes(opt.region) && ch.promoEligible) {
        if (settings.rulesYear === '2026') {
          const eligibleHkd = Math.min(hkd, caps.promo.remainingSpendHkd);
          promoRc = round2((amt * (eligibleHkd / hkd)) * PROMO_2026_RATE);
        } else {
          const prev = caps.promo.usedSpendRmb;
          const next = prev + rmb;
          const above =
            Math.max(0, next - PROMO_2027_MONTHLY_THRESHOLD_RMB) -
            Math.max(0, prev - PROMO_2027_MONTHLY_THRESHOLD_RMB);
          promoRc = round2(Math.min(above * PROMO_2027_RATE, caps.promo.remainingRc));
        }
      }

      let guruRc = 0;
      if (guruCfg.id !== 'off' && opt.curr !== 'HKD' && opt.region !== 'hk' && opt.physical && ch.guruPhysicalEligible) {
        const willActivate =
          guruCfg.id !== 'go' || caps.guru.rolling3MoHkd + hkd >= guruCfg.activationSpendHkd;
        if (willActivate) {
          guruRc = round2(Math.min(hkd * guruCfg.rate, caps.guru.remainingRc));
        }
      }

      const totalRc = round2(baseRc + worldRc + promoRc + guruRc);
      const feeCost = round2(amt * (opt.feePct / 100));
      const netGain = round2(totalRc - feeCost);
      const netRatePct = amt > 0 ? round2((netGain / amt) * 100) : 0;

      return {
        ...opt,
        baseRc,
        worldRc,
        promoRc,
        guruRc,
        totalRc,
        feeCost,
        netGain,
        netRatePct,
      };
    })
    .sort((a, b) => b.netGain - a.netGain);
}
