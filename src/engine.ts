/**
 * Incident-to-Fix — deterministic replay engine (pure TypeScript, zero side effects).
 *
 * Design rules:
 *  - Raw policies carry ONLY id, issueDate, tier, basePremium and chargedPremium.
 *  - No incident flag is ever stored on a policy. Every classification is derived
 *    by re-pricing raw inputs against the ratified spec and attributing any
 *    divergence to the production change that introduced it.
 *  - All money values are integer USD. Display currency (USD / INR) is a UI concern
 *    that reuses the same numeric values.
 */

export type Tier = 'T1' | 'T2' | 'T3' | 'T4';
export type Currency = 'USD' | 'INR';
export type CaseType = 'A' | 'B';
export type IncidentCode = 'INC-A' | 'INC-B';
export type Verdict = 'BLOCKED' | 'ALLOWED';

export const TIERS: Tier[] = ['T1', 'T2', 'T3', 'T4'];

/* -------------------------------------------------------------------------- */
/*  Ratified specification (single source of truth for "expected" premium)    */
/* -------------------------------------------------------------------------- */

export interface TierSpec {
  factor: number;
  label: string;
}

export interface RatifiedSpec {
  specId: string;
  title: string;
  approvedBy: string;
  approvalRef: string;
  effectiveFrom: string;
  tierRuleId: string;
  tierRuleTitle: string;
  adjRuleId: string;
  adjRuleTitle: string;
  tiers: Record<Tier, TierSpec>;
  adjFactor: number;
}

export const RATIFIED_SPEC: RatifiedSpec = {
  specId: 'UW-SPEC-2024-09',
  title: 'Commercial Auto Rating — Ratified Factor Memo',
  approvedBy: 'Underwriting Committee',
  approvalRef: 'APP-UW-901',
  effectiveFrom: '2024-08-15T00:00:00Z',
  tierRuleId: 'RR-TERR-01',
  tierRuleTitle: 'Territory tier rating factor',
  adjRuleId: 'RR-ADJ-02',
  adjRuleTitle: 'Policy adjustment factor',
  tiers: {
    T1: { factor: 1.0, label: 'Preferred — low-loss territory' },
    T2: { factor: 1.05, label: 'Standard — moderate-loss territory' },
    T3: { factor: 1.1, label: 'Elevated — developing zone' },
    T4: { factor: 1.225, label: 'High-density metro territory' },
  },
  adjFactor: 1.0,
};

/* -------------------------------------------------------------------------- */
/*  Change log (8 chronological production changes)                           */
/* -------------------------------------------------------------------------- */

export type ChangeType =
  | 'baseline'
  | 'statutory'
  | 'config'
  | 'decoy'
  | 'eligibility'
  | 'hotfix'
  | 'unauthorized'
  | 'rollback';

export interface ChangeLogEntry {
  id: string;
  effectiveAt: string;
  version: string;
  title: string;
  summary: string;
  actor: string;
  actorVia: string | null;
  approvalStatus: 'Approved' | 'Missing Ticket';
  approvalRef: string | null;
  approvedBy: string | null;
  changeType: ChangeType;
  /** Premium-factor mutations applied on top of the previous live config. */
  tierFactorPatch?: Partial<Record<Tier, number>>;
  adjFactorPatch?: number;
  /** Operational fields that carry NO premium impact (decoys / statutory / eligibility). */
  operationalPatch?: Record<string, string | number>;
  impactNote: string;
  evidenceIds: string[];
}

