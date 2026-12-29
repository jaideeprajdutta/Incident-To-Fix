/**
 * Evidence ledger + real SHA-256 hash chain (Web Crypto API, browser-native).
 *
 * Chain rule: digest_i = SHA-256( prevHash_i + "\n" + canonicalJson(record_i) )
 * where prevHash_0 is the 64-zero genesis digest and prevHash_i = digest_{i-1}.
 * Records are sealed once on load; verification always recomputes from live
 * in-memory content, so any alteration immediately breaks the chain.
 */

export interface EvidenceRecord {
  id: string;
  type: string;
  source: string;
  sourceDetail: string;
  title: string;
  detail: string;
  actor: string;
  timestamp: string; // ISO-8601 UTC
  ref: string;
  incident: 'INC-A' | 'INC-B';
  changeId: string;
}

export const GENESIS_HASH = '0'.repeat(64);
export const HASH_ALGORITHM = 'SHA-256';
export const HASH_INPUT_DESCRIPTION = 'SHA-256(previousHash + "\\n" + canonicalJSON(record))';

/** Exact disclaimer shown in the Tab 2 Case B card and the Tab 3 footer. */
export const SECURITY_DISCLAIMER =
  'Hashes detect alteration after collection; they do not prove the original record was true. Missing approval evidence never proves malicious intent.';

export const TAMPER_TARGET = {
  recordId: 'EV-002',
  field: 'tier4Factor',
  from: '1.15',
  to: '1.16',
} as const;

