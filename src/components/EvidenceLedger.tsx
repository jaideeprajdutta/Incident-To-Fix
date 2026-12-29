import { useEffect, useMemo, useRef, useState } from 'react';
import type { KeyboardEvent, ReactNode } from 'react';
import {
  Check,
  ChevronDown,
  Copy,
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
  canonicalJson,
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
import { Badge, Card, cx } from './ui';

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
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const downloadTimer = useRef<number | null>(null);
  const copyTimer = useRef<number | null>(null);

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
      if (copyTimer.current !== null) window.clearTimeout(copyTimer.current);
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

  const handleCopy = async (key: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const area = document.createElement('textarea');
      area.value = text;
      area.setAttribute('readonly', '');
      area.style.position = 'fixed';
      area.style.opacity = '0';
      document.body.appendChild(area);
      area.select();
      try {
        document.execCommand('copy');
      } finally {
        document.body.removeChild(area);
      }
    }
    setCopiedKey(key);
    if (copyTimer.current !== null) window.clearTimeout(copyTimer.current);
    copyTimer.current = window.setTimeout(() => setCopiedKey(null), 1600);
  };

  const verifyById = useMemo(() => {
    const map = new Map<string, RecordVerification>();
    for (const r of verification?.records ?? []) map.set(r.id, r);
    return map;
  }, [verification]);

  const ready = status === 'ready' || status === 'working';
  const intact = verification?.intact ?? false;
  const working = status === 'working';
  const sealing = status === 'sealing';
  const focusEvidenceIds =
    focusIncident !== null
      ? live.filter((r) => r.incident === focusIncident).map((r) => r.id)
      : [];

  const headline = sealing
    ? 'SEALING EVIDENCE CHAIN — Computing SHA-256 digests…'
    : intact
      ? 'LEDGER INTACT — All 10 records verified'
      : `INTEGRITY BROKEN — Alteration detected at ${verification?.firstBrokenId ?? TAMPER_TARGET.recordId}`;

  const subline = sealing
    ? 'crypto.subtle.digest("SHA-256", …) is sealing ten records into a genesis-anchored hash chain in your browser.'
    : intact
      ? 'Every recomputed digest matches its sealed digest and every previous-hash link is continuous from genesis to head. Ten forensic records across eight source systems, sealed in your browser with Web Crypto.'
      : `${formatNumber(verification?.verifiedCount ?? 0)} of ${formatNumber(verification?.total ?? 10)} records still verify. EV-002's recomputed digest no longer matches its sealed digest, so the prev-link for every downstream record (EV-003 → EV-010) is broken.`;

  return (
    <div className="animate-fade-up space-y-8">
      {/* Band 1 — slim integrity banner */}
      <div
        data-tone={sealing ? 'neutral' : intact ? 'good' : 'bad'}
        className="harness-panel surface-dark px-5 py-5 sm:px-6 sm:py-5"
        role="status"
        aria-live="assertive"
      >
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between lg:gap-8">
          <div className="flex min-w-0 items-start gap-3.5">
            <span
              className={cx(
                'mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-card border border-white/10 bg-white/[0.06] text-white',
                !sealing && !intact && 'animate-pulse-ring',
              )}
              aria-hidden="true"
            >
              {sealing ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : intact ? (
                <ShieldCheck className="h-[18px] w-[18px]" strokeWidth={1.9} />
              ) : (
                <ShieldAlert className="h-[18px] w-[18px]" strokeWidth={1.9} />
              )}
            </span>
            <div className="min-w-0">
              <h2 className="font-display text-[19px] font-normal leading-[1.3] tracking-[-0.015em] text-white sm:text-[22px]">
                {headline}
              </h2>
              <p className="mt-1.5 max-w-3xl text-xs leading-[18px] text-white/65 sm:text-small sm:leading-[19.5px]">
                {subline}
              </p>
            </div>
          </div>

          <div className="flex shrink-0 flex-col gap-2 lg:items-end">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleRestore}
                disabled={!ready || !tampered || working}
                className={cx(
                  'shrink-0',
                  !intact && tampered ? 'btn-white-pill' : 'btn-dark-pill',
                )}
              >
                {working ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                ) : (
                  <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                )}
                Restore Original
              </button>
              <button
                type="button"
                onClick={handleDownload}
                disabled={!ready || !verification}
                className={cx('shrink-0', !intact && tampered ? 'btn-dark-pill' : 'btn-white-pill')}
              >
                <Download className="h-3.5 w-3.5" aria-hidden="true" />
                Download Audit Pack
              </button>
            </div>
            <span
              className="text-[11px] leading-4 text-white/50 lg:text-right"
              aria-live="polite"
            >
              {downloadedAt
                ? 'Audit pack saved — replay, human decisions and SHA-256 chain.'
                : 'JSON · 100-policy replay, decisions and the live hash chain.'}
            </span>
          </div>
        </div>
      </div>

      {error && (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-card border border-bad-border bg-bad-tint px-4 py-3 text-xs leading-[18px] text-bad"
        >
          <TriangleAlert className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{error}</span>
        </div>
      )}

      {/* Band 2 — single-surface evidence ledger */}
      <Card className="overflow-hidden">
        {/* Quiet ledger meta bar */}
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1.5 border-b border-hairline px-4 py-3 sm:px-6">
          <p className="text-xs font-medium uppercase leading-[18px] tracking-wide text-ink-soft">
            Sealed evidence records
            <span className="ml-2 font-mono font-normal normal-case tracking-normal tabular-nums text-ink-soft">
              EV-001 → EV-010
            </span>
          </p>
          {verification && (
            <p className="flex items-center gap-1.5 font-mono text-[11px] leading-4 tabular-nums text-ink-soft">
              <span>chain head</span>
              <span
                className={cx('font-medium', intact ? 'text-ink-muted' : 'text-bad')}
                title={verification.recomputedHeadHash}
              >
                {formatCompactHash(verification.recomputedHeadHash, 10, 6)}
              </span>
              <span className="text-pill-border" aria-hidden="true">
                ·
              </span>
              <span>SHA-256 · Web Crypto</span>
            </p>
          )}
        </div>

        {/* Focus strip (when arriving from a cause chain) */}
        {focusIncident !== null && (
          <div
            className={cx(
              'flex flex-col gap-2 border-b border-hairline px-4 py-2.5 text-xs leading-[18px] sm:flex-row sm:items-center sm:justify-between sm:gap-4 sm:px-6',
              focusIncident === 'INC-A'
                ? 'bg-warn-tint/60 text-warn'
                : 'bg-bad-tint/60 text-bad',
            )}
          >
            <span>
              <span className="font-medium">Highlighting {focusIncident} evidence</span> —{' '}
              <span className="font-mono font-medium tabular-nums">
                {focusEvidenceIds[0]} – {focusEvidenceIds[focusEvidenceIds.length - 1]}
              </span>
              . All 10 records remain in one continuous hash chain.
            </span>
            <button
              type="button"
              onClick={onClearFocus}
              className="shrink-0 self-start font-medium underline decoration-current/30 underline-offset-[3px] transition-colors hover:decoration-current sm:self-auto"
            >
              Show all records
            </button>
          </div>
        )}

        {/* Desktop column labels */}
        {ready && verification && sealed && (
          <div
            className="hidden border-b border-hairline bg-canvas/50 px-6 py-2.5 text-xs font-medium uppercase leading-[18px] tracking-wide text-ink-soft lg:grid lg:grid-cols-[68px_150px_minmax(0,1fr)_112px_auto] lg:gap-x-4"
            aria-hidden="true"
          >
            <span>Evidence</span>
            <span>Source / System</span>
            <span>Summary</span>
            <span>Status</span>
            <span className="w-[86px]">Digest</span>
          </div>
        )}

        {!ready || !verification || !sealed ? (
          <div className="flex items-center gap-3 px-4 py-8 text-caption text-ink-muted sm:px-6">
            <Loader2 className="h-4 w-4 animate-spin text-ink-soft" aria-hidden="true" />
            Sealing 10 evidence records with SHA-256…
          </div>
        ) : (
          <ul className="divide-y divide-hairline">
            {live.map((record, index) => {
              const sealedRecord = sealed[index];
              const verify = verifyById.get(record.id);
              if (!sealedRecord || !verify) return null;
              const prevRecord = index > 0 ? live[index - 1] : null;
              const highlighted = focusIncident !== null && record.incident === focusIncident;
              return (
                <EvidenceRow
                  key={record.id}
                  record={record}
                  sealed={sealedRecord}
                  verify={verify}
                  prevRecordId={prevRecord?.id ?? null}
                  isTamperTarget={record.id === TAMPER_TARGET.recordId}
                  tamperedRecord={tampered && record.id === TAMPER_TARGET.recordId}
                  highlighted={highlighted}
                  highlightIncident={focusIncident}
                  expanded={expandedId === record.id}
                  onToggle={() => setExpandedId((cur) => (cur === record.id ? null : record.id))}
                  working={working}
                  onTamper={handleTamper}
                  onRestore={handleRestore}
                  copiedKey={copiedKey}
                  onCopy={handleCopy}
                />
              );
            })}
          </ul>
        )}
      </Card>

      {/* Band 3 — quiet verification footer */}
      <Card className="px-5 py-5 sm:px-6">
        <div className="flex items-start gap-3">
          <Link2 className="mt-0.5 h-4 w-4 shrink-0 text-ink-soft" aria-hidden="true" />
          <div className="min-w-0 max-w-4xl">
            <p className="text-small font-medium leading-[19.5px] text-ink-strong">
              How this ledger is verified
            </p>
            <p className="mt-1.5 max-w-4xl text-xs leading-[18px] text-ink-muted">
              On load, each record is sealed with SHA-256 over prevHash + "\n" + canonicalJSON(record),
              starting from a 64-zero genesis digest; verification recomputes every digest and
              previous-hash link from live in-memory content.
            </p>
            <p className="mt-3 flex items-start gap-2 border-t border-hairline pt-3 text-xs font-medium leading-[18px] text-ink">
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