export const PRODUCTION_CHANGE_LOG: ChangeLogEntry[] = [
  {
    id: 'CHG-2401',
    effectiveAt: '2024-08-15T09:30:00Z',
    version: 'v2.3-baseline',
    title: 'Q3 rating engine baseline',
    summary:
      'Baseline deployment: T1 1.00, T2 1.05, T3 1.10, T4 1.225, adjustment factor 1.00. Industrialised by the Underwriting Committee.',
    actor: 'eng-priya.sharma',
    actorVia: null,
    approvalStatus: 'Approved',
    approvalRef: 'UW-CTR-2401',
    approvedBy: 'Underwriting Committee',
    changeType: 'baseline',
    tierFactorPatch: { T1: 1.0, T2: 1.05, T3: 1.1, T4: 1.225 },
    adjFactorPatch: 1.0,
    operationalPatch: {
      'statutory.min_tp_cover': 500000,
      'geo.postal_mapping': 'NCR_Zone_B',
      'eligibility.max_vehicle_age': 12,
    },
    impactNote: 'Baseline factors match the ratified memo.',
    evidenceIds: ['EV-001'],
  },
  {
    id: 'CHG-2402',
    effectiveAt: '2024-08-22T14:15:00Z',
    version: 'v2.3.1',
    title: 'Statutory minimum limit update',
    summary:
      'Regulatory alignment of the statutory third-party liability minimum limit (500,000 → 750,000). No rating factor touched.',
    actor: 'eng-arun.v',
    actorVia: null,
    approvalStatus: 'Approved',
    approvalRef: 'CAB-APPR-2402',
    approvedBy: 'CAB',
    changeType: 'statutory',
    operationalPatch: { 'statutory.min_tp_cover': 750000 },
    impactNote: 'No premium impact — statutory limit only.',
    evidenceIds: [],
  },
  {
    id: 'CHG-2403',
    effectiveAt: '2024-09-03T08:30:00Z',
    version: 'v2.4-prod',
    title: 'Tier-4 territory factor release',
    summary:
      'CAB-approved release. The pipeline deployed a superseded draft value (T4 1.15) instead of the ratified 1.225 carried in the approval pack. DEFECT A — right ticket, wrong math.',
    actor: 'svc-rating-release',
    actorVia: 'release pipeline',
    approvalStatus: 'Approved',
    approvalRef: 'CAB-APPR-2403',
    approvedBy: 'CAB',
    changeType: 'config',
    tierFactorPatch: { T4: 1.15 },
    impactNote: 'DEFECT A — Tier-4 factor lowered from 1.225 to 1.15.',
    evidenceIds: ['EV-001', 'EV-002', 'EV-003', 'EV-004', 'EV-005'],
  },
  {
    id: 'CHG-2404',
    effectiveAt: '2024-09-05T11:00:00Z',
    version: 'v2.4.1',
    title: 'NCR postal remap (decoy)',
    summary:
      'Realigned 12 NCR postal codes from NCR_Zone_B to NCR_Zone_A for reporting. No rating factor or premium field was changed.',
    actor: 'eng-deepa.m',
    actorVia: null,
    approvalStatus: 'Approved',
    approvalRef: 'CAB-APPR-2404',
    approvedBy: 'CAB',
    changeType: 'decoy',
    operationalPatch: { 'geo.postal_mapping': 'NCR_Zone_A' },
    impactNote: 'Decoy change — zero financial impact; must clear at 0.',
    evidenceIds: [],
  },
  {
    id: 'CHG-2405',
    effectiveAt: '2024-09-10T10:00:00Z',
    version: 'v2.4.2',
    title: 'Maximum vehicle age 12 → 15',
    summary:
      'Eligibility rule widened to accept vehicles up to 15 years old. Existing policy premiums are unaffected.',
    actor: 'eng-arun.v',
    actorVia: null,
    approvalStatus: 'Approved',
    approvalRef: 'CAB-APPR-2405',
    approvedBy: 'CAB',
    changeType: 'eligibility',
    operationalPatch: { 'eligibility.max_vehicle_age': 15 },
    impactNote: 'No premium impact — eligibility only.',
    evidenceIds: [],
  },
  {
    id: 'CHG-2406',
    effectiveAt: '2024-09-14T09:00:00Z',
    version: 'v2.4.3',
    title: 'Hotfix — restore Tier-4 factor',
    summary: 'Restores the Tier-4 territory factor from 1.15 back to the ratified 1.225.',
    actor: 'eng-priya.sharma',
    actorVia: null,
    approvalStatus: 'Approved',
    approvalRef: 'CAB-APPR-2406',
    approvedBy: 'CAB',
    changeType: 'hotfix',
    tierFactorPatch: { T4: 1.225 },
    impactNote: 'Restorative hotfix — no variance for policies issued after 2024-09-14 09:00 UTC.',
    evidenceIds: [],
  },
  {
    id: 'CHG-UNAUTH',
    effectiveAt: '2024-09-18T03:14:00Z',
    version: 'v2.4.4-hotfix',
    title: 'Direct ConfigMap override (no ticket)',
    summary:
      'The policy adjustment factor was lowered from 1.00 to 0.95 by directly patching adj-engine.yaml with cluster-admin credentials. No change ticket or CAB approval exists. DEFECT B.',
    actor: 'unknown-operator',
    actorVia: 'cluster-admin',
    approvalStatus: 'Missing Ticket',
    approvalRef: null,
    approvedBy: null,
    changeType: 'unauthorized',
    adjFactorPatch: 0.95,
    impactNote: 'DEFECT B — adjustment factor lowered from 1.00 to 0.95 with missing authorization evidence.',
    evidenceIds: ['EV-006', 'EV-007', 'EV-008', 'EV-009', 'EV-010'],
  },
  {
    id: 'CHG-2407',
    effectiveAt: '2024-09-22T07:00:00Z',
    version: 'v2.4.5',
    title: 'Rollback — restore adjustment factor',
    summary: 'Approved rollback that restores the adjustment factor from 0.95 back to the ratified 1.00.',
    actor: 'eng-priya.sharma',
    actorVia: null,
    approvalStatus: 'Approved',
    approvalRef: 'CAB-APPR-2407',
    approvedBy: 'CAB',
    changeType: 'rollback',
    adjFactorPatch: 1.0,
    impactNote: 'Restorative rollback — no variance for policies issued after 2024-09-22 07:00 UTC.',
    evidenceIds: [],
  },
];

/* -------------------------------------------------------------------------- */
/*  Shared labels                                                             */
/* -------------------------------------------------------------------------- */

export const ROUTE_A = 'Route to Actuary & Engineering';
export const ROUTE_B = 'Escalate to Security — Missing Auth';
export const ROUTE_ALLOWED = 'No routing required — cleared by gate';
export const CASE_A_LABEL = 'Case A · Approved Change, Incorrect Math';
export const CASE_B_LABEL = 'Case B · Suspected Unauthorized Change — Escalate to Security';

export const EXPECTED_RECONCILIATION = {
  policies: 100,
  flagged: 45,
  clean: 55,
  incACount: 37,
  incAExposure: 44400,
  incBCount: 8,
  incBExposure: 4000,
  totalExposure: 48400,
  policy1042: { base: 16000, charged: 18400, expected: 19600, shortfall: 1200 },
} as const;

/* -------------------------------------------------------------------------- */
/*  Live configuration derived from the change log                            */
/* -------------------------------------------------------------------------- */

export interface RatingConfig {
  tierFactors: Record<Tier, number>;
  adjFactor: number;
  operational: Record<string, string | number>;
}

export interface LiveConfigState {
  config: RatingConfig;
  /** Last change that wrote each premium factor (used for causal attribution). */
  lastWriter: { tier: Record<Tier, string | null>; adj: string | null };
  appliedChangeIds: string[];
  latestChange: ChangeLogEntry | null;
}

export function chronological(changeLog: ChangeLogEntry[]): ChangeLogEntry[] {
  return [...changeLog].sort((a, b) => {
    const t = Date.parse(a.effectiveAt) - Date.parse(b.effectiveAt);
    return t !== 0 ? t : a.id.localeCompare(b.id);
  });
}

/**
 * Applies every change effective on or before `atIso`, in chronological order.
 * No snapshot is stored on any policy: the live config is always rebuilt from the log.
 */
