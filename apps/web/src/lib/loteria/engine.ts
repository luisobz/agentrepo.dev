export type MainPrizeKind =
  | 'first'
  | 'second'
  | 'third'
  | 'fourth'
  | 'fifth'
  | 'pedrea';

export interface SnapshotPrize {
  number: string;
  kind: MainPrizeKind;
}

export interface LotterySnapshot {
  year: number;
  verified: boolean;
  complete: boolean;
  source: string | null;
  updated_at: string | null;
  prizes: SnapshotPrize[];
}

export interface LotteryEntryInput {
  number: string;
  played?: string;
  paid?: string | null;
}

export interface PrizeHit {
  kind: string;
  perDecimo: number;
  gross: string;
}

export interface LotteryCheckResult {
  number: string;
  status: 'prize_confirmed' | 'no_prize' | 'pending' | 'source_unavailable';
  final: boolean;
  played: string;
  paid: string;
  donationOrFee: string;
  prizes: PrizeHit[];
  gross: string | null;
  estimatedTax: string | null;
  net: string | null;
  source: string | null;
  updatedAt: string | null;
}

export interface LotteryBatchResult {
  results: LotteryCheckResult[];
  knownNet: string;
  final: boolean;
}

export const DEFAULT_RESULTS_URL =
  'https://media.agentrepo.dev/loteria/2026-results.json';

const PRIZE_PER_DECIMO_EUR: Record<MainPrizeKind, number> = {
  first: 400_000,
  second: 125_000,
  third: 50_000,
  fourth: 20_000,
  fifth: 6_000,
  pedrea: 100,
};

const EXPECTED_COUNTS: Record<MainPrizeKind, number> = {
  first: 1,
  second: 1,
  third: 1,
  fourth: 2,
  fifth: 8,
  pedrea: 1794,
};

const APPROX_EUR: Record<'first' | 'second' | 'third', number> = {
  first: 2_000,
  second: 1_250,
  third: 960,
};

const EXEMPT_PER_DECIMO_EUR = 40_000;
const FIVE_DIGITS = /^[0-9]{5}$/;
const MONEY_PATTERN = /^[0-9]+(?:\.[0-9]{1,2})?$/;

export class LotteryValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'LotteryValidationError';
  }
}

/** Parses a positive euro amount with at most 2 decimals into integer cents. */
export function parseEuroCents(raw: string): number {
  const normalized = raw.trim().replace(',', '.');
  if (!MONEY_PATTERN.test(normalized)) {
    throw new LotteryValidationError('Importes inválidos');
  }
  const [whole, frac = ''] = normalized.split('.');
  const cents =
    Number.parseInt(whole, 10) * 100 +
    Number.parseInt(frac.padEnd(2, '0'), 10);
  if (!Number.isSafeInteger(cents) || cents <= 0) {
    throw new LotteryValidationError('Importes inválidos');
  }
  return cents;
}

/** Formats integer cents as fixed two-decimal euro string. */
export function formatCents(cents: number): string {
  const sign = cents < 0 ? '-' : '';
  const abs = Math.abs(cents);
  const euros = Math.floor(abs / 100);
  const rem = String(abs % 100).padStart(2, '0');
  return `${sign}${euros}.${rem}`;
}

/** Half-up integer division for non-negative numerator and positive denominator. */
function divRoundHalfUp(numerator: number, denominator: number): number {
  return Math.floor((numerator + Math.floor(denominator / 2)) / denominator);
}

/** Computes exact proportional euro cents for a prize per 20 EUR decimo. */
function proportionalCents(perDecimoEur: number, playedCents: number): number {
  return divRoundHalfUp(perDecimoEur * playedCents, 20);
}

/** Computes 20 % tax over the portion above 40,000 EUR per decimo, scaled proportionally. */
function proportionalTaxCents(
  perDecimoEur: number,
  playedCents: number,
): number {
  const taxableEur = Math.max(0, perDecimoEur - EXEMPT_PER_DECIMO_EUR);
  if (taxableEur === 0) return 0;
  return divRoundHalfUp(taxableEur * playedCents, 100);
}