export const EVIDENCE_RECORDS: EvidenceRecord[] = [
  {
    id: 'EV-001',
    type: 'Approved Requirement',
    source: 'Jira',
    sourceDetail: 'Atlassian Jira / Confluence',
    title: 'Ratified factor memo UW-SPEC-2024-09',
    detail:
      'Ratified rating memo RR-TERR-01 pins the Tier-4 territory factor at 1.225 and RR-ADJ-02 pins the policy adjustment factor at 1.00. Approved by the Underwriting Committee under APP-UW-901.',
    actor: 'actuarial-lead',
    timestamp: '2024-09-01T10:00:00Z',
    ref: 'APP-UW-901',
    incident: 'INC-A',
    changeId: 'CHG-2403',
  },
  {
    id: 'EV-002',
    type: 'Deployed Configuration Delta',
    source: 'Git',
    sourceDetail: 'GitHub Enterprise · rating-rules.json',
    title: 'v2.4 release commit 9f3c2a1 — Tier-4 factor overwrite',
    detail:
      'rating-rules.json (v2.4-prod) deployed tier4Factor 1.15 — the superseded draft value — instead of the ratified 1.225. Packaged by svc-rating-release from release/2.4.',
    actor: 'svc-rating-release',
    timestamp: '2024-09-03T08:30:00Z',
    ref: 'commit 9f3c2a1',
    incident: 'INC-A',
    changeId: 'CHG-2403',
  },
  {
    id: 'EV-003',
    type: 'Change Ticket Record',
    source: 'ServiceNow',
    sourceDetail: 'ServiceNow ITSM · CAB approval',
    title: 'CHG-2403 · Release v2.4-prod approved by CAB',
    detail:
      'Change CHG-2403 (v2.4-prod) approved by CAB under CAB-APPR-2403. Reviewers approved the release summary but did not verify the numeric Tier-4 delta against the ratified memo.',
    actor: 'rel-mgr-vikram',
    timestamp: '2024-09-02T17:00:00Z',
    ref: 'CAB-APPR-2403',
    incident: 'INC-A',
    changeId: 'CHG-2403',
  },
  {
    id: 'EV-004',
    type: 'Policy Transaction Log',
    source: 'PAS',
    sourceDetail: 'Core Policy Admin · batch PAS-BATCH-0903',
    title: '37 Tier-4 policies issued under v2.4 rating',
    detail:
      'PAS batch PAS-BATCH-0903 issued 37 Tier-4 policies (Sep 3–13) charged at factor 1.15: $44,400 undercharge vs the ratified 1.225. Includes Policy 1042 (charged $18,400 vs expected $19,600).',
    actor: 'pas-engine-worker',
    timestamp: '2024-09-03T14:00:00Z',
    ref: 'TXN-PAS-8812',
    incident: 'INC-A',
    changeId: 'CHG-2403',
  },
  {
    id: 'EV-005',
    type: 'Regression Test Report',
    source: 'Jenkins',
    sourceDetail: 'Jenkins CI · Build #412 (v2.4)',
    title: 'Build #412 green — no Tier-4 boundary test',
    detail:
      'Automated rating suite passed on v2.4 (Build #412) because no test pinned the Tier-4 factor to 1.225. Missing boundary test: Policy 1042 at T4 1.15 (18,400) versus 1.225 (19,600).',
    actor: 'jenkins-agent-01',
    timestamp: '2024-09-03T08:15:00Z',
    ref: 'BUILD-412',
    incident: 'INC-A',
    changeId: 'CHG-2403',
  },
  {
    id: 'EV-006',
    type: 'Kubernetes ConfigMap',
    source: 'Kubernetes',
    sourceDetail: 'Kubernetes · adj-engine.yaml',
    title: 'Direct ConfigMap override — adj_factor 1.00 → 0.95',
    detail:
      'ConfigMap adj-engine.yaml was patched directly in production: adj_factor changed from 1.00 to 0.95. No pipeline run; change record UNLINKED.',
    actor: 'unknown-operator via cluster-admin',
    timestamp: '2024-09-18T03:14:00Z',
    ref: 'UNLINKED',
    incident: 'INC-B',
    changeId: 'CHG-UNAUTH',
  },
  {
    id: 'EV-007',
    type: 'Change Ticket Query',
    source: 'ServiceNow',
    sourceDetail: 'ServiceNow ITSM · change record query',
    title: 'No ticket found for 2024-09-18 override (QRY-INC-B)',
    detail:
      'Query QRY-INC-B returned NOT FOUND: no change ticket, CAB approval or emergency-change record exists for the 2024-09-18 03:14 UTC adjustment-factor override.',
    actor: 'sec-audit-tool',
    timestamp: '2024-09-18T09:00:00Z',
    ref: 'NOT FOUND · QRY-INC-B',
    incident: 'INC-B',
    changeId: 'CHG-UNAUTH',
  },
  {
    id: 'EV-008',
    type: 'Cluster Audit Log',
    source: 'CloudTrail',
    sourceDetail: 'AWS CloudTrail / Kubernetes audit',
    title: 'cluster-admin patch from bastion host (KUBE-EV-9921)',
    detail:
      'Audit event KUBE-EV-9921: ConfigMap/adj-rules patched from bastion host 10.42.7.18 using iam-role-cluster-admin. Operator identity unknown-operator; credentials are under forensic review.',
    actor: 'iam-role-cluster-admin',
    timestamp: '2024-09-18T03:12:00Z',
    ref: 'KUBE-EV-9921',
    incident: 'INC-B',
    changeId: 'CHG-UNAUTH',
  },
  {
    id: 'EV-009',
    type: 'Policy Transaction Log',
    source: 'PAS',
    sourceDetail: 'Core Policy Admin · batch PAS-BATCH-0918',
    title: '8 policies issued under 0.95 adjustment factor',
    detail:
      'PAS batch PAS-BATCH-0918 issued 8 T1 policies (1078–1085, Sep 18–21) charged at the 0.95 modifier: $500 shortfall each, $4,000 total vs the ratified 1.00.',
    actor: 'pas-engine-worker',
    timestamp: '2024-09-18T11:00:00Z',
    ref: 'TXN-PAS-9104',
    incident: 'INC-B',
    changeId: 'CHG-UNAUTH',
  },
  {
    id: 'EV-010',
    type: 'Security Incident Assessment',
    source: 'SIEM',
    sourceDetail: 'SIEM · Splunk Enterprise',
    title: 'SEC-2024-88 — suspected unauthorized modification',
    detail:
      'Alert SEC-2024-88 is classified as a suspected unauthorized change with missing authorization evidence. Escalated to Security; no motive is asserted. Recommend credential review and containment.',
    actor: 'sec-analyst-ananya',
    timestamp: '2024-09-18T15:30:00Z',
    ref: 'SEC-FLAG-01',
    incident: 'INC-B',
    changeId: 'CHG-UNAUTH',
  },
];

/** Deterministic canonical JSON: object keys sorted recursively. */
export function canonicalJson(value: unknown): string {
  if (value === null || typeof value !== 'object') return JSON.stringify(value);
  if (Array.isArray(value)) return `[${value.map(canonicalJson).join(',')}]`;
  const obj = value as Record<string, unknown>;
  const keys = Object.keys(obj).sort();
  return `{${keys.map((k) => `${JSON.stringify(k)}:${canonicalJson(obj[k])}`).join(',')}}`;
}