export function getLiveConfigAt(changeLog: ChangeLogEntry[], atIso: string): LiveConfigState {
  const config: RatingConfig = {
    // Pre-baseline placeholders; CHG-2401 initialises every premium factor.
    tierFactors: { T1: 0, T2: 0, T3: 0, T4: 0 },
    adjFactor: 0,
    operational: {},
  };
  const lastWriter: LiveConfigState['lastWriter'] = {
    tier: { T1: null, T2: null, T3: null, T4: null },
    adj: null,
  };
  const appliedChangeIds: string[] = [];
  let latestChange: ChangeLogEntry | null = null;
  const at = Date.parse(atIso);

  for (const change of chronological(changeLog)) {
    if (Date.parse(change.effectiveAt) > at) continue;
    appliedChangeIds.push(change.id);
    latestChange = change;
    if (change.tierFactorPatch) {
      for (const tier of TIERS) {
        const value = change.tierFactorPatch[tier];
        if (value !== undefined) {
          config.tierFactors[tier] = value;
          lastWriter.tier[tier] = change.id;
        }
      }
    }
    if (change.adjFactorPatch !== undefined) {
      config.adjFactor = change.adjFactorPatch;
      lastWriter.adj = change.id;
    }
    if (change.operationalPatch) {
      Object.assign(config.operational, change.operationalPatch);
    }
  }

  return { config, lastWriter, appliedChangeIds, latestChange };
}

/** Single deterministic rating formula used for both expected and charged premium. */
export function computePremium(basePremium: number, tierFactor: number, adjFactor: number): number {
  return Math.round(basePremium * tierFactor * adjFactor);
}

export function normalizeFactor(value: number): number {
  return Math.round(value * 1000) / 1000;
}

export function factorsEqual(a: number, b: number): boolean {
  return Math.abs(a - b) < 1e-9;
}

/* -------------------------------------------------------------------------- */
/*  Synthetic policy book (deterministic, 100 records, IDs 1001–1100)          */
/* -------------------------------------------------------------------------- */

export interface RawPolicy {
  id: number;
  issueDate: string; // ISO-8601 UTC timestamp
  tier: Tier;
  basePremium: number;
  /** Premium recorded by the PAS, computed from whatever config was live on issueDate. */
  chargedPremium: number;
}

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function addDays(startIsoDate: string, days: number): string {
  const [y, m, d] = startIsoDate.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d + days)).toISOString().slice(0, 10);
}

function isoAt(dateIso: string, time: string): string {
  return `${dateIso}T${time}:00Z`;
}

const TIME_SLOTS: Record<number, string[]> = {
  1: ['11:20'],
  2: ['10:10', '14:35'],
  3: ['09:35', '12:15', '15:05'],
  4: ['09:20', '11:10', '13:45', '15:40'],
  5: ['09:12', '10:48', '12:05', '14:22', '15:55'],
};

const BASE_BANDS: Record<Tier, [number, number]> = {
  T1: [6500, 12000],
  T2: [8500, 15500],
  T3: [11000, 19500],
  T4: [13000, 23500],
};

function randomBase(rng: () => number, tier: Tier): number {
  const [lo, hi] = BASE_BANDS[tier];
  return Math.round((lo + rng() * (hi - lo)) / 100) * 100;
}

/**
 * 37 Tier-4 base premiums (including 16,000 for Policy 1042). Every value is a
 * multiple of 200, so the shortfall at T4 1.15 vs 1.225 is exactly 0.075 × base
 * and the 37 shortfalls sum to 0.075 × 592,000 = 44,400.
 */
function tier4WindowBases(): number[] {
  const highPairs = Array.from({ length: 12 }, (_, i) => 16200 + i * 200); // 16,200 … 18,400
  const lowPairs = Array.from({ length: 12 }, (_, i) => 15800 - i * 200); // 15,800 … 13,600
  const lowExtremes = [10600, 10800, 11000, 11200, 11400];
  const highExtremes = [18600, 19000, 19200, 19400, 19600, 19800, 21400];
  const values = [16000, ...highPairs, ...lowPairs, ...lowExtremes, ...highExtremes];

  // Deterministic Fisher–Yates shuffle so the book reads like a real portfolio.
  const rng = mulberry32(0x2403);
  for (let i = values.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [values[i], values[j]] = [values[j], values[i]];
  }
  // Pin 16,000 to position 11 → ID 1042 (12th policy of the Sep 3–13 batch).
  const idx = values.indexOf(16000);
  [values[11], values[idx]] = [values[idx], values[11]];
  return values;
}

/**
 * Deterministic 100-policy synthetic book.
 *
 *  - 1001–1030  (30): clean baseline, Aug 16 – Sep 2 (mix of T1–T4 incl. clean T4 before Defect A).
 *  - 1031–1042  (12): Tier-4, Sep 3–13 (includes Policy 1042: base 16,000, charged 18,400).
 *  - 1043–1052  (10): non-Tier-4 controls, Sep 3–13 (must replay to zero variance).
 *  - 1053–1077  (25): Tier-4, Sep 3–13.
 *  - 1078–1085   (8): T1, Sep 18–21, base 10,000, charged 9,500 under live adj 0.95.
 *  - 1086–1100  (15): clean baseline after rollback, Sep 22–30.
 */