function validateSnapshotSchema(snapshot: unknown): {
  rows: SnapshotPrize[];
  verified: boolean;
  complete: boolean;
  source: string | null;
  updatedAt: string | null;
} {
  if (!snapshot || typeof snapshot !== 'object') {
    throw new Error('Snapshot missing');
  }
  const s = snapshot as Record<string, unknown>;
  if (s.year !== 2026 || !Array.isArray(s.prizes)) {
    throw new Error('Invalid snapshot year or prizes');
  }

  const seen = new Set<string>();
  const counts: Record<MainPrizeKind, number> = {
    first: 0,
    second: 0,
    third: 0,
    fourth: 0,
    fifth: 0,
    pedrea: 0,
  };
  const rows: SnapshotPrize[] = [];

  for (const item of s.prizes) {
    if (!item || typeof item !== 'object') throw new Error('Invalid prize row');
    const row = item as Record<string, unknown>;
    const num = row.number;
    const kind = row.kind;
    if (
      typeof num !== 'string' ||
      !FIVE_DIGITS.test(num) ||
      seen.has(num) ||
      typeof kind !== 'string' ||
      !(kind in PRIZE_PER_DECIMO_EUR)
    ) {
      throw new Error('Invalid prize entry');
    }
    const typedKind = kind as MainPrizeKind;
    seen.add(num);
    counts[typedKind] += 1;
    if (counts[typedKind] > EXPECTED_COUNTS[typedKind]) {
      throw new Error('Too many prizes for category');
    }
    rows.push({ number: num, kind: typedKind });
  }

  const source = typeof s.source === 'string' && s.source ? s.source : null;
  const updatedAt =
    typeof s.updated_at === 'string' && s.updated_at ? s.updated_at : null;
  const verified = s.verified === true && Boolean(source) && Boolean(updatedAt);
  const allCountsMatch = (
    Object.keys(EXPECTED_COUNTS) as MainPrizeKind[]
  ).every((k) => counts[k] === EXPECTED_COUNTS[k]);
  const complete = verified && s.complete === true && allCountsMatch;

  return { rows, verified, complete, source, updatedAt };
}