type RowStatus = 'verified' | 'mismatch' | 'chain-broken';

function rowStatus(verify: RecordVerification): RowStatus {
  if (verify.valid) return 'verified';
  if (!verify.linkIntact) return 'chain-broken';
  return 'mismatch';
}

function EvidenceRow({
  record,
  sealed,
  verify,
  prevRecordId,
  isTamperTarget,
  tamperedRecord,
  highlighted,
  highlightIncident,
  expanded,
  onToggle,
  working,
  onTamper,
  onRestore,
  copiedKey,
  onCopy,
}: {
  record: EvidenceRecord;
  sealed: SealedEvidenceRecord;
  verify: RecordVerification;
  prevRecordId: string | null;
  isTamperTarget: boolean;
  tamperedRecord: boolean;
  highlighted: boolean;
  highlightIncident: IncidentCode | null;
  expanded: boolean;
  onToggle: () => void;
  working: boolean;
  onTamper: () => void;
  onRestore: () => void;
  copiedKey: string | null;
  onCopy: (key: string, text: string) => void;
}) {
  const [jsonOpen, setJsonOpen] = useState(false);
  const status = rowStatus(verify);
  const valid = status === 'verified';
  const statusLabel =
    status === 'verified' ? 'Verified' : status === 'mismatch' ? 'Digest Mismatch' : 'Chain Broken';
  const previewSource = verify.recomputedHash || sealed.recordedHash;
  const jsonPayload = useMemo(
    () => JSON.stringify(JSON.parse(canonicalJson(record)), null, 2),
    [record],
  );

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

  const onRowKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.target !== event.currentTarget) return;
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      onToggle();
    }
  };

  const stop = (event: { stopPropagation: () => void }) => event.stopPropagation();
  const highlightBar =
    highlightIncident === 'INC-A'
      ? 'bg-warn'
      : highlightIncident === 'INC-B'
        ? 'bg-bad'
        : 'bg-transparent';
  const highlightTint =
    highlightIncident === 'INC-A' ? 'bg-warn-tint/35' : 'bg-bad-tint/35';

  return (
    <li id={`evidence-${record.id}`} className="relative">
      {/* Row */}
      <div
        role="button"
        tabIndex={0}
        aria-expanded={expanded}
        aria-label={`${expanded ? 'Collapse' : 'Expand'} ${record.id} evidence details`}
        onClick={onToggle}
        onKeyDown={onRowKeyDown}
        className={cx(
          'relative grid cursor-pointer grid-cols-[minmax(0,1fr)_auto] items-start gap-x-3 gap-y-2 px-4 py-4 transition-colors hover:bg-canvas/70 sm:px-6 lg:grid-cols-[68px_150px_minmax(0,1fr)_112px_auto] lg:items-center lg:gap-x-4 lg:gap-y-0 lg:py-3.5',
          highlighted && highlightTint,
        )}
      >
        {highlighted && (
          <span
            className={cx('absolute inset-y-0 left-0 w-[3px]', highlightBar)}
            aria-hidden="true"
          />
        )}

        {/* Evidence ID */}
        <span className="col-start-1 row-start-1 font-mono text-small font-medium leading-[19.5px] tabular-nums text-ink-strong lg:col-start-1 lg:row-start-1">
          {record.id}
        </span>

        {/* One verification status */}
        <span className="col-start-2 row-start-1 justify-self-end lg:col-start-4 lg:row-start-1 lg:justify-self-start">
          <Badge tone={valid ? 'emerald' : 'red'} dot>
            {statusLabel}
          </Badge>
        </span>

        {/* Source / System */}
        <div className="col-span-2 row-start-2 flex flex-wrap items-baseline gap-x-1.5 lg:col-span-1 lg:col-start-2 lg:row-start-1 lg:block">
          <span className="text-small font-medium leading-[19.5px] text-ink-strong">
            {record.source}
          </span>
          <span className="text-[11px] leading-4 text-ink-soft lg:mt-0.5 lg:block lg:truncate">
            {record.sourceDetail}
          </span>
        </div>

        {/* Concise summary */}
        <div className="col-span-2 row-start-3 min-w-0 lg:col-span-1 lg:col-start-3 lg:row-start-1">
          <p className="text-small font-medium leading-[19.5px] text-ink-strong">{record.title}</p>
          <p className="mt-0.5 line-clamp-2 text-xs leading-[18px] text-ink-muted">{detailNode}</p>
        </div>

        {/* Hash preview + EV-002 action + chevron */}
        <div
          className="col-span-2 row-start-4 flex items-center justify-between gap-3 lg:col-span-1 lg:col-start-5 lg:row-start-1 lg:justify-end"
          onClick={stop}
          onKeyDown={stop}
        >
          <span
            className="w-[86px] shrink-0 font-mono text-xs leading-[18px] tabular-nums text-ink-soft"
            title={verify.recomputedHash || sealed.recordedHash}
          >
            {previewSource.slice(0, 8)}…
          </span>

          {isTamperTarget && (
            <span className="flex shrink-0 items-center gap-1.5">
              {!tamperedRecord ? (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onTamper();
                  }}
                  disabled={working}
                  className="btn-outline btn-compact shrink-0 border-warn-border bg-warn-tint text-warn hover:border-warn hover:bg-[#f7ead6] disabled:cursor-wait disabled:opacity-60"
                >
                  {working ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                  ) : (
                    <PencilLine className="h-3.5 w-3.5" aria-hidden="true" />
                  )}
                  Simulate 1-Byte Tamper
                </button>
              ) : (
                <>
                  <button
                    type="button"
                    disabled
                    className="btn-outline btn-compact shrink-0 border-hairline bg-canvas text-bad opacity-70"
                    aria-label="Record tampered — digest mismatch"
                  >
                    <PencilLine className="h-3.5 w-3.5" aria-hidden="true" />
                    Tampered
                  </button>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onRestore();
                    }}
                    disabled={working}
                    className="btn-outline btn-compact shrink-0 border-bad-border text-bad hover:border-bad hover:bg-bad-tint disabled:cursor-wait disabled:opacity-60"
                  >
                    {working ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                    ) : (
                      <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                    )}
                    Restore
                  </button>
                </>
              )}
            </span>
          )}

          <ChevronDown
            className={cx(
              'h-4 w-4 shrink-0 text-ink-soft transition-transform',
              expanded && 'rotate-180',
            )}
            aria-hidden="true"
          />
        </div>
      </div>

      {/* Expanded, borderless subtle-tint detail */}
      {expanded && (
        <div className="border-t border-hairline/80 bg-canvas/60 px-4 pb-5 pt-4 sm:px-6">
          {tamperedRecord && (
            <p className="mb-3 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs leading-[18px] text-bad">
              <PencilLine className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span className="font-medium">In-memory edit:</span>
              <span className="font-mono">tier4Factor</span>
              <span className="font-mono line-through opacity-70">{TAMPER_TARGET.from}</span>
              <span aria-hidden="true">→</span>
              <span className="font-mono font-medium">{TAMPER_TARGET.to}</span>
              <span className="text-ink-muted">· 1 byte changed (5 → 6) · never persisted</span>
            </p>
          )}

          <p className="max-w-4xl text-xs leading-[19.5px] text-ink-muted">{detailNode}</p>

          <div className="mt-3 flex flex-wrap gap-x-5 gap-y-1.5 text-[11.5px] leading-[18px] text-ink-soft">
            <span>
              Source: <span className="text-ink-muted">{record.sourceDetail}</span>
            </span>
            <span>
              Actor: <span className="font-mono text-ink-muted">{record.actor}</span>
            </span>
            <span>
              Captured:{' '}
              <span className="font-mono tabular-nums text-ink-muted">
                {formatIsoDateTime(record.timestamp)}
              </span>
            </span>
            <span>
              Ref: <span className="font-mono text-ink-muted">{record.ref}</span>
            </span>
            <span>
              Change: <span className="font-mono tabular-nums text-ink-muted">{record.changeId}</span>
            </span>
            <span>
              Incident:{' '}
              <span
                className={cx(
                  'font-mono font-medium',
                  record.incident === 'INC-A' ? 'text-warn' : 'text-bad',
                )}
              >
                {record.incident}
              </span>
            </span>
          </div>

          <div className="mt-4 grid grid-cols-1 gap-x-8 gap-y-4 border-t border-hairline pt-4 md:grid-cols-2">
            <DigestBlock
              label="Record digest · sealed at collection"
              hash={sealed.recordedHash}
              copyKey={`${record.id}-recorded`}
              copyLabel={`Copy sealed digest for ${record.id}`}
              copied={copiedKey === `${record.id}-recorded`}
              onCopy={onCopy}
              tone={status === 'mismatch' ? 'bad' : 'default'}
              note={
                status === 'mismatch'
                  ? 'Recomputed digest differs from this sealed digest.'
                  : undefined
              }
            />
            <DigestBlock
              label="Previous hash · sealed prev-link"
              hash={sealed.prevHash}
              copyKey={`${record.id}-prev`}
              copyLabel={`Copy previous hash for ${record.id}`}
              copied={copiedKey === `${record.id}-prev`}
              onCopy={onCopy}
              note={
                sealed.prevHash === GENESIS_HASH
                  ? 'Anchored to the 64-zero genesis digest.'
                  : `Points to the sealed digest of ${prevRecordId ?? 'the previous record'}.`
              }
            />
          </div>

          {!valid && (
            <div className="mt-4 border-t border-hairline pt-4">
              <DigestBlock
                label="Recomputed digest · live in memory"
                hash={verify.recomputedHash || '—'}
                copyKey={`${record.id}-recomputed`}
                copyLabel={`Copy recomputed digest for ${record.id}`}
                copied={copiedKey === `${record.id}-recomputed`}
                onCopy={onCopy}
                tone="bad"
                note={
                  !verify.linkIntact
                    ? 'Previous-hash link broken — the chain no longer connects from EV-002 forward.'
                    : 'Content changed — digest does not match the sealed record.'
                }
              />
            </div>
          )}

          <div className="mt-4 border-t border-hairline pt-3">
            <button
              type="button"
              onClick={() => setJsonOpen((v) => !v)}
              aria-expanded={jsonOpen}
              aria-controls={`evidence-json-${record.id}`}
              className="inline-flex items-center gap-1.5 text-xs font-medium leading-[18px] text-ink-muted transition-colors hover:text-ink-strong"
            >
              <ChevronDown
                className={cx('h-3.5 w-3.5 transition-transform', jsonOpen && 'rotate-180')}
                aria-hidden="true"
              />
              Record JSON payload
              <span className="font-mono font-normal tabular-nums text-ink-soft">({record.id})</span>
            </button>
            {jsonOpen && (
              <pre
                id={`evidence-json-${record.id}`}
                className="nice-scroll mt-2.5 max-h-[280px] overflow-auto rounded-card bg-hairline/45 p-3.5 font-mono text-[11.5px] leading-[18px] text-ink"
              >
                {jsonPayload}
              </pre>
            )}
          </div>
        </div>
      )}
    </li>
  );
}