export function generateSyntheticPolicies(): RawPolicy[] {
  const rng = mulberry32(0x1f1a2024);
  const drafts: { id: number; issueDate: string; tier: Tier; basePremium: number }[] = [];
  let nextId = 1001;

  // --- 1001–1030: clean baseline, Aug 16 – Sep 2 -----------------------------
  const baselineCounts = [3, 1, 2, 1, 2, 2, 1, 2, 1, 2, 1, 2, 2, 1, 2, 1, 2, 2];
  const baselineTiers: Tier[] = [
    'T1', 'T2', 'T3', 'T4', 'T2', 'T1', 'T3', 'T4', 'T2', 'T3',
    'T1', 'T2', 'T4', 'T3', 'T2', 'T1', 'T4', 'T3', 'T2', 'T4',
    'T1', 'T3', 'T2', 'T4', 'T3', 'T1', 'T2', 'T4', 'T3', 'T2',
  ];
  let tierCursor = 0;
  baselineCounts.forEach((count, dayIdx) => {
    const date = addDays('2024-08-16', dayIdx);
    const slots = TIME_SLOTS[count];
    for (let k = 0; k < count; k++) {
      const tier = baselineTiers[tierCursor++];
      drafts.push({ id: nextId++, issueDate: isoAt(date, slots[k]), tier, basePremium: randomBase(rng, tier) });
    }
  });

  // --- 1031–1077: Sep 3–13 batch (37 Tier-4 + 10 non-Tier-4 controls) --------
  const sepCounts = [5, 4, 5, 4, 4, 5, 4, 4, 4, 4, 4];
  const sepDates: { date: string; time: string }[] = [];
  sepCounts.forEach((count, dayIdx) => {
    const date = addDays('2024-09-03', dayIdx);
    for (const time of TIME_SLOTS[count]) sepDates.push({ date, time });
  });

  const t4Bases = tier4WindowBases();
  const controlTiers: Tier[] = ['T2', 'T3', 'T1', 'T2', 'T3', 'T1', 'T2', 'T3', 'T2', 'T3'];
  let t4Cursor = 0;
  let controlCursor = 0;
  for (let id = 1031; id <= 1077; id++) {
    const slot = sepDates[id - 1031];
    if (id >= 1043 && id <= 1052) {
      const tier = controlTiers[controlCursor++];
      drafts.push({ id, issueDate: isoAt(slot.date, slot.time), tier, basePremium: randomBase(rng, tier) });
    } else {
      drafts.push({ id, issueDate: isoAt(slot.date, slot.time), tier: 'T4', basePremium: t4Bases[t4Cursor++] });
    }
  }

  // --- 1078–1085: Defect B window, Sep 18–21, T1 base 10,000 -----------------
  nextId = 1078;
  const incBSlots: [string, string][] = [
    ['2024-09-18', '09:20'],
    ['2024-09-18', '14:05'],
    ['2024-09-19', '10:10'],
    ['2024-09-19', '15:30'],
    ['2024-09-20', '09:45'],
    ['2024-09-20', '13:55'],
    ['2024-09-21', '11:15'],
    ['2024-09-21', '16:05'],
  ];
  for (const [date, time] of incBSlots) {
    drafts.push({ id: nextId++, issueDate: isoAt(date, time), tier: 'T1', basePremium: 10000 });
  }

  // --- 1086–1100: clean baseline after rollback, Sep 22–30 -------------------
  const postCounts = [2, 2, 2, 2, 2, 2, 1, 1, 1];
  const postTiers: Tier[] = ['T2', 'T4', 'T1', 'T3', 'T4', 'T2', 'T1', 'T3', 'T4', 'T2', 'T3', 'T1', 'T4', 'T2', 'T3'];
  let postCursor = 0;
  postCounts.forEach((count, dayIdx) => {
    const date = addDays('2024-09-22', dayIdx);
    const slots = TIME_SLOTS[count];
    for (let k = 0; k < count; k++) {
      const tier = postTiers[postCursor++];
      drafts.push({ id: nextId++, issueDate: isoAt(date, slots[k]), tier, basePremium: randomBase(rng, tier) });
    }
  });

  // Charged premium is the recorded PAS outcome: whatever config was live on issueDate.
  return drafts.map((d) => {
    const live = getLiveConfigAt(PRODUCTION_CHANGE_LOG, d.issueDate);
    return {
      id: d.id,
      issueDate: d.issueDate,
      tier: d.tier,
      basePremium: d.basePremium,
      chargedPremium: computePremium(d.basePremium, live.config.tierFactors[d.tier], live.config.adjFactor),
    };
  });
}

/* -------------------------------------------------------------------------- */
/*  Replay + attribution + classification                                     */
/* -------------------------------------------------------------------------- */

export type VarianceDirection = 'shortfall' | 'overcharge' | 'none';

export interface ReplayPolicyResult {
  policy: RawPolicy;
  expectedPremium: number;
  /** expectedPremium − chargedPremium. Positive = undercharge shortfall; negative = overcharge. */
  variance: number;
  direction: VarianceDirection;
  flagged: boolean;
  /** Config that was live on issueDate (rebuilt from the change log). */
  live: LiveConfigState;
  /** Latest applied version on issueDate (e.g. v2.4.1). */
  liveVersion: string;
  liveChangeId: string | null;
  /** Causal change: the change that introduced the divergent factor still live on issueDate. */
  linkedChange: ChangeLogEntry | null;
  linkedChangeId: string | null;
  linkedField: 'tier' | 'adj' | null;
  ruleId: string | null;
  ruleTitle: string | null;
  caseType: CaseType | null;
  classification: 'INC-A' | 'INC-B' | 'Clean';
  route: string | null;
  classificationLabel: string;
}

function attributeDivergence(
  live: LiveConfigState,
  changeById: Map<string, ChangeLogEntry>,
): { change: ChangeLogEntry | null; field: 'tier' | 'adj'; tier: Tier | null; delta: number } | null {
  interface Candidate {
    field: 'tier' | 'adj';
    tier: Tier | null;
    changeId: string | null;
    delta: number;
  }
  const candidates: Candidate[] = [];

  for (const tier of TIERS) {
    const liveVal = live.config.tierFactors[tier];
    const ratifiedVal = RATIFIED_SPEC.tiers[tier].factor;
    if (!factorsEqual(liveVal, ratifiedVal)) {
      candidates.push({ field: 'tier', tier, changeId: live.lastWriter.tier[tier], delta: Math.abs(liveVal - ratifiedVal) });
    }
  }
  if (!factorsEqual(live.config.adjFactor, RATIFIED_SPEC.adjFactor)) {
    candidates.push({
      field: 'adj',
      tier: null,
      changeId: live.lastWriter.adj,
      delta: Math.abs(live.config.adjFactor - RATIFIED_SPEC.adjFactor),
    });
  }
  if (candidates.length === 0) return null;

  // Deterministic pick: largest relative deviation, then most recent writer, then factor order.
  candidates.sort((a, b) => {
    if (b.delta !== a.delta) return b.delta - a.delta;
    const ca = a.changeId ? changeById.get(a.changeId) : undefined;
    const cb = b.changeId ? changeById.get(b.changeId) : undefined;
    const ta = ca ? Date.parse(ca.effectiveAt) : 0;
    const tb = cb ? Date.parse(cb.effectiveAt) : 0;
    if (tb !== ta) return tb - ta;
    return (a.tier ?? 'T0').localeCompare(b.tier ?? 'T0');
  });

  const top = candidates[0];
  return {
    change: top.changeId ? changeById.get(top.changeId) ?? null : null,
    field: top.field,
    tier: top.tier,
    delta: top.delta,
  };
}