export function validateNumber(
  input: LotteryEntryInput,
  snapshot: LotterySnapshot | null,
): LotteryCheckResult {
  const num = typeof input.number === 'string' ? input.number.trim() : '';
  if (!FIVE_DIGITS.test(num)) {
    throw new LotteryValidationError('Número: cinco cifras como texto');
  }
  const playedCents = parseEuroCents(input.played ?? '20');
  const paidCents =
    input.paid === undefined || input.paid === null || input.paid === ''
      ? playedCents
      : parseEuroCents(input.paid);
  if (paidCents < playedCents) {
    throw new LotteryValidationError('El importe pagado no puede ser inferior al jugado');
  }

  let parsed: ReturnType<typeof validateSnapshotSchema>;
  try {
    parsed = validateSnapshotSchema(snapshot);
  } catch {
    return {
      number: num,
      status: 'source_unavailable',
      final: false,
      played: formatCents(playedCents),
      paid: formatCents(paidCents),
      donationOrFee: formatCents(paidCents - playedCents),
      prizes: [],
      gross: null,
      estimatedTax: null,
      net: null,
      source: null,
      updatedAt: null,
    };
  }

  if (!parsed.verified) {
    return {
      number: num,
      status: 'pending',
      final: false,
      played: formatCents(playedCents),
      paid: formatCents(paidCents),
      donationOrFee: formatCents(paidCents - playedCents),
      prizes: [],
      gross: null,
      estimatedTax: null,
      net: null,
      source: parsed.source,
      updatedAt: parsed.updatedAt,
    };
  }

  const hits: PrizeHit[] = [];
  let totalGrossCents = 0;
  let totalTaxCents = 0;
  const x = Number.parseInt(num, 10);

  const addHit = (kind: string, perDecimoEur: number) => {
    const grossCents = proportionalCents(perDecimoEur, playedCents);
    const taxCents = proportionalTaxCents(perDecimoEur, playedCents);
    totalGrossCents += grossCents;
    totalTaxCents += taxCents;
    hits.push({
      kind,
      perDecimo: perDecimoEur,
      gross: formatCents(grossCents),
    });
  };

  for (const row of parsed.rows) {
    const v = Number.parseInt(row.number, 10);
    if (num === row.number) {
      addHit(row.kind, PRIZE_PER_DECIMO_EUR[row.kind]);
    }
    if (
      row.kind === 'first' ||
      row.kind === 'second' ||
      row.kind === 'third'
    ) {
      const prev = (v + 99_999) % 100_000;
      const next = (v + 1) % 100_000;
      if (x === prev || x === next) {
        addHit(`approx_${row.kind}`, APPROX_EUR[row.kind]);
      }
      if (num !== row.number && num.slice(-2) === row.number.slice(-2)) {
        addHit(`ending_${row.kind}`, 100);
      }
    }
    if (
      (row.kind === 'first' ||
        row.kind === 'second' ||
        row.kind === 'third' ||
        row.kind === 'fourth') &&
      num !== row.number &&
      num.slice(0, 3) === row.number.slice(0, 3)
    ) {
      addHit(`hundred_${row.kind}`, 100);
    }
    if (
      row.kind === 'first' &&
      num !== row.number &&
      num.slice(-1) === row.number.slice(-1)
    ) {
      addHit('refund', 20);
    }
  }

  const hasMoney = hits.length > 0 || parsed.complete;
  return {
    number: num,
    status:
      hits.length > 0
        ? 'prize_confirmed'
        : parsed.complete
          ? 'no_prize'
          : 'pending',
    final: parsed.complete,
    played: formatCents(playedCents),
    paid: formatCents(paidCents),
    donationOrFee: formatCents(paidCents - playedCents),
    prizes: hits,
    gross: hasMoney ? formatCents(totalGrossCents) : null,
    estimatedTax: hasMoney ? formatCents(totalTaxCents) : null,
    net: hasMoney ? formatCents(totalGrossCents - totalTaxCents) : null,
    source: parsed.source,
    updatedAt: parsed.updatedAt,
  };
}

export function validateBatch(
  entries: LotteryEntryInput[],
  snapshot: LotterySnapshot | null,
): LotteryBatchResult {
  if (!Array.isArray(entries) || entries.length < 1 || entries.length > 100) {
    throw new LotteryValidationError('Entre 1 y 100 participaciones');
  }
  const results = entries.map((entry) => validateNumber(entry, snapshot));
  let knownNetCents = 0;
  for (const r of results) {
    if (r.net !== null && r.net !== '0.00') {
      knownNetCents += parseEuroCents(r.net);
    }
  }
  return {
    results,
    knownNet: formatCents(knownNetCents),
    final: results.every((r) => r.final),
  };
}

let cachedSnapshot: { data: LotterySnapshot; expiresAt: number } | null = null;
const CACHE_TTL_MS = 60_000;

export async function loadLotterySnapshot(
  url = process.env.LOTERIA_RESULTS_URL || DEFAULT_RESULTS_URL,
  fetchImpl: typeof fetch = fetch,
): Promise<LotterySnapshot | null> {
  if (!url.startsWith('https://')) {
    return null;
  }
  const now = Date.now();
  if (cachedSnapshot && cachedSnapshot.expiresAt > now) {
    return cachedSnapshot.data;
  }
  try {
    const res = await fetchImpl(url, {
      signal: AbortSignal.timeout(5_000),
      headers: { Accept: 'application/json' },
      cache: 'no-store',
    });
    if (!res.ok) return null;
    const data = (await res.json()) as LotterySnapshot;
    cachedSnapshot = { data, expiresAt: now + CACHE_TTL_MS };
    return data;
  } catch {
    return cachedSnapshot?.data ?? null;
  }
}
