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
    <div className="animate-fade-up space-y-6">
      <SectionHeading
        eyebrow="Tab 03 · Tamper-Proof Evidence Ledger"
        title="Evidence sealed with a real SHA-256 hash chain."
        description="Ten forensic artifacts from Jira, Git, ServiceNow, PAS, Jenkins, Kubernetes, CloudTrail and SIEM are sealed in your browser with Web Crypto SHA-256. Each digest folds in the previous hash — alter one byte in memory and every downstream record breaks immediately."
        right={
          <div className="flex flex-col items-start gap-1.5 sm:items-end">
            <button
              type="button"
              onClick={handleDownload}
              disabled={!ready || !verification}
              className="inline-flex items-center gap-2 rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-40"
            >
              <Download className="h-4 w-4" />
              Download Audit Pack (.json)
            </button>
            <span className="text-[11px] text-slate-400" aria-live="polite">
              {downloadedAt
                ? 'Audit pack saved — replay, human decisions and SHA-256 chain.'
                : 'Includes 100-policy replay, decisions and the live hash chain.'}
            </span>
          </div>
        }
      />

      {/* Verification banner */}
      <div
        className={cx(
          'relative overflow-hidden rounded-2xl px-6 py-6 text-white shadow-lg sm:px-7 sm:py-7',
          status === 'sealing'
            ? 'bg-gradient-to-br from-slate-700 via-slate-800 to-slate-900 shadow-slate-900/15'
            : intact
              ? 'bg-gradient-to-br from-emerald-600 via-emerald-600 to-teal-700 shadow-emerald-900/15'
              : 'bg-gradient-to-br from-red-600 via-red-600 to-rose-700 shadow-red-900/15',
        )}
        role="status"
        aria-live="assertive"
      >
        <div
          className="pointer-events-none absolute -right-20 -top-28 h-72 w-72 rounded-full border-[28px] border-white/10"
          aria-hidden="true"
        />
        <div
          className="pointer-events-none absolute -bottom-28 right-28 h-56 w-56 rounded-full border-[20px] border-white/[0.06]"
          aria-hidden="true"
        />
        <div className="relative flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex items-start gap-4">
            <div
              className={cx(
                'flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-white/15 ring-1 ring-inset ring-white/25',
                status !== 'sealing' && !intact && 'animate-pulse-ring',
              )}
            >
              {status === 'sealing' ? (
                <Loader2 className="h-6 w-6 animate-spin" />
              ) : intact ? (
                <ShieldCheck className="h-7 w-7" strokeWidth={2} />
              ) : (
                <ShieldAlert className="h-7 w-7" strokeWidth={2} />
              )}
            </div>
            <div className="min-w-0">
              <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-white/70">
                Evidence chain verification
              </p>
              <h2 className="mt-1.5 text-[24px] font-bold leading-tight tracking-[-0.025em] sm:text-[30px]">
                {status === 'sealing'
                  ? 'SEALING EVIDENCE CHAIN — Computing SHA-256 digests…'
                  : intact
                    ? 'LEDGER INTACT — All 10 records verified'
                    : `INTEGRITY BROKEN — Alteration detected at ${verification?.firstBrokenId ?? TAMPER_TARGET.recordId}`}
              </h2>
              <p className="mt-2 max-w-2xl text-[13px] leading-relaxed text-white/85">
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
              className="inline-flex shrink-0 items-center justify-center gap-2 self-start rounded-xl bg-white px-4 py-2.5 text-sm font-semibold text-red-700 shadow-sm transition-colors hover:bg-red-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-red-600 disabled:cursor-wait disabled:opacity-60 lg:self-center"
            >
              {working ? <Loader2 className="h-4 w-4 animate-spin" /> : <RotateCcw className="h-4 w-4" />}
              Restore Original Evidence
            </button>
          )}
        </div>
      </div>

      {error && (
        <div className="flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
          <TriangleAlert className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Summary strip */}
      <Card>
        <div className="grid grid-cols-1 divide-y divide-slate-100 sm:grid-cols-2 sm:divide-y-0 lg:grid-cols-4 lg:divide-x">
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
              <span className={intact ? 'text-emerald-700' : 'text-red-600'}>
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
                  className={cx('font-mono text-[14px]', intact ? 'text-slate-900' : 'text-red-600')}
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
            'flex flex-col gap-2 rounded-xl border px-4 py-3 text-xs leading-relaxed sm:flex-row sm:items-center sm:justify-between',
            focusIncident === 'INC-A'
              ? 'border-amber-200 bg-amber-50 text-amber-900'
              : 'border-red-200 bg-red-50 text-red-800',
          )}
        >
          <span>
            <span className="font-semibold">Highlighting {focusIncident} evidence</span> —{' '}
            <span className="font-mono font-semibold">
              {focusEvidenceIds[0]} – {focusEvidenceIds[focusEvidenceIds.length - 1]}
            </span>
            . All 10 records remain in one continuous hash chain.
          </span>
          <button
            type="button"
            onClick={onClearFocus}
            className="shrink-0 self-start rounded-lg border border-current/20 bg-white/60 px-2.5 py-1 text-xs font-semibold transition-colors hover:bg-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900 focus-visible:ring-offset-2 sm:self-auto"
          >
            Show all records
          </button>
        </div>
      )}

      {/* Evidence list header */}
      <div className="flex flex-col gap-2 pt-1 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-slate-400">
            Sealed evidence records
          </p>
          <h3 className="mt-1 text-lg font-semibold tracking-[-0.015em] text-slate-900">
            EV-001 → EV-010 · hash-chained in browser memory
          </h3>
        </div>
        <code className="w-fit rounded-lg border border-slate-200 bg-white px-3 py-1.5 font-mono text-[11px] text-slate-600 shadow-sm">
          digest_i = SHA-256(prevHash_i + "\n" + canonicalJSON(record_i))
        </code>
      </div>

      {!ready || !verification || !sealed ? (
        <Card className="flex items-center gap-3 p-6 text-sm text-slate-500">
          <Loader2 className="h-4 w-4 animate-spin text-slate-400" />
          Sealing 10 evidence records with SHA-256…
        </Card>
      ) : (
        <div className="space-y-3.5">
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
      <Card className="bg-slate-50/60 p-5 sm:p-6">
        <div className="flex items-start gap-3">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-500">
            <Link2 className="h-[18px] w-[18px]" />
          </span>
          <div className="text-xs leading-relaxed text-slate-500">
            <p className="font-semibold text-slate-700">How this ledger is verified</p>
            <p className="mt-1">
              On load, each record is sealed once with <span className="font-mono text-slate-700">SHA-256</span>{' '}
              over <span className="font-mono text-slate-700">prevHash + "\n" + canonicalJSON(record)</span>,
              starting from a 64-zero genesis digest. Verification recomputes every digest from the live
              in-memory content and checks every previous-hash link. The tamper simulation edits EV-002
              in memory only (<span className="font-mono text-slate-700">1.15 → 1.16</span>, one byte); nothing
              is written to disk or sent anywhere. Sealed source artifacts are captured verbatim in USD — the
              currency toggle only changes display formatting in the replay views.
            </p>
            <p className="mt-3 flex items-start gap-2 rounded-lg border border-slate-200 bg-white px-3.5 py-2.5 text-xs font-medium leading-relaxed text-slate-700">
              <ShieldAlert className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-600" aria-hidden="true" />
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
    <div className="px-5 py-4 sm:px-6">
      <p className="text-[10.5px] font-semibold uppercase tracking-[0.14em] text-slate-400">{label}</p>
      <p className="mt-1.5 text-[22px] font-semibold leading-none tracking-[-0.02em] text-slate-900">
        {value}
      </p>
      <p className="mt-2 text-[11px] leading-relaxed text-slate-500">{sub}</p>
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
      ? 'border-amber-300 ring-2 ring-amber-200/70'
      : 'border-red-300 ring-2 ring-red-200/70';

  const cardTone = tamperedRecord
    ? 'border-red-300 ring-2 ring-red-300/70'
    : !valid
      ? 'border-red-200'
      : highlighted
        ? focusRing
        : 'border-slate-200/90';

  const detailNode: ReactNode = tamperedRecord
    ? (() => {
        const idx = record.detail.indexOf(TAMPER_TARGET.to);
        if (idx < 0) return record.detail;
        return (
          <>
            {record.detail.slice(0, idx)}
            <mark className="rounded bg-red-100 px-1 font-mono font-semibold text-red-700">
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
        'rounded-2xl border bg-white p-5 shadow-[0_1px_2px_rgba(15,23,42,0.04),0_12px_32px_-26px_rgba(15,23,42,0.25)] transition-all sm:p-6',
        cardTone,
        dimmed && 'opacity-55 hover:opacity-100',
      )}
    >
      <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
        <div className="flex min-w-0 items-start gap-3.5">
          <div
            className={cx(
              'flex h-10 shrink-0 items-center justify-center rounded-xl border px-3 font-mono text-xs font-bold tracking-tight',
              valid
                ? 'border-slate-200 bg-slate-100 text-slate-700'
                : 'border-red-500 bg-red-600 text-white',
            )}
          >
            {record.id}
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1.5">
              <span className="inline-flex items-center rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] font-semibold text-slate-700">
                {record.source}
              </span>
              <span className="text-xs font-medium text-slate-500">{record.type}</span>
              <Badge tone={incidentTone} dot>
                {record.incident}
              </Badge>
            </div>
            <h3 className="mt-1.5 text-[15px] font-semibold leading-snug tracking-[-0.01em] text-slate-900">
              {record.title}
            </h3>
            <p className="mt-1 text-[13px] leading-relaxed text-slate-600">{detailNode}</p>

            {tamperedRecord && (
              <div className="mt-2.5 inline-flex flex-wrap items-center gap-x-2 gap-y-1.5 rounded-lg border border-red-200 bg-red-50 px-3 py-1.5 font-mono text-[11.5px] text-red-800">
                <PencilLine className="h-3.5 w-3.5 shrink-0" />
                <span className="font-sans font-semibold">In-memory edit:</span>
                <span>tier4Factor</span>
                <span className="rounded bg-white/80 px-1.5 py-0.5 text-slate-500 line-through decoration-red-400">
                  {TAMPER_TARGET.from}
                </span>
                <span aria-hidden="true">→</span>
                <span className="rounded bg-red-600 px-1.5 py-0.5 font-bold text-white">
                  {TAMPER_TARGET.to}
                </span>
                <span className="font-sans text-[11px] text-red-700">
                  1 byte changed (5 → 6) · never persisted
                </span>
              </div>
            )}

            <div className="mt-2.5 flex flex-wrap gap-x-4 gap-y-1 text-[11px] leading-relaxed text-slate-500">
              <span>
                <span className="text-slate-400">Source:</span> {record.sourceDetail}
              </span>
              <span>
                <span className="text-slate-400">Actor:</span>{' '}
                <span className="font-mono text-slate-600">{record.actor}</span>
              </span>
              <span>
                <span className="text-slate-400">Captured:</span>{' '}
                <span className="font-mono text-slate-600">{formatIsoDateTime(record.timestamp)}</span>
              </span>
              <span>
                <span className="text-slate-400">Ref:</span>{' '}
                <span className="font-mono text-slate-600">{record.ref}</span>
              </span>
              <span>
                <span className="text-slate-400">Change:</span>{' '}
                <span className="font-mono text-slate-600">{record.changeId}</span>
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
              className="inline-flex items-center gap-1.5 rounded-lg border border-amber-300 bg-amber-50 px-3 py-1.5 text-xs font-semibold text-amber-900 transition-colors hover:border-amber-400 hover:bg-amber-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-600 focus-visible:ring-offset-2 disabled:cursor-wait disabled:opacity-60"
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
              className="inline-flex items-center gap-1.5 rounded-lg border border-red-300 bg-white px-3 py-1.5 text-xs font-semibold text-red-700 transition-colors hover:border-red-400 hover:bg-red-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-600 focus-visible:ring-offset-2 disabled:cursor-wait disabled:opacity-60"
            >
              {working ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <RotateCcw className="h-3.5 w-3.5" />}
              Restore Original Evidence
            </button>
          )}
        </div>
      </div>

      {/* Hash strip */}
      <div
        className={cx(
          'mt-4 rounded-xl border px-4 py-3',
          valid ? 'border-slate-200 bg-slate-50/80' : 'border-red-200 bg-red-50/50',
        )}
      >
        <div className="grid gap-3 lg:grid-cols-[minmax(0,0.85fr)_minmax(0,1.35fr)] lg:gap-6">
          <div className="min-w-0">
            <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-slate-400">
              Previous hash <span className="font-normal normal-case tracking-normal">(sealed prev-link)</span>
            </p>
            <p
              className="mt-1 break-all font-mono text-[11px] leading-relaxed text-slate-500"
              title={sealed.prevHash}
            >
              {sealed.prevHash === GENESIS_HASH
                ? '00000000…00000000 (genesis)'
                : formatCompactHash(sealed.prevHash, 16, 12)}
            </p>
            <p className="mt-1.5 flex items-center gap-1 text-[11px] text-slate-400">
              <Link2 className="h-3 w-3" />
              {sealed.prevHash === GENESIS_HASH
                ? 'Anchored to the genesis digest'
                : `Points to sealed digest of ${EVIDENCE_RECORDS[EVIDENCE_RECORDS.findIndex((r) => r.id === record.id) - 1]?.id ?? 'previous record'}`}
            </p>
          </div>

          <div className="min-w-0">
            <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
              <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-slate-400">
                Record digest <span className="font-normal normal-case tracking-normal">(sealed at collection)</span>
              </p>
              {valid ? (
                <span className="inline-flex items-center gap-1 text-[10.5px] font-semibold text-emerald-700">
                  <CheckCircle2 className="h-3 w-3" />
                  Recomputed digest matches
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 text-[10.5px] font-semibold text-red-600">
                  <TriangleAlert className="h-3 w-3" />
                  Recomputed digest does not match
                </span>
              )}
            </div>
            <p
              className={cx(
                'mt-1 select-all break-all font-mono text-[11px] leading-relaxed',
                valid
                  ? 'font-semibold text-slate-800'
                  : 'text-slate-400 line-through decoration-red-300 decoration-1',
              )}
              title={sealed.recordedHash}
            >
              {sealed.recordedHash}
            </p>

            {!valid && verify.recomputedHash !== '' && (
              <div className="mt-2 rounded-lg border border-red-200 bg-white px-3 py-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-red-500">
                    Recomputed now
                  </p>
                  <span className="text-[10.5px] font-medium text-red-600">
                    {!verify.linkIntact
                      ? 'Prev-link broken — chain no longer connects'
                      : 'Content changed — digest mismatch'}
                  </span>
                </div>
                <p className="mt-1 select-all break-all font-mono text-[11px] font-semibold leading-relaxed text-red-700">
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