function classifyChange(change: ChangeLogEntry | null): {
  caseType: CaseType | null;
  classification: 'INC-A' | 'INC-B' | 'Clean';
  route: string | null;
  classificationLabel: string;
} {
  if (!change) {
    return { caseType: null, classification: 'Clean', route: null, classificationLabel: 'Clean — matches ratified spec' };
  }
  const hasTicket = change.approvalStatus === 'Approved' && change.approvalRef !== null;
  if (hasTicket) {
    return { caseType: 'A', classification: 'INC-A', route: ROUTE_A, classificationLabel: CASE_A_LABEL };
  }
  return { caseType: 'B', classification: 'INC-B', route: ROUTE_B, classificationLabel: CASE_B_LABEL };
}

export interface IncidentSummary {
  code: IncidentCode;
  caseType: CaseType;
  title: string;
  classificationLabel: string;
  route: string;
  description: string;
  policyCount: number;
  exposure: number;
  policyIds: number[];
  linkedChange: ChangeLogEntry | null;
  linkedChangeIds: string[];
  evidenceIds: string[];
}

export interface ChangeImpact {
  change: ChangeLogEntry;
  linkedPolicyCount: number;
  linkedExposure: number;
  cleared: boolean;
  statusLabel: string;
}

export interface ReplayKpis {
  total: number;
  flagged: number;
  clean: number;
  totalExposure: number;
  incACount: number;
  incAExposure: number;
  incBCount: number;
  incBExposure: number;
  falsePositivesOnControls: number;
  decoyLinkedCount: number;
  decoyExposure: number;
}

export interface ReplayResult {
  results: ReplayPolicyResult[];
  incidents: [IncidentSummary, IncidentSummary];
  kpis: ReplayKpis;
  changeImpacts: ChangeImpact[];
  decoyCleared: boolean;
}

const INCIDENT_COPY: Record<IncidentCode, { title: string; description: string }> = {
  'INC-A': {
    title: 'Approved Change, Incorrect Math',
    description:
      'A CAB-approved release deployed a superseded draft Tier-4 factor (1.15) instead of the ratified 1.225. The approval trail is valid, so this is a configuration/math defect — not an authorization breach.',
  },
  'INC-B': {
    title: 'Suspected Unauthorized Change — Escalate to Security',
    description:
      'The adjustment factor was lowered from 1.00 to 0.95 by an unknown operator through cluster-admin access, with no change ticket. Missing authorization evidence is escalated to Security as a suspected unauthorized change; no motive is asserted.',
  },
};

function summarizeIncident(
  code: IncidentCode,
  caseType: CaseType,
  results: ReplayPolicyResult[],
): IncidentSummary {
  const matching = results.filter((r) => r.classification === code);
  const exposures = matching.reduce((sum, r) => sum + Math.abs(r.variance), 0);
  const linkedChangeIds = Array.from(new Set(matching.map((r) => r.linkedChangeId).filter((x): x is string => !!x)));
  // Prefer the change that caused most of the exposure in this incident group.
  const exposureByChange = new Map<string, number>();
  for (const r of matching) {
    if (!r.linkedChangeId) continue;
    exposureByChange.set(r.linkedChangeId, (exposureByChange.get(r.linkedChangeId) ?? 0) + Math.abs(r.variance));
  }
  let dominantChangeId: string | null = null;
  let dominantExposure = -1;
  for (const id of linkedChangeIds) {
    const exp = exposureByChange.get(id) ?? 0;
    if (exp > dominantExposure) {
      dominantExposure = exp;
      dominantChangeId = id;
    }
  }
  const linkedChange = matching.find((r) => r.linkedChangeId === dominantChangeId)?.linkedChange ?? null;
  return {
    code,
    caseType,
    title: INCIDENT_COPY[code].title,
    classificationLabel: caseType === 'A' ? CASE_A_LABEL : CASE_B_LABEL,
    route: caseType === 'A' ? ROUTE_A : ROUTE_B,
    description: INCIDENT_COPY[code].description,
    policyCount: matching.length,
    exposure: exposures,
    policyIds: matching.map((r) => r.policy.id),
    linkedChange,
    linkedChangeIds,
    evidenceIds: linkedChange?.evidenceIds ?? [],
  };
}

/**
 * Deterministic replay: recompute expected premium for every raw policy, derive
 * variance, and attribute any divergence to the causal change live on issueDate.
 */
