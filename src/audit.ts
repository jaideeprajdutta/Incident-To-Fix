import type { Currency, IncidentCode, ReplayResult } from './engine';
import { PRODUCTION_CHANGE_LOG, RATIFIED_SPEC } from './engine';
import type { ChainVerification, EvidenceRecord, SealedEvidenceRecord } from './evidence';
import { HASH_ALGORITHM, HASH_INPUT_DESCRIPTION, canonicalJson } from './evidence';

export type DecisionAction = 'Approved' | 'Rejected' | 'Evidence Requested';

export interface DecisionRecord {
  id: string;
  timestamp: string; // ISO-8601 UTC
  incident: IncidentCode;
  action: DecisionAction;
  note: string;
}

export type DecisionsState = Record<IncidentCode, DecisionAction | null>;

export const INITIAL_DECISIONS: DecisionsState = { 'INC-A': null, 'INC-B': null };

export function decisionNote(incident: IncidentCode, action: DecisionAction): string {
  if (incident === 'INC-A') {
    if (action === 'Approved') {
      return 'Route to Actuary & Engineering: approve actuarial correction and regression test; no production write.';
    }
    if (action === 'Rejected') {
      return 'Classification returned for re-review; exposure remains open.';
    }
    return 'Requested additional evidence: approval pack delta and regression coverage.';
  }
  if (action === 'Approved') {
    return 'Escalate to Security — Missing Auth: approve containment review for a suspected unauthorized change; no motive is asserted.';
  }
  if (action === 'Rejected') {
    return 'Escalation declined; missing-ticket finding returned for re-review.';
  }
  return 'Requested additional evidence: actor identity, bastion session logs and ticket query proof.';
}

export interface AuditPackInput {
  replay: ReplayResult;
  decisions: DecisionsState;
  decisionLog: DecisionRecord[];
  liveEvidence: EvidenceRecord[];
  sealedEvidence: SealedEvidenceRecord[];
  verification: ChainVerification;
  displayCurrency: Currency;
  generatedAt?: string;
}

/** Builds the downloadable JSON audit pack from the live in-memory state. */
export function buildAuditPack(input: AuditPackInput): Record<string, unknown> {
  const { replay, decisions, decisionLog, liveEvidence, sealedEvidence, verification, displayCurrency } = input;
  const generatedAt = input.generatedAt ?? new Date().toISOString();
  const verifyById = new Map(verification.records.map((r) => [r.id, r]));

  return {
    pack: 'Incident-to-Fix Audit Pack',
    packVersion: '1.0',
    generatedAt,
    application: 'Incident-to-Fix — Insurance AI Trust & Replay Demo',
    synthetic: true,
    readOnly: true,
    zeroProductionWrites: true,
    generatedClientSide: true,
    displayCurrency,
    currencyNote: 'All numeric values are stored in USD and are never converted. INR display reuses the same numeric values.',
    methodology: {
      expectedPremium: 'Math.round(basePremium × approvedTierFactor × approvedAdjFactor)',
      variance: 'expectedPremium − chargedPremium (positive = undercharge shortfall)',
      attribution:
        'Non-zero variance is attributed to the change that most recently wrote the divergent premium factor still live on issueDate; operational-only changes cannot be attributed.',
      classification: {
        'INC-A': 'Case A — valid approval ticket, wrong math (Route to Actuary & Engineering)',
        'INC-B': 'Case B — missing approval ticket: Suspected Unauthorized Change — Escalate to Security',
      },
      evidenceHash: HASH_INPUT_DESCRIPTION,
      evidenceAlgorithm: HASH_ALGORITHM,
    },
    ratifiedSpec: RATIFIED_SPEC,
    changeLog: PRODUCTION_CHANGE_LOG,
    replay: {
      kpis: replay.kpis,
      incidents: replay.incidents.map((incident) => ({
        code: incident.code,
        caseType: incident.caseType,
        title: incident.title,
        classification: incident.classificationLabel,
        route: incident.route,
        policyCount: incident.policyCount,
        exposureUsd: incident.exposure,
        policyIds: incident.policyIds,
        linkedChangeIds: incident.linkedChangeIds,
        linkedChange: incident.linkedChange,
      })),
      changeImpacts: replay.changeImpacts.map((impact) => ({
        changeId: impact.change.id,
        version: impact.change.version,
        linkedPolicyCount: impact.linkedPolicyCount,
        linkedExposureUsd: impact.linkedExposure,
        cleared: impact.cleared,
        status: impact.statusLabel,
      })),
      decoyCleared: replay.decoyCleared,
      policyResults: replay.results.map((r) => ({
        policyId: r.policy.id,
        issueDate: r.policy.issueDate,
        tier: r.policy.tier,
        basePremium: r.policy.basePremium,
        chargedPremium: r.policy.chargedPremium,
        expectedPremium: r.expectedPremium,
        variance: r.variance,
        direction: r.direction,
        flagged: r.flagged,
        liveVersion: r.liveVersion,
        liveChangeId: r.liveChangeId,
        linkedChangeId: r.linkedChangeId,
        ruleId: r.ruleId,
        classification: r.classification,
        caseType: r.caseType,
        route: r.route,
      })),
    },
    humanReview: {
      decisions: {
        'INC-A': decisions['INC-A'],
        'INC-B': decisions['INC-B'],
      },
      decisionLog: decisionLog.map((entry) => ({ ...entry })),
    },
    evidenceLedger: {
      algorithm: HASH_ALGORITHM,
      hashInput: HASH_INPUT_DESCRIPTION,
      genesisHash: verification.genesisHash,
      intact: verification.intact,
      firstBrokenId: verification.firstBrokenId,
      verifiedCount: verification.verifiedCount,
      total: verification.total,
      sealedHeadHash: verification.sealedHeadHash,
      recomputedHeadHash: verification.recomputedHeadHash,
      records: liveEvidence.map((record, index) => {
        const sealed = sealedEvidence[index];
        const verify = verifyById.get(record.id);
        return {
          id: record.id,
          type: record.type,
          source: record.source,
          sourceDetail: record.sourceDetail,
          title: record.title,
          detail: record.detail,
          actor: record.actor,
          timestamp: record.timestamp,
          ref: record.ref,
          incident: record.incident,
          changeId: record.changeId,
          canonicalJson: canonicalJson(record),
          sealedPrevHash: sealed?.prevHash ?? null,
          sealedRecordedHash: sealed?.recordedHash ?? null,
          recomputedHash: verify?.recomputedHash ?? null,
          linkIntact: verify?.linkIntact ?? false,
          digestMatches: verify?.digestMatches ?? false,
          valid: verify?.valid ?? false,
        };
      }),
    },
  };
}

export function downloadAuditPack(pack: Record<string, unknown>): void {
  const json = JSON.stringify(pack, null, 2);
  const blob = new Blob([json], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const stamp = new Date().toISOString().replace(/[:.]/g, '-');
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = `incident-to-fix-audit-pack-${stamp}.json`;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
