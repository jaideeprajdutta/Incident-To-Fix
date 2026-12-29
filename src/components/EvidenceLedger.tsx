import { useEffect, useMemo, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import {
  CheckCircle2,
  Download,
  Link2,
  Loader2,
  PencilLine,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  TriangleAlert,
} from 'lucide-react';
import { buildAuditPack, downloadAuditPack } from '../audit';
import type { DecisionRecord, DecisionsState } from '../audit';
import {
  EVIDENCE_RECORDS,
  GENESIS_HASH,
  SECURITY_DISCLAIMER,
  TAMPER_TARGET,
  applyOneByteTamper,
  sealEvidenceChain,
  verifyEvidenceChain,
} from '../evidence';
import type {
  ChainVerification,
  EvidenceRecord,
  RecordVerification,
  SealedEvidenceRecord,
} from '../evidence';
import type { Currency, IncidentCode, ReplayResult } from '../engine';
import { formatCompactHash, formatIsoDateTime, formatNumber } from '../format';
import { Badge, Card, SectionHeading, cx } from './ui';

interface EvidenceLedgerProps {
  replay: ReplayResult;
  currency: Currency;
  decisions: DecisionsState;
  decisionLog: DecisionRecord[];
  focusIncident: IncidentCode | null;
  onClearFocus: () => void;
}

type LedgerStatus = 'sealing' | 'ready' | 'working' | 'error';

export default function EvidenceLedger({
  replay,
  currency,
  decisions,
  decisionLog,
  focusIncident,
  onClearFocus,
}: EvidenceLedgerProps) {
  const [sealed, setSealed] = useState<SealedEvidenceRecord[] | null>(null);
  const [live, setLive] = useState<EvidenceRecord[]>(EVIDENCE_RECORDS);
  const [verification, setVerification] = useState<ChainVerification | null>(null);
  const [status, setStatus] = useState<LedgerStatus>('sealing');
  const [tampered, setTampered] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [downloadedAt, setDownloadedAt] = useState<string | null>(null);
  const downloadTimer = useRef<number | null>(null);

  // Seal the pristine ledger once, using real SHA-256 via Web Crypto.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const sealedChain = await sealEvidenceChain(EVIDENCE_RECORDS);
        const initialVerification = await verifyEvidenceChain(EVIDENCE_RECORDS, sealedChain);
        if (cancelled) return;
        setSealed(sealedChain);
        setLive(EVIDENCE_RECORDS);
        setVerification(initialVerification);
        setTampered(false);
        setStatus('ready');
      } catch (err) {
        if (cancelled) return;
        setError(err instanceof Error ? err.message : 'Unable to seal the evidence chain.');
        setStatus('error');
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    return () => {
      if (downloadTimer.current !== null) window.clearTimeout(downloadTimer.current);
    };
  }, []);

  const handleTamper = async () => {
    if (!sealed || status === 'working' || tampered) return;
    setStatus('working');
    setError(null);
    try {
      const mutated = applyOneByteTamper(EVIDENCE_RECORDS);
      const nextVerification = await verifyEvidenceChain(mutated, sealed);
      setLive(mutated);
      setVerification(nextVerification);
      setTampered(true);
      setStatus('ready');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Tamper simulation failed.');
      setStatus('error');
    }
  };

  const handleRestore = async () => {
    if (!sealed || status === 'working' || !tampered) return;
    setStatus('working');
    setError(null);
    try {
      const restoredVerification = await verifyEvidenceChain(EVIDENCE_RECORDS, sealed);
      setLive(EVIDENCE_RECORDS);
      setVerification(restoredVerification);
      setTampered(false);
      setStatus('ready');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Restore failed.');
      setStatus('error');
    }
  };

  const handleDownload = () => {
    if (!verification || !sealed) return;
    const generatedAt = new Date().toISOString();
    const pack = buildAuditPack({
      replay,
      decisions,
      decisionLog,
      liveEvidence: live,
      sealedEvidence: sealed,
      verification,
      displayCurrency: currency,
      generatedAt,
    });
    downloadAuditPack(pack);
    setDownloadedAt(generatedAt);
    if (downloadTimer.current !== null) window.clearTimeout(downloadTimer.current);
    downloadTimer.current = window.setTimeout(() => setDownloadedAt(null), 4000);
  };

  const verifyById = useMemo(() => {
    const map = new Map<string, RecordVerification>();
    for (const r of verification?.records ?? []) map.set(r.id, r);
    return map;
  }, [verification]);

  const ready = status === 'ready' || status === 'working';
  const intact = verification?.intact ?? false;
  const working = status === 'working';
  const focusEvidenceIds =
    focusIncident !== null
      ? live.filter((r) => r.incident === focusIncident).map((r) => r.id)
      : [];

  return (
    <div className="animate-fade-up space-y-7 sm:space-y-9">
      <SectionHeading
        eyebrow="Tab 03 · Tamper-Proof Evidence Ledger"
        title="Evidence sealed with a real SHA-256 hash chain."
        description="Ten forensic artifacts from Jira, Git, ServiceNow, PAS, Jenkins, Kubernetes, CloudTrail and SIEM are sealed in your browser with Web Crypto SHA-256. Each digest folds in the previous hash — alter one byte in memory and every downstream record breaks immediately."
        right={
          <div className="flex flex-col items-start gap-2 sm:items-end">
            <button
              type="button"
              onClick={handleDownload}
              disabled={!ready || !verification}
              className="btn-dark"
            >
              <Download className="h-4 w-4" />
              Download Audit Pack (.json)
            </button>
            <span className="max-w-[300px] text-[11px] leading-4 text-ink-soft sm:text-right" aria-live="polite">
              {downloadedAt
                ? 'Audit pack saved — replay, human decisions and SHA-256 chain.'
                : 'Includes 100-policy replay, decisions and the live hash chain.'}
            </span>
          </div>
        }
      />

      {/* Verification banner */}
      <div
        data-tone={status === 'sealing' ? 'neutral' : intact ? 'good' : 'bad'}
        className="harness-panel surface-dark px-6 py-7 sm:px-8 sm:py-8"
        role="status"
        aria-live="assertive"
      >
        <div className="flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex items-start gap-4 sm:gap-5">
            <div
              className={cx(
                'flex h-12 w-12 shrink-0 items-center justify-center rounded-panel border border-white/10 bg-white/[0.06] text-white',
                status !== 'sealing' && !intact && 'animate-pulse-ring',
              )}
            >
              {status === 'sealing' ? (
                <Loader2 className="h-6 w-6 animate-spin" />
              ) : intact ? (
                <ShieldCheck className="h-7 w-7" strokeWidth={1.8} />
              ) : (
                <ShieldAlert className="h-7 w-7" strokeWidth={1.8} />
              )}
            </div>
            <div className="min-w-0">
              <p className="text-[11px] font-medium uppercase leading-4 text-white/55">
                Evidence chain verification
              </p>
              <h2 className="mt-3 max-w-3xl font-display text-[26px] font-normal leading-[1.25] tracking-[-0.02em] text-white sm:text-[32px] lg:text-[36px] lg:leading-[1.4]">
                {status === 'sealing'
                  ? 'SEALING EVIDENCE CHAIN — Computing SHA-256 digests…'
                  : intact
                    ? 'LEDGER INTACT — All 10 records verified'
                    : `INTEGRITY BROKEN — Alteration detected at ${verification?.firstBrokenId ?? TAMPER_TARGET.recordId}`}
              </h2>
              <p className="mt-3.5 max-w-2xl text-caption leading-[21px] text-white/70">
                {status === 'sealing'
                  ? 'crypto.subtle.digest("SHA-256", …) is sealing ten records into a genesis-anchored hash chain in your browser.'
                  : intact
                    ? 'Every recomputed digest matches its sealed digest and every previous-hash link is continuous from genesis to head. Try the 1-byte tamper on EV-002 to see the chain fail.'
                    : `${formatNumber(verification?.verifiedCount ?? 0)} of ${formatNumber(verification?.total ?? 10)} records still verify. EV-002's recomputed digest no longer matches its sealed digest, so the prev-link for every downstream record (EV-003 → EV-010) is broken. The recomputed chain head differs from the sealed head.`}
              </p>
            </div>
          </div>
          {ready && !intact && (
            <button
              type="button"
              onClick={handleRestore}
              disabled={working}
              className="btn-white-pill shrink-0 self-start lg:self-center"
            >
              {working ? <Loader2 className="h-4 w-4 animate-spin" /> : <RotateCcw className="h-4 w-4" />}
              Restore Original Evidence
            </button>
          )}
        </div>
      </div>

      {error && (
        <div className="flex items-start gap-2.5 rounded-panel border border-bad-border bg-bad-tint px-4 py-3.5 text-caption leading-[21px] text-bad">
          <TriangleAlert className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Summary strip */}
      <Card className="overflow-hidden">
        <div className="grid grid-cols-1 gap-px bg-hairline sm:grid-cols-2 lg:grid-cols-4">
          <SummaryCell
            label="Hash algorithm"
            value={<span className="font-mono">SHA-256</span>}
            sub="Web Crypto API · crypto.subtle.digest"
          />
          <SummaryCell
            label="Records sealed"
            value={verification ? formatNumber(verification.total) : '—'}
            sub="EV-001 → EV-010 · 8 source systems"
          />
          <SummaryCell
            label="Records verified"
            value={
              <span className={intact ? 'text-good' : 'text-bad'}>
                {verification ? `${formatNumber(verification.verifiedCount)} / ${formatNumber(verification.total)}` : '—'}
              </span>
            }
            sub={intact ? 'Digest and prev-link match sealed originals' : 'Digest and prev-link recomputed just now'}
          />
          <SummaryCell
            label="Chain head digest"
            value={
              verification ? (
                <span
                  className={cx('font-mono text-[14px] leading-none', intact ? 'text-ink-strong' : 'text-bad')}
                  title={verification.recomputedHeadHash}
                >
                  {formatCompactHash(verification.recomputedHeadHash, 10, 8)}
                </span>
              ) : (
                '—'
              )
            }
            sub={
              verification
                ? intact
                  ? 'Matches sealed head · genesis 0000…0000'
                  : `Sealed head ${formatCompactHash(verification.sealedHeadHash ?? '', 10, 8)} no longer matches`
                : 'Awaiting verification'
            }
          />
        </div>
      </Card>

      {/* Focus notice (when arriving from a cause chain) */}
      {focusIncident !== null && (
        <div
          className={cx(
            'flex flex-col gap-3 rounded-panel border px-4 py-3.5 text-micro leading-[18px] sm:flex-row sm:items-center sm:justify-between',
            focusIncident === 'INC-A'
              ? 'border-warn-border bg-warn-tint text-warn'
              : 'border-bad-border bg-bad-tint text-bad',
          )}
        >
          <span>
            <span className="font-medium">Highlighting {focusIncident} evidence</span> —{' '}
            <span className="font-mono font-medium">
              {focusEvidenceIds[0]} – {focusEvidenceIds[focusEvidenceIds.length - 1]}
            </span>
            . All 10 records remain in one continuous hash chain.
          </span>
          <button
            type="button"
            onClick={onClearFocus}
            className="shrink-0 self-start rounded-pill border border-current/20 bg-white/70 px-3.5 py-1.5 text-micro font-medium transition-colors hover:bg-white sm:self-auto"
          >
            Show all records
          </button>
        </div>
      )}

      {/* Evidence list header */}
      <div className="flex flex-col gap-3 pt-1 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-[11px] font-medium uppercase leading-4 text-ink-soft">
            Sealed evidence records
          </p>
          <h3 className="mt-1.5 font-display text-download-title font-normal text-ink-strong">
            EV-001 → EV-010 · hash-chained in browser memory
          </h3>
        </div>
        <code className="w-fit rounded-pill border border-hairline bg-white px-3.5 py-2 font-mono text-[11px] leading-4 text-ink-muted">
          digest_i = SHA-256(prevHash_i + "\n" + canonicalJSON(record_i))
        </code>
      </div>

      {!ready || !verification || !sealed ? (
        <Card className="flex items-center gap-3 p-6 text-caption text-ink-muted">
          <Loader2 className="h-4 w-4 animate-spin text-ink-soft" />
          Sealing 10 evidence records with SHA-256…
        </Card>
      ) : (
        <div className="space-y-4">
          {live.map((record, index) => {
            const sealedRecord = sealed[index];
            const verify = verifyById.get(record.id);
            if (!sealedRecord || !verify) return null;
            const highlighted = focusIncident !== null && record.incident === focusIncident;
            const dimmed = focusIncident !== null && !highlighted;
            return (
              <EvidenceCard
                key={record.id}
                record={record}
                sealed={sealedRecord}
                verify={verify}
                isTamperTarget={record.id === TAMPER_TARGET.recordId}
                tamperedRecord={tampered && record.id === TAMPER_TARGET.recordId}
                highlighted={highlighted}
                focusIncident={focusIncident}
                dimmed={dimmed}
                working={working}
                onTamper={handleTamper}
                onRestore={handleRestore}
              />
            );
          })}
        </div>
      )}

      {/* Footnote */}
      <Card className="p-5 sm:p-7">
        <div className="flex items-start gap-4">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-card border border-hairline bg-canvas text-ink-muted">
            <Link2 className="h-[18px] w-[18px]" />
          </span>
          <div className="min-w-0 text-micro leading-[18px] text-ink-muted">
            <p className="text-caption font-medium leading-[21px] text-ink-strong">How this ledger is verified</p>
            <p className="mt-2">
              On load, each record is sealed once with{' '}
              <span className="font-mono text-ink-strong">SHA-256</span> over{' '}
              <span className="font-mono text-ink-strong">prevHash + "\n" + canonicalJSON(record)</span>,
              starting from a 64-zero genesis digest. Verification recomputes every digest from the live
              in-memory content and checks every previous-hash link. The tamper simulation edits EV-002
              in memory only (<span className="font-mono text-ink-strong">1.15 → 1.16</span>, one byte); nothing
              is written to disk or sent anywhere. Sealed source artifacts are captured verbatim in USD — the
              currency toggle only changes display formatting in the replay views.
            </p>
            <p className="mt-4 flex items-start gap-2.5 rounded-card border border-hairline bg-canvas/70 px-3.5 py-3 text-micro font-medium leading-[18px] text-ink">
              <ShieldAlert className="mt-0.5 h-3.5 w-3.5 shrink-0 text-warn" aria-hidden="true" />
              <span>{SECURITY_DISCLAIMER}</span>
            </p>
          </div>
        </div>
      </Card>
    </div>
  );
}