export function replayPortfolio(
  policies: RawPolicy[],
  ratifiedSpec: RatifiedSpec,
  changeLog: ChangeLogEntry[],
): ReplayResult {
  const changeById = new Map(changeLog.map((c) => [c.id, c]));

  const results: ReplayPolicyResult[] = policies.map((policy) => {
    const live = getLiveConfigAt(changeLog, policy.issueDate);
    const expectedPremium = computePremium(
      policy.basePremium,
      ratifiedSpec.tiers[policy.tier].factor,
      ratifiedSpec.adjFactor,
    );
    const variance = expectedPremium - policy.chargedPremium;
    const flagged = variance !== 0;
    const direction: VarianceDirection = variance > 0 ? 'shortfall' : variance < 0 ? 'overcharge' : 'none';

    const liveVersion = live.latestChange?.version ?? 'unversioned';
    const liveChangeId = live.latestChange?.id ?? null;

    let linkedChange: ChangeLogEntry | null = null;
    let linkedField: 'tier' | 'adj' | null = null;
    if (flagged) {
      const attribution = attributeDivergence(live, changeById);
      linkedChange = attribution?.change ?? null;
      linkedField = attribution?.field ?? null;
    }

    const classification = flagged ? classifyChange(linkedChange) : classifyChange(null);
    let ruleId: string | null = null;
    let ruleTitle: string | null = null;
    if (linkedField === 'tier') {
      ruleId = ratifiedSpec.tierRuleId;
      ruleTitle = ratifiedSpec.tierRuleTitle;
    } else if (linkedField === 'adj') {
      ruleId = ratifiedSpec.adjRuleId;
      ruleTitle = ratifiedSpec.adjRuleTitle;
    }

    return {
      policy,
      expectedPremium,
      variance,
      direction,
      flagged,
      live,
      liveVersion,
      liveChangeId,
      linkedChange,
      linkedChangeId: linkedChange?.id ?? null,
      linkedField,
      ruleId,
      ruleTitle,
      caseType: classification.caseType,
      classification: classification.classification,
      route: classification.route,
      classificationLabel: classification.classificationLabel,
    };
  });

  const flagResults = results.filter((r) => r.flagged);
  const cleanResults = results.filter((r) => !r.flagged);
  const incAResults = results.filter((r) => r.classification === 'INC-A');
  const incBResults = results.filter((r) => r.classification === 'INC-B');

  const sumAbs = (list: ReplayPolicyResult[]) => list.reduce((s, r) => s + Math.abs(r.variance), 0);

  const incidents: [IncidentSummary, IncidentSummary] = [
    summarizeIncident('INC-A', 'A', results),
    summarizeIncident('INC-B', 'B', results),
  ];

  const changeImpacts: ChangeImpact[] = chronological(changeLog).map((change) => {
    const linked = flagResults.filter((r) => r.linkedChangeId === change.id);
    const linkedExposure = linked.reduce((s, r) => s + Math.abs(r.variance), 0);
    const cleared = linked.length === 0 && linkedExposure === 0;
    let statusLabel: string;
    if (linked.length > 0) {
      const hasTicket = change.approvalStatus === 'Approved' && change.approvalRef !== null;
      statusLabel = hasTicket ? 'Case A — approved mistake' : 'Case B — missing ticket';
    } else if (change.id === 'CHG-2404') {
      statusLabel = 'Decoy — cleared at 0';
    } else if (change.changeType === 'hotfix' || change.changeType === 'rollback') {
      statusLabel = 'Restorative — no live variance';
    } else if (change.changeType === 'baseline') {
      statusLabel = 'Baseline — no divergence';
    } else {
      statusLabel = 'No premium impact';
    }
    return { change, linkedPolicyCount: linked.length, linkedExposure, cleared, statusLabel };
  });

  const decoyImpact = changeImpacts.find((c) => c.change.id === 'CHG-2404');
  const controls = results.filter((r) => r.policy.id >= 1043 && r.policy.id <= 1052);
  const kpis: ReplayKpis = {
    total: results.length,
    flagged: flagResults.length,
    clean: cleanResults.length,
    totalExposure: sumAbs(flagResults),
    incACount: incAResults.length,
    incAExposure: sumAbs(incAResults),
    incBCount: incBResults.length,
    incBExposure: sumAbs(incBResults),
    falsePositivesOnControls: controls.filter((r) => r.flagged).length,
    decoyLinkedCount: decoyImpact?.linkedPolicyCount ?? 0,
    decoyExposure: decoyImpact?.linkedExposure ?? 0,
  };

  return {
    results,
    incidents,
    kpis,
    changeImpacts,
    decoyCleared: (decoyImpact?.linkedPolicyCount ?? 0) === 0 && (decoyImpact?.linkedExposure ?? 0) === 0,
  };
}

/* -------------------------------------------------------------------------- */
/*  Reconciliation self-check                                                 */
/* -------------------------------------------------------------------------- */

export interface ReconciliationCheck {
  label: string;
  expected: string;
  actual: string;
  passed: boolean;
}

export function reconcileReplay(result: ReplayResult): { passed: boolean; checks: ReconciliationCheck[] } {
  const t = EXPECTED_RECONCILIATION;
  const p1042 = result.results.find((r) => r.policy.id === 1042);
  const fmt = (n: number) => n.toLocaleString('en-US');
  const checks: ReconciliationCheck[] = [
    { label: 'Policies replayed', expected: fmt(t.policies), actual: fmt(result.kpis.total), passed: result.kpis.total === t.policies },
    { label: 'Flagged policies', expected: fmt(t.flagged), actual: fmt(result.kpis.flagged), passed: result.kpis.flagged === t.flagged },
    { label: 'Clean policies (incl. 10 controls)', expected: fmt(t.clean), actual: fmt(result.kpis.clean), passed: result.kpis.clean === t.clean },
    { label: 'INC-A policies', expected: fmt(t.incACount), actual: fmt(result.kpis.incACount), passed: result.kpis.incACount === t.incACount },
    { label: 'INC-A exposure (USD)', expected: fmt(t.incAExposure), actual: fmt(result.kpis.incAExposure), passed: result.kpis.incAExposure === t.incAExposure },
    { label: 'INC-B policies', expected: fmt(t.incBCount), actual: fmt(result.kpis.incBCount), passed: result.kpis.incBCount === t.incBCount },
    { label: 'INC-B exposure (USD)', expected: fmt(t.incBExposure), actual: fmt(result.kpis.incBExposure), passed: result.kpis.incBExposure === t.incBExposure },
    { label: 'Total exposure (USD)', expected: fmt(t.totalExposure), actual: fmt(result.kpis.totalExposure), passed: result.kpis.totalExposure === t.totalExposure },
    {
      label: 'Policy 1042 (base / charged / expected / shortfall)',
      expected: `${fmt(t.policy1042.base)} / ${fmt(t.policy1042.charged)} / ${fmt(t.policy1042.expected)} / ${fmt(t.policy1042.shortfall)}`,
      actual: p1042
        ? `${fmt(p1042.policy.basePremium)} / ${fmt(p1042.policy.chargedPremium)} / ${fmt(p1042.expectedPremium)} / ${fmt(Math.abs(p1042.variance))}`
        : 'missing',
      passed:
        !!p1042 &&
        p1042.policy.basePremium === t.policy1042.base &&
        p1042.policy.chargedPremium === t.policy1042.charged &&
        p1042.expectedPremium === t.policy1042.expected &&
        Math.abs(p1042.variance) === t.policy1042.shortfall,
    },
    {
      label: 'Decoy CHG-2404 linked policies / exposure',
      expected: '0 / 0',
      actual: `${fmt(result.kpis.decoyLinkedCount)} / ${fmt(result.kpis.decoyExposure)}`,
      passed: result.decoyCleared,
    },
    {
      label: 'False positives on 10 non-Tier-4 controls',
      expected: '0',
      actual: fmt(result.kpis.falsePositivesOnControls),
      passed: result.kpis.falsePositivesOnControls === 0,
    },
  ];
  return { passed: checks.every((c) => c.passed), checks };
}