function DigestBlock({
  label,
  hash,
  copyKey,
  copyLabel,
  copied,
  onCopy,
  tone = 'default',
  note,
}: {
  label: string;
  hash: string;
  copyKey: string;
  copyLabel: string;
  copied: boolean;
  onCopy: (key: string, text: string) => void;
  tone?: 'default' | 'bad';
  note?: string;
}) {
  return (
    <div className="min-w-0">
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
        <p className="text-[11px] font-medium uppercase leading-4 tracking-wide text-ink-soft">
          {label}
        </p>
        <button
          type="button"
          onClick={() => onCopy(copyKey, hash)}
          aria-label={copyLabel}
          className="inline-flex items-center gap-1 whitespace-nowrap text-[11px] font-medium leading-4 text-ink-muted transition-colors hover:text-ink-strong"
        >
          {copied ? (
            <Check className="h-3 w-3 text-good" aria-hidden="true" />
          ) : (
            <Copy className="h-3 w-3" aria-hidden="true" />
          )}
          {copied ? 'Copied' : 'Copy'}
        </button>
      </div>
      <p
        className={cx(
          'mt-1.5 select-all break-all font-mono text-[11.5px] leading-[18px]',
          tone === 'bad' ? 'font-medium text-bad' : 'text-ink-strong',
        )}
      >
        {hash}
      </p>
      {note && (
        <p
          className={cx(
            'mt-1 text-[11px] leading-4',
            tone === 'bad' ? 'font-medium text-bad' : 'text-ink-soft',
          )}
        >
          {note}
        </p>
      )}
    </div>
  );
}