/** Real SHA-256 using the browser's Web Crypto API. */
export async function sha256Hex(input: string): Promise<string> {
  const subtle = globalThis.crypto?.subtle;
  if (!subtle) {
    throw new Error('Web Crypto API (crypto.subtle) is unavailable. Open this app on localhost or HTTPS.');
  }
  const bytes = new TextEncoder().encode(input);
  const digest = await subtle.digest(HASH_ALGORITHM, bytes);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export function recordHashInput(previousHash: string, record: EvidenceRecord): string {
  return `${previousHash}\n${canonicalJson(record)}`;
}

export interface SealedEvidenceRecord extends EvidenceRecord {
  prevHash: string;
  recordedHash: string;
}

/** Seals the pristine ledger into a hash chain. Runs once per session. */
export async function sealEvidenceChain(records: EvidenceRecord[]): Promise<SealedEvidenceRecord[]> {
  let prev = GENESIS_HASH;
  const sealed: SealedEvidenceRecord[] = [];
  for (const record of records) {
    const digest = await sha256Hex(recordHashInput(prev, record));
    sealed.push({ ...record, prevHash: prev, recordedHash: digest });
    prev = digest;
  }
  return sealed;
}

export interface RecordVerification {
  id: string;
  prevHash: string;
  recordedHash: string;
  recomputedHash: string;
  /** Sealed prevHash equals the running live chain value entering this record. */
  linkIntact: boolean;
  /** Recomputed digest equals the sealed digest recorded at collection time. */
  digestMatches: boolean;
  valid: boolean;
}

export interface ChainVerification {
  intact: boolean;
  firstBrokenId: string | null;
  verifiedCount: number;
  total: number;
  genesisHash: string;
  sealedHeadHash: string | null;
  recomputedHeadHash: string;
  records: RecordVerification[];
}

/**
 * Recomputes the chain from live in-memory records and compares every digest
 * and every prev-link to the sealed originals.
 */
export async function verifyEvidenceChain(
  liveRecords: EvidenceRecord[],
  sealedRecords: SealedEvidenceRecord[],
): Promise<ChainVerification> {
  let runningPrev = GENESIS_HASH;
  const records: RecordVerification[] = [];
  let firstBrokenId: string | null = null;
  let verifiedCount = 0;

  for (let i = 0; i < sealedRecords.length; i++) {
    const sealed = sealedRecords[i];
    const live = liveRecords[i];
    if (!live || live.id !== sealed.id) {
      if (firstBrokenId === null) firstBrokenId = sealed.id;
      records.push({
        id: sealed.id,
        prevHash: sealed.prevHash,
        recordedHash: sealed.recordedHash,
        recomputedHash: '',
        linkIntact: false,
        digestMatches: false,
        valid: false,
      });
      continue;
    }
    const recomputedHash = await sha256Hex(recordHashInput(runningPrev, live));
    const linkIntact = sealed.prevHash === runningPrev;
    const digestMatches = recomputedHash === sealed.recordedHash;
    const valid = linkIntact && digestMatches;
    if (valid) verifiedCount += 1;
    else if (firstBrokenId === null) firstBrokenId = sealed.id;
    records.push({
      id: sealed.id,
      prevHash: sealed.prevHash,
      recordedHash: sealed.recordedHash,
      recomputedHash,
      linkIntact,
      digestMatches,
      valid,
    });
    runningPrev = recomputedHash;
  }

  const intact =
    firstBrokenId === null &&
    verifiedCount === sealedRecords.length &&
    liveRecords.length === sealedRecords.length &&
    sealedRecords.length > 0;

  return {
    intact,
    firstBrokenId,
    verifiedCount,
    total: sealedRecords.length,
    genesisHash: GENESIS_HASH,
    sealedHeadHash: sealedRecords.length > 0 ? sealedRecords[sealedRecords.length - 1].recordedHash : null,
    recomputedHeadHash: runningPrev,
    records,
  };
}

/** In-memory 1-byte alteration of EV-002: tier4Factor 1.15 → 1.16. Nothing is persisted. */
export function applyOneByteTamper(records: EvidenceRecord[]): EvidenceRecord[] {
  return records.map((record) => {
    if (record.id !== TAMPER_TARGET.recordId) return record;
    return { ...record, detail: record.detail.replace(TAMPER_TARGET.from, TAMPER_TARGET.to) };
  });
}