/* -------------------------------------------------------------------------- */
/*  Pre-deploy gate & impact simulator                                        */
/* -------------------------------------------------------------------------- */

export interface RegressionLine {
  label: string;
  version: string;
  factor: number;
  charged: number;
  expected: number;
  passed: boolean;
  expression: string;
}

export interface RegressionPreview {
  policyId: number;
  tier: Tier;
  basePremium: number;
  expected: number;
  /** Policy 1042 replayed on v2.4 (T4 = 1.15): fails. */
  onV24: RegressionLine;
  /** Policy 1042 replayed on v2.4.3 (T4 = 1.225): passes. */
  onV243: RegressionLine;
  /** Policy 1042 replayed at the candidate factor: live gate check. */
  onCandidate: RegressionLine;
}

export interface GateCheck {
  id: string;
  label: string;
  detail: string;
  status: 'pass' | 'fail' | 'na';
}

export interface GateSimulation {
  verdict: Verdict;
  input: { portfolioSize: number; candidateTier4Factor: number; ticketPresent: boolean };
  ratifiedTier4Factor: number;
  candidateTier4Factor: number;
  factorDelta: number;
  factorDeltaPct: number;
  caseType: CaseType | null;
  classificationLabel: string;
  route: string;
  routeTone: 'amber' | 'red' | 'emerald';
  /** Counterfactual replay of the 100-policy book at the candidate Tier-4 factor. */
  baseScale: {
    portfolioSize: number;
    cohortPolicies: number;
    affectedPolicies: number;
    exposure: number;
    shortfall: number;
    overcharge: number;
    direction: VarianceDirection;
  };
  projected: {
    portfolioSize: number;
    affectedPolicies: number;
    exposure: number;
    shortfall: number;
    overcharge: number;
    direction: VarianceDirection;
  };
  checks: GateCheck[];
  regression: RegressionPreview;
  verdictHeadline: string;
  verdictDetail: string;
}

export const GATE_PRESETS = [
  {
    id: 'inc-a',
    label: 'Load INC-A (Approved Mistake: 1.15)',
    candidateTier4Factor: 1.15,
    ticketPresent: true,
    hint: 'Ticket present · Case A',
  },
  {
    id: 'inc-b',
    label: 'Simulate Unapproved Tier-4 (0.95, No Ticket)',
    candidateTier4Factor: 0.95,
    ticketPresent: false,
    hint: 'Missing ticket · Case B',
  },
  {
    id: 'fix',
    label: 'Load Verified Fix (1.225)',
    candidateTier4Factor: 1.225,
    ticketPresent: true,
    hint: 'Ratified spec · ALLOWED',
  },
] as const;

const POLICY_1042_ID = 1042;