/* -------------------------------------------------------------------------- */

function SummaryCell({
  label,
  value,
  sub,
}: {
  label: string;
  value: ReactNode;
  sub: string;
}) {
  return (
    <div className="bg-surface px-5 py-5 sm:px-6">
      <p className="text-[10.5px] font-medium uppercase leading-4 text-ink-soft">{label}</p>
      <p className="mt-2.5 font-display text-[24px] font-normal leading-none tracking-[-0.01em] text-ink-strong">
        {value}
      </p>
      <p className="mt-3 text-[11px] leading-[17px] text-ink-soft">{sub}</p>
    </div>
  );
}

function EvidenceCard({
  record,
  sealed,
  verify,
  isTamperTarget,
  tamperedRecord,
  highlighted,
  focusIncident,
  dimmed,
  working,
  onTamper,
  onRestore,
}: {
  record: EvidenceRecord;
  sealed: SealedEvidenceRecord;
  verify: RecordVerification;
  isTamperTarget: boolean;
  tamperedRecord: boolean;
  highlighted: boolean;
  focusIncident: IncidentCode | null;
  dimmed: boolean;
  working: boolean;
  onTamper: () => void;
  onRestore: () => void;
}) {
  const valid = verify.valid;
  const incidentTone = record.incident === 'INC-A' ? 'amber' : 'red';
  const focusRing =
    focusIncident === 'INC-A'
      ? 'border-warn-border ring-2 ring-warn-border/70'
      : 'border-bad-border ring-2 ring-bad-border/70';

  const cardTone = tamperedRecord
    ? 'border-bad ring-2 ring-bad/25'
    : !valid
      ? 'border-bad-border'
      : highlighted
        ? focusRing
        : 'border-hairline';

  const detailNode: ReactNode = tamperedRecord
    ? (() => {
        const idx = record.detail.indexOf(TAMPER_TARGET.to);
        if (idx < 0) return record.detail;
        return (
          <>
            {record.detail.slice(0, idx)}
            <mark className="rounded-[4px] bg-bad-tint px-1 font-mono font-medium text-bad">
              {TAMPER_TARGET.to}
            </mark>
            {record.detail.slice(idx + TAMPER_TARGET.to.length)}
          </>
        );
      })()
    : record.detail;

  return (
    <article
      id={`evidence-${record.id}`}
      className={cx(
        'rounded-panel border bg-surface p-5 transition-all sm:p-6',
        cardTone,
        dimmed && 'opacity-50 hover:opacity-100',
      )}
    >
      <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
        <div className="flex min-w-0 items-start gap-3.5 sm:gap-4">
          <div
            className={cx(
              'flex h-10 shrink-0 items-center justify-center rounded-card border px-3 font-mono text-micro font-medium leading-none',
              valid
                ? 'border-hairline bg-canvas text-ink-strong'
                : 'border-bad bg-bad text-white',
            )}
          >
            {record.id}
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1.5">
              <span className="inline-flex items-center rounded-pill border border-hairline bg-canvas px-2.5 py-1 text-[11px] font-medium leading-4 text-ink-strong">
                {record.source}
              </span>
              <span className="text-micro leading-[18px] text-ink-soft">{record.type}</span>
              <Badge tone={incidentTone} dot>
                {record.incident}
              </Badge>
            </div>
            <h3 className="mt-2 text-body-strong font-medium text-ink-strong">{record.title}</h3>
            <p className="mt-1.5 text-caption leading-[21px] text-ink-muted">{detailNode}</p>

            {tamperedRecord && (
              <div className="mt-3 inline-flex flex-wrap items-center gap-x-2 gap-y-1.5 rounded-card border border-bad-border bg-bad-tint px-3 py-2 font-mono text-[11.5px] leading-[18px] text-bad">
                <PencilLine className="h-3.5 w-3.5 shrink-0" />
                <span className="font-sans font-medium">In-memory edit:</span>
                <span>tier4Factor</span>
                <span className="rounded-[4px] bg-white/80 px-1.5 py-0.5 text-ink-soft line-through decoration-bad/60">
                  {TAMPER_TARGET.from}
                </span>
                <span aria-hidden="true">→</span>
                <span className="rounded-[4px] bg-bad px-1.5 py-0.5 font-medium text-white">
                  {TAMPER_TARGET.to}
                </span>
                <span className="font-sans text-[11px] text-bad">
                  1 byte changed (5 → 6) · never persisted
                </span>
              </div>
            )}

            <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1.5 text-[11.5px] leading-[18px] text-ink-soft">
              <span>
                <span className="text-ink-soft">Source:</span> {record.sourceDetail}
              </span>
              <span>
                <span className="text-ink-soft">Actor:</span>{' '}
                <span className="font-mono text-ink-muted">{record.actor}</span>
              </span>
              <span>
                <span className="text-ink-soft">Captured:</span>{' '}
                <span className="font-mono text-ink-muted">{formatIsoDateTime(record.timestamp)}</span>
              </span>
              <span>
                <span className="text-ink-soft">Ref:</span>{' '}
                <span className="font-mono text-ink-muted">{record.ref}</span>
              </span>
              <span>
                <span className="text-ink-soft">Change:</span>{' '}
                <span className="font-mono text-ink-muted">{record.changeId}</span>
              </span>
            </div>
          </div>
        </div>

        <div className="flex shrink-0 flex-wrap items-center gap-2 lg:flex-col lg:items-end">
          {valid ? (
            <Badge tone="emerald" dot>
              Verified
            </Badge>
          ) : tamperedRecord ? (
            <Badge tone="red" dot>
              Tampered · digest mismatch
            </Badge>
          ) : (
            <Badge tone="red" dot>
              Chain broken
            </Badge>
          )}

          {isTamperTarget && !tamperedRecord && (
            <button
              type="button"
              onClick={onTamper}
              disabled={working}
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-pill border border-warn-border bg-warn-tint px-3.5 py-1.5 text-micro font-medium text-warn transition-colors hover:border-warn hover:bg-[#f7ead6] disabled:cursor-wait disabled:opacity-60"
            >
              <PencilLine className="h-3.5 w-3.5" />
              Simulate 1-Byte Tamper
            </button>
          )}

          {isTamperTarget && tamperedRecord && (
            <button
              type="button"
              onClick={onRestore}
              disabled={working}
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-pill border border-bad-border bg-white px-3.5 py-1.5 text-micro font-medium text-bad transition-colors hover:border-bad hover:bg-bad-tint disabled:cursor-wait disabled:opacity-60"
            >
              {working ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <RotateCcw className="h-3.5 w-3.5" />}
              Restore Original Evidence
            </button>
          )}
        </div>
      </div>

      {/* Hash strip */}
      <div className={cx('code-block mt-5', !valid && '!border-bad-dark/25')}>
        <div className="grid gap-4 lg:grid-cols-[minmax(0,0.85fr)_minmax(0,1.35fr)] lg:gap-7">
          <div className="min-w-0">
            <p className="font-sans text-[10.5px] font-medium uppercase leading-4 text-white/50">
              Previous hash <span className="font-normal normal-case text-white/40">(sealed prev-link)</span>
            </p>
            <p
              className="mt-2 break-all font-mono text-[11px] leading-[18px] text-white/65"
              title={sealed.prevHash}
            >
              {sealed.prevHash === GENESIS_HASH
                ? '00000000…00000000 (genesis)'
                : formatCompactHash(sealed.prevHash, 16, 12)}
            </p>
            <p className="mt-2 flex items-center gap-1.5 font-sans text-[11px] leading-4 text-white/45">
              <Link2 className="h-3 w-3 shrink-0" />
              {sealed.prevHash === GENESIS_HASH
                ? 'Anchored to the genesis digest'
                : `Points to sealed digest of ${EVIDENCE_RECORDS[EVIDENCE_RECORDS.findIndex((r) => r.id === record.id) - 1]?.id ?? 'previous record'}`}
            </p>
          </div>

          <div className="min-w-0">
            <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
              <p className="font-sans text-[10.5px] font-medium uppercase leading-4 text-white/50">
                Record digest <span className="font-normal normal-case text-white/40">(sealed at collection)</span>
              </p>
              {valid ? (
                <span className="code-good inline-flex items-center gap-1 font-sans text-[11px] font-medium leading-4">
                  <CheckCircle2 className="h-3 w-3" />
                  Recomputed digest matches
                </span>
              ) : (
                <span className="code-bad inline-flex items-center gap-1 font-sans text-[11px] font-medium leading-4">
                  <TriangleAlert className="h-3 w-3" />
                  Recomputed digest does not match
                </span>
              )}
            </div>
            <p
              className={cx(
                'mt-2 select-all break-all font-mono text-[11px] leading-[18px]',
                valid
                  ? 'font-medium text-white/90'
                  : 'text-white/45 line-through decoration-bad-dark/60',
              )}
              title={sealed.recordedHash}
            >
              {sealed.recordedHash}
            </p>

            {!valid && verify.recomputedHash !== '' && (
              <div className="mt-3 rounded-[8px] border border-bad-dark/25 bg-bad/15 px-3.5 py-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="font-sans text-[10.5px] font-medium uppercase leading-4 text-bad-dark">
                    Recomputed now
                  </p>
                  <span className="font-sans text-[11px] font-medium leading-4 text-bad-dark">
                    {!verify.linkIntact
                      ? 'Prev-link broken — chain no longer connects'
                      : 'Content changed — digest mismatch'}
                  </span>
                </div>
                <p className="mt-2 select-all break-all font-mono text-[11px] font-medium leading-[18px] text-bad-dark">
                  {verify.recomputedHash}
                </p>
              </div>
            )}
          </div>
        </div>
      </div>
    </article>
  );
}