export function simulateGate(
  input: { portfolioSize: number; candidateTier4Factor: number; ticketPresent: boolean },
  policies: RawPolicy[] = generateSyntheticPolicies(),
  ratified: RatifiedSpec = RATIFIED_SPEC,
  changeLog: ChangeLogEntry[] = PRODUCTION_CHANGE_LOG,
): GateSimulation {
  const portfolioSize = Math.max(1, Math.round(input.portfolioSize));
  const candidate = normalizeFactor(input.candidateTier4Factor);
  const ratifiedT4 = ratified.tiers.T4.factor;
  const ticketPresent = input.ticketPresent;

  const factorDelta = candidate - ratifiedT4;
  const factorDeltaPct = (factorDelta / ratifiedT4) * 100;
  const matchesRatified = factorsEqual(candidate, ratifiedT4);
  const verdict: Verdict = matchesRatified ? 'ALLOWED' : 'BLOCKED';

  // Counterfactual replay cohort (derived, never hardcoded): Tier-4 policies in the
  // 100-policy book whose live config on issueDate actually carried a divergent
  // Tier-4 factor. Re-price those policies at the candidate factor and scale linearly.
  const cohort = policies.filter((p) => {
    if (p.tier !== 'T4') return false;
    const live = getLiveConfigAt(changeLog, p.issueDate);
    return !factorsEqual(live.config.tierFactors.T4, ratified.tiers.T4.factor);
  });
  let affected100 = 0;
  let shortfall100 = 0;
  let overcharge100 = 0;
  for (const p of cohort) {
    const expected = computePremium(p.basePremium, ratified.tiers[p.tier].factor, ratified.adjFactor);
    const candidateCharged = computePremium(p.basePremium, candidate, ratified.adjFactor);
    const variance = expected - candidateCharged;
    if (variance !== 0) affected100 += 1;
    if (variance > 0) shortfall100 += variance;
    if (variance < 0) overcharge100 += -variance;
  }
  const exposure100 = shortfall100 + overcharge100;
  const direction: VarianceDirection = shortfall100 > 0 ? 'shortfall' : overcharge100 > 0 ? 'overcharge' : 'none';

  const scaleTo = (value: number) => Math.round((value * portfolioSize) / 100);
  const projected = {
    portfolioSize,
    affectedPolicies: scaleTo(affected100),
    exposure: scaleTo(exposure100),
    shortfall: scaleTo(shortfall100),
    overcharge: scaleTo(overcharge100),
    direction,
  };

  // Classification: only a non-ratified candidate can be blocked.
  let caseType: CaseType | null = null;
  let route = ROUTE_ALLOWED;
  let routeTone: GateSimulation['routeTone'] = 'emerald';
  let classificationLabel = 'Cleared — candidate matches the ratified spec';
  if (!matchesRatified) {
    caseType = ticketPresent ? 'A' : 'B';
    route = ticketPresent ? ROUTE_A : ROUTE_B;
    routeTone = ticketPresent ? 'amber' : 'red';
    classificationLabel = ticketPresent ? CASE_A_LABEL : CASE_B_LABEL;
  }

  // Regression preview: Policy 1042, always shown against v2.4 and v2.4.3 plus the candidate.
  const refPolicy = policies.find((p) => p.id === POLICY_1042_ID) ?? policies.find((p) => p.tier === 'T4')!;
  const refExpected = computePremium(refPolicy.basePremium, ratified.tiers[refPolicy.tier].factor, ratified.adjFactor);
  const faultyT4 = 1.15;
  const fixedT4 = ratifiedT4;
  const onV24Charged = computePremium(refPolicy.basePremium, faultyT4, 1.0);
  const onV243Charged = computePremium(refPolicy.basePremium, fixedT4, 1.0);
  const onCandidateCharged = computePremium(refPolicy.basePremium, candidate, 1.0);

  const regression: RegressionPreview = {
    policyId: refPolicy.id,
    tier: refPolicy.tier,
    basePremium: refPolicy.basePremium,
    expected: refExpected,
    onV24: {
      label: 'v2.4 (defect config)',
      version: 'v2.4',
      factor: faultyT4,
      charged: onV24Charged,
      expected: refExpected,
      passed: onV24Charged === refExpected,
      expression: `${onV24Charged.toLocaleString('en-US')} != ${refExpected.toLocaleString('en-US')}`,
    },
    onV243: {
      label: 'v2.4.3 (hotfix)',
      version: 'v2.4.3',
      factor: fixedT4,
      charged: onV243Charged,
      expected: refExpected,
      passed: onV243Charged === refExpected,
      expression: `${onV243Charged.toLocaleString('en-US')} == ${refExpected.toLocaleString('en-US')}`,
    },
    onCandidate: {
      label: `Candidate (T4 ${candidate.toFixed(3)})`,
      version: 'candidate',
      factor: candidate,
      charged: onCandidateCharged,
      expected: refExpected,
      passed: onCandidateCharged === refExpected,
      expression:
        onCandidateCharged === refExpected
          ? `${onCandidateCharged.toLocaleString('en-US')} == ${refExpected.toLocaleString('en-US')}`
          : `${onCandidateCharged.toLocaleString('en-US')} != ${refExpected.toLocaleString('en-US')}`,
    },
  };

  const signedPct = `${factorDelta > 0 ? '+' : ''}${factorDeltaPct.toFixed(2)}%`;
  const deltaText = matchesRatified
    ? '0.000 vs ratified'
    : `${factorDelta > 0 ? '+' : ''}${factorDelta.toFixed(3)} (${signedPct})`;

  const checks: GateCheck[] = [
    {
      id: 'factor',
      label: 'Ratified factor check',
      detail: matchesRatified
        ? `Tier-4 ${candidate.toFixed(3)} matches ${ratified.tierRuleId} (${ratifiedT4.toFixed(3)})`
        : `Tier-4 ${candidate.toFixed(3)} deviates from ratified ${ratifiedT4.toFixed(3)}: ${deltaText}`,
      status: matchesRatified ? 'pass' : 'fail',
    },
    {
      id: 'approval',
      label: 'Approval evidence check',
      detail: matchesRatified
        ? 'Not required — no deviation from the ratified spec'
        : ticketPresent
          ? 'Ticket CAB-APPR-2403 present and approved by CAB'
          : 'No change ticket or CAB approval found (missing authorization evidence)',
      status: matchesRatified ? 'na' : ticketPresent ? 'pass' : 'fail',
    },
    {
      id: 'regression',
      label: 'Regression test — Policy 1042',
      detail: regression.onCandidate.passed
        ? `Replay yields ${regression.onCandidate.expression}`
        : `Replay yields ${regression.onCandidate.expression} against expected ${refExpected.toLocaleString('en-US')}`,
      status: regression.onCandidate.passed ? 'pass' : 'fail',
    },
  ];

  const verdictHeadline = verdict === 'ALLOWED' ? 'ALLOWED' : 'BLOCKED';
  let verdictDetail: string;
  if (verdict === 'ALLOWED') {
    verdictDetail =
      'Candidate matches the ratified Tier-4 factor. Zero exposure across the book — no routing required.';
  } else if (ticketPresent) {
    verdictDetail = `Tier-4 factor ${candidate.toFixed(3)} deviates from the ratified ${ratifiedT4.toFixed(3)}: ${deltaText}. Valid approval ticket, wrong math — ${ROUTE_A}.`;
  } else {
    verdictDetail = `Tier-4 factor ${candidate.toFixed(3)} deviates from the ratified ${ratifiedT4.toFixed(3)}: ${deltaText} with no approval ticket. Suspected unauthorized change — ${ROUTE_B}.`;
  }

  return {
    verdict,
    input: { portfolioSize, candidateTier4Factor: candidate, ticketPresent },
    ratifiedTier4Factor: ratifiedT4,
    candidateTier4Factor: candidate,
    factorDelta,
    factorDeltaPct,
    caseType,
    classificationLabel,
    route,
    routeTone,
    baseScale: {
      portfolioSize: 100,
      cohortPolicies: cohort.length,
      affectedPolicies: affected100,
      exposure: exposure100,
      shortfall: shortfall100,
      overcharge: overcharge100,
      direction,
    },
    projected,
    checks,
    regression,
    verdictHeadline,
    verdictDetail,
  };
}
