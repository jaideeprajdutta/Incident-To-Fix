import { useEffect, useRef } from 'react';
import type { ReactNode } from 'react';
import { createPortal } from 'react-dom';
import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  FileText,
  FlaskConical,
  GitCompare,
  ShieldAlert,
  Ticket,
  X,
  XCircle,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import {
  CASE_A_LABEL,
  CASE_B_LABEL,
  RATIFIED_SPEC,
  ROUTE_A,
  ROUTE_B,
  type Currency,
  type IncidentCode,
  type ReplayPolicyResult,
} from '../engine';
import {
  formatFactor,
  formatIsoDateTime,
  formatMoney,
  formatNumber,
  formatSigned,
} from '../format';
import { Badge, cx } from './ui';

interface CauseChainDrawerProps {
  result: ReplayPolicyResult | null;
  currency: Currency;
  onClose: () => void;
  onOpenEvidence: (incident: IncidentCode) => void;
}

export default function CauseChainDrawer({
  result,
  currency,
  onClose,
  onOpenEvidence,
}: CauseChainDrawerProps) {
  const closeRef = useRef<HTMLButtonElement | null>(null);
  const open = result !== null;

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKeyDown);
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    closeRef.current?.focus();
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      document.body.style.overflow = previousOverflow;
    };
  }, [open, onClose]);

  if (!result) return null;

  const incident = result.classification as IncidentCode;
  const isCaseA = result.caseType === 'A';
  const tone: 'amber' | 'red' = isCaseA ? 'amber' : 'red';
  const change = result.linkedChange;
  const ratifiedTier = RATIFIED_SPEC.tiers[result.policy.tier].factor;
  const liveTier = result.live.config.tierFactors[result.policy.tier];
  const ratifiedAdj = RATIFIED_SPEC.adjFactor;
  const liveAdj = result.live.config.adjFactor;

  const relevantIsTier = result.linkedField === 'tier';
  const memoRelevantLabel = relevantIsTier
    ? `${result.policy.tier} territory factor (${RATIFIED_SPEC.tierRuleId})`
    : `Adjustment factor (${RATIFIED_SPEC.adjRuleId})`;
  const memoRelevantValue = relevantIsTier ? ratifiedTier : ratifiedAdj;
  const liveRelevantValue = relevantIsTier ? liveTier : liveAdj;
  const memoOtherLabel = relevantIsTier
    ? `Adjustment factor (${RATIFIED_SPEC.adjRuleId})`
    : `${result.policy.tier} territory factor (${RATIFIED_SPEC.tierRuleId})`;
  const memoOtherValue = relevantIsTier ? ratifiedAdj : ratifiedTier;
  const liveOtherValue = relevantIsTier ? liveAdj : liveTier;

  const delta = liveRelevantValue - memoRelevantValue;
  const deltaPct = (delta / memoRelevantValue) * 100;
  const deltaText = `${formatSigned(delta, 3)} · ${delta > 0 ? '+' : ''}${deltaPct.toFixed(2)}%`;

  const ruleId = relevantIsTier ? RATIFIED_SPEC.tierRuleId : RATIFIED_SPEC.adjRuleId;
  const ruleTitle = relevantIsTier ? RATIFIED_SPEC.tierRuleTitle : RATIFIED_SPEC.adjRuleTitle;
  const ruleFactorLabel = relevantIsTier
    ? `${result.policy.tier} territory factor`
    : 'Policy adjustment factor';

  const evidenceIds = change?.evidenceIds ?? [];
  const showAttributionNote = result.liveChangeId !== null && result.liveChangeId !== result.linkedChangeId;

  // Regression evidence shown in the "Missing test" step.
  const regEvidence = isCaseA
    ? { policy: 1042, failVersion: 'v2.4', failCharged: 18400, passVersion: 'v2.4.3', passCharged: 19600, expected: 19600 }
    : { policy: 1078, failVersion: 'v2.4.4-hotfix', failCharged: 9500, passVersion: 'v2.4.5', passCharged: 10000, expected: 10000 };

  // Portal to <body>: the replay panel animates with a transform, which would
  // otherwise become the containing block for this fixed overlay.
  return createPortal(
    <div
      className="fixed inset-0 z-50"
      role="dialog"
      aria-modal="true"
      aria-labelledby="cause-chain-title"
    >
      <div
        className="absolute inset-0 animate-fade-in bg-slate-950/40 backdrop-blur-[2px]"
        onClick={onClose}
        aria-hidden="true"
      />
      <aside className="absolute inset-y-0 right-0 flex w-full max-w-[580px] animate-slide-in flex-col bg-white shadow-2xl">
        {/* Header */}
        <div className="flex items-start justify-between gap-4 border-b border-slate-200 px-6 py-5">
          <div className="min-w-0">
            <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-slate-400">
              Cause chain
            </p>
            <div className="mt-1.5 flex flex-wrap items-center gap-2.5">
              <h2
                id="cause-chain-title"
                className="text-[22px] font-semibold leading-none tracking-[-0.025em] text-slate-900"
              >
                Policy {result.policy.id}
              </h2>
              <Badge tone={tone} dot>
                {incident} · Case {result.caseType}
              </Badge>
              <Badge tone="slate">{result.policy.tier}</Badge>
            </div>
            <p className="mt-2 text-xs text-slate-500">
              Issued {formatIsoDateTime(result.policy.issueDate)} · {RATIFIED_SPEC.tiers[result.policy.tier].label}
            </p>
          </div>
          <button
            ref={closeRef}
            type="button"
            onClick={onClose}
            aria-label="Close cause chain"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-slate-200 text-slate-500 transition-colors hover:bg-slate-50 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900 focus-visible:ring-offset-2"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Money strip */}
        <div className="grid grid-cols-3 divide-x divide-slate-200 border-b border-slate-200 bg-slate-50/80">
          <div className="px-4 py-3">
            <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-slate-400">Charged</p>
            <p className="mt-1 font-mono text-[17px] font-semibold tabular-nums text-slate-900">
              {formatMoney(result.policy.chargedPremium, currency)}
            </p>
          </div>
          <div className="px-4 py-3">
            <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-slate-400">
              Expected (ratified)
            </p>
            <p className="mt-1 font-mono text-[17px] font-semibold tabular-nums text-slate-900">
              {formatMoney(result.expectedPremium, currency)}
            </p>
          </div>
          <div className="px-4 py-3">
            <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-slate-400">Variance</p>
            <p
              className={cx(
                'mt-1 font-mono text-[17px] font-semibold tabular-nums',
                result.variance > 0 ? 'text-red-600' : result.variance < 0 ? 'text-amber-600' : 'text-slate-500',
              )}
            >
              {formatMoney(result.variance, currency, { signed: true })}
              <span className="ml-1.5 font-sans text-[11px] font-medium text-slate-500">
                {result.direction === 'shortfall' ? 'shortfall' : result.direction === 'overcharge' ? 'overcharge' : ''}
              </span>
            </p>
          </div>
        </div>

        {/* Body */}
        <div className="nice-scroll flex-1 overflow-y-auto px-6 py-6">
          <ol className="space-y-0">
            {/* 1 — Policy */}
            <ChainStep index={1} icon={FileText} title="Policy" tone="slate">
              <dl className="grid grid-cols-2 gap-2.5">
                <Fact label="Policy ID" value={`#${result.policy.id}`} mono />
                <Fact
                  label="Tier"
                  value={`${result.policy.tier} · ${RATIFIED_SPEC.tiers[result.policy.tier].label.split('—')[0].trim()}`}
                />
                <Fact label="Base premium" value={formatMoney(result.policy.basePremium, currency)} mono />
                <Fact label="Issue date (UTC)" value={formatIsoDateTime(result.policy.issueDate)} mono />
              </dl>
              <p className="mt-3 text-xs leading-relaxed text-slate-500">
                Raw PAS record: only id, issue date, tier, base premium and charged premium are stored. No
                incident flag lives on the policy — the classification below is derived by replay.
              </p>
            </ChainStep>

            {/* 2 — Rule */}
            <ChainStep index={2} icon={BookOpen} title="Rule" tone="slate" badge={<Badge tone="slate">{ruleId}</Badge>}>
              <p className="text-[13px] font-medium text-slate-800">
                {ruleTitle}
                {relevantIsTier
                  ? ` — ${ruleFactorLabel}`
                  : ' — applies to the base premium of every policy'}
              </p>
              <div className="mt-2.5 overflow-x-auto rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-3 font-mono text-[12px] leading-relaxed text-slate-700">
                <div>expected = round(base × tierFactor × adjFactor)</div>
                <div className="mt-1">
                  {'          '}= round({formatNumber(result.policy.basePremium)} ×{' '}
                  {formatFactor(ratifiedTier, 3)} × {formatFactor(ratifiedAdj, 3)}) ={' '}
                  <span className="font-semibold text-slate-900">
                    {formatNumber(result.expectedPremium)}
                  </span>
                </div>
              </div>
              <p className="mt-2 text-xs leading-relaxed text-slate-500">
                Source: ratified memo <span className="font-medium text-slate-700">{RATIFIED_SPEC.specId}</span>{' '}
                ({RATIFIED_SPEC.approvalRef}, {RATIFIED_SPEC.approvedBy}), effective{' '}
                {formatIsoDateTime(RATIFIED_SPEC.effectiveFrom)}.
              </p>
            </ChainStep>

            {/* 3 — Live config vs ratified memo */}
            <ChainStep
              index={3}
              icon={GitCompare}
              title="Live config vs ratified memo"
              tone={tone}
              badge={<Badge tone={tone}>Mismatch</Badge>}
            >
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                <div className="overflow-hidden rounded-lg border border-emerald-200">
                  <div className="bg-emerald-50 px-3 py-1.5 text-[10px] font-bold uppercase tracking-[0.12em] text-emerald-800">
                    Ratified memo
                  </div>
                  <div className="space-y-2 px-3 py-2.5">
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="text-[11px] leading-tight text-slate-500">{memoRelevantLabel}</span>
                      <span className="font-mono text-sm font-semibold tabular-nums text-slate-900">
                        {formatFactor(memoRelevantValue, 3)}
                      </span>
                    </div>
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="text-[11px] leading-tight text-slate-500">{memoOtherLabel}</span>
                      <span className="font-mono text-[13px] tabular-nums text-slate-600">
                        {formatFactor(memoOtherValue, 3)}
                      </span>
                    </div>
                  </div>
                </div>
                <div className="overflow-hidden rounded-lg border border-red-200">
                  <div className="flex items-center justify-between gap-2 bg-red-50 px-3 py-1.5">
                    <span className="text-[10px] font-bold uppercase tracking-[0.12em] text-red-800">
                      Live on issue date
                    </span>
                    <span className="font-mono text-[10px] font-semibold text-red-700">{result.liveVersion}</span>
                  </div>
                  <div className="space-y-2 px-3 py-2.5">
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="text-[11px] leading-tight text-slate-500">{memoRelevantLabel}</span>
                      <span className="font-mono text-sm font-bold tabular-nums text-red-700">
                        {formatFactor(liveRelevantValue, 3)}
                      </span>
                    </div>
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="text-[11px] leading-tight text-slate-500">{memoOtherLabel}</span>
                      <span className="font-mono text-[13px] tabular-nums text-slate-600">
                        {formatFactor(liveOtherValue, 3)}
                      </span>
                    </div>
                  </div>
                </div>
              </div>
              <p className="mt-3 text-xs leading-relaxed text-slate-600">
                <span className="font-semibold text-slate-800">Delta:</span>{' '}
                {relevantIsTier ? ruleFactorLabel : 'Adjustment factor'}{' '}
                <span className="font-mono">{formatFactor(memoRelevantValue, 3)}</span> →{' '}
                <span className="font-mono">{formatFactor(liveRelevantValue, 3)}</span> ({deltaText}), introduced
                by <span className="font-mono font-semibold">{result.linkedChangeId}</span> and still live when
                the policy was issued.
              </p>
              {showAttributionNote && (
                <p className="mt-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs leading-relaxed text-slate-600">
                  Latest applied version on the issue date was{' '}
                  <span className="font-mono font-semibold text-slate-800">{result.liveVersion}</span> (
                  <span className="font-mono">{result.liveChangeId}</span>), which touched no premium factor.
                  Causal attribution therefore stays with{' '}
                  <span className="font-mono font-semibold text-slate-800">{result.linkedChangeId}</span>.
                </p>
              )}
            </ChainStep>

            {/* 4 — Change ticket & actor */}
            <ChainStep
              index={4}
              icon={Ticket}
              title="Change ticket & actor"
              tone={tone}
              badge={
                <Badge tone={isCaseA ? 'emerald' : 'red'} dot>
                  {isCaseA ? 'Ticket approved' : 'Missing ticket'}
                </Badge>
              }
            >
              <div className="divide-y divide-slate-100 overflow-hidden rounded-lg border border-slate-200">
                <TicketRow
                  label="Change"
                  value={
                    <span>
                      <span className="font-mono font-semibold text-slate-900">{change?.id ?? 'Unattributed'}</span>
                      {change && <span className="text-slate-500"> · {change.version}</span>}
                    </span>
                  }
                />
                <TicketRow
                  label="Effective (UTC)"
                  value={<span className="font-mono">{change ? formatIsoDateTime(change.effectiveAt) : '—'}</span>}
                />
                <TicketRow
                  label="Actor"
                  value={
                    <span>
                      <span className="font-mono">{change?.actor ?? '—'}</span>
                      {change?.actorVia && <span className="text-slate-500"> via {change.actorVia}</span>}
                    </span>
                  }
                />
                <TicketRow
                  label="Approval"
                  value={
                    isCaseA ? (
                      <span>
                        <span className="font-mono font-semibold text-emerald-700">{change?.approvalRef}</span>
                        <span className="text-slate-500"> · Approved by {change?.approvedBy ?? 'CAB'}</span>
                      </span>
                    ) : (
                      <span className="font-medium text-red-700">
                        None found — change query QRY-INC-B returned NOT FOUND
                      </span>
                    )
                  }
                />
                <TicketRow
                  label="Premium delta"
                  value={
                    <span className="font-mono">
                      {relevantIsTier ? 'tier4Factor' : 'adjFactor'}{' '}
                      {formatFactor(memoRelevantValue, relevantIsTier ? 3 : 2)} →{' '}
                      {formatFactor(liveRelevantValue, relevantIsTier ? 3 : 2)}
                    </span>
                  }
                />
              </div>

              <div
                className={cx(
                  'mt-3 flex items-start gap-2.5 rounded-lg border px-3 py-2.5 text-xs leading-relaxed',
                  isCaseA
                    ? 'border-amber-200 bg-amber-50 text-amber-900'
                    : 'border-red-200 bg-red-50 text-red-800',
                )}
              >
                {isCaseA ? (
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
                ) : (
                  <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />
                )}
                <span>
                  <span className="font-semibold">{isCaseA ? CASE_A_LABEL : CASE_B_LABEL}.</span>{' '}
                  {isCaseA
                    ? `Valid approval trail with incorrect math — ${ROUTE_A}. The defect is in the deployed value, not the authorization.`
                    : `No change ticket or CAB approval exists. Missing evidence is treated as a control gap and routed via ${ROUTE_B}; no malicious intent is asserted.`}
                </span>
              </div>

              {evidenceIds.length > 0 && (
                <div className="mt-3 flex flex-wrap items-center gap-1.5">
                  <span className="mr-1 text-[11px] font-semibold uppercase tracking-[0.12em] text-slate-400">
                    Evidence
                  </span>
                  {evidenceIds.map((id) => (
                    <button
                      key={id}
                      type="button"
                      onClick={() => onOpenEvidence(incident)}
                      className="rounded-md border border-slate-200 bg-white px-2 py-0.5 font-mono text-[11px] font-semibold text-slate-700 transition-colors hover:border-slate-400 hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900 focus-visible:ring-offset-1"
                    >
                      {id}
                    </button>
                  ))}
                </div>
              )}
            </ChainStep>

            {/* 5 — Missing test */}
            <ChainStep
              index={5}
              icon={FlaskConical}
              title="Missing test"
              tone={tone}
              isLast
              badge={<Badge tone={tone}>Control gap</Badge>}
            >
              {isCaseA ? (
                <p className="text-[13px] leading-relaxed text-slate-600">
                  Jenkins Build #412 passed on v2.4 because no test asserted the Tier-4 boundary. Nothing pinned
                  Policy 1042 to its ratified premium of {formatMoney(19600, currency)}, so the superseded draft
                  value shipped silently.
                </p>
              ) : (
                <p className="text-[13px] leading-relaxed text-slate-600">
                  No pipeline test or admission policy covers direct cluster writes. The ConfigMap override
                  bypassed CI/CD and CAB review entirely, so no automated check compared the live adjustment
                  factor with the ratified 1.00.
                </p>
              )}

              <div className="mt-3 space-y-1.5 rounded-xl border border-slate-800 bg-slate-950 p-3.5 font-mono text-[12px]">
                <TestLine
                  pass={false}
                  label={
                    isCaseA
                      ? `${regEvidence.failVersion} · defect config (T4 1.15)`
                      : `${regEvidence.failVersion} · live override (adj 0.95)`
                  }
                  expression={`${formatMoney(regEvidence.failCharged, currency)} != ${formatMoney(regEvidence.expected, currency)}`}
                />
                <TestLine
                  pass
                  label={
                    isCaseA
                      ? `${regEvidence.passVersion} · hotfix (T4 1.225)`
                      : `${regEvidence.passVersion} · rollback (adj 1.00)`
                  }
                  expression={`${formatMoney(regEvidence.passCharged, currency)} == ${formatMoney(regEvidence.expected, currency)}`}
                />
                <p className="!mt-2.5 border-t border-slate-800 pt-2 font-sans text-[11px] leading-relaxed text-slate-400">
                  {isCaseA
                    ? `Regression test on Policy ${regEvidence.policy}: fails on v2.4, passes on v2.4.3.`
                    : `Evidence check on Policy ${regEvidence.policy}: all 8 policies were charged ${formatMoney(9500, currency)} against ${formatMoney(10000, currency)} expected; the rollback restores parity.`}
                </p>
              </div>
            </ChainStep>
          </ol>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between gap-3 border-t border-slate-200 bg-slate-50/70 px-6 py-4">
          <p className="text-[11px] leading-relaxed text-slate-500">
            Read-only drill-down.
            <br className="hidden sm:block" /> No production writes.
          </p>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900 focus-visible:ring-offset-2"
            >
              Close
            </button>
            <button
              type="button"
              onClick={() => onOpenEvidence(incident)}
              className="inline-flex items-center gap-2 rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900 focus-visible:ring-offset-2"
            >
              Open Evidence Ledger
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </aside>
    </div>,
    document.body,
  );
}

/* -------------------------------------------------------------------------- */

function ChainStep({
  index,
  icon: Icon,
  title,
  tone,
  badge,
  children,
  isLast = false,
}: {
  index: number;
  icon: LucideIcon;
  title: string;
  tone: 'slate' | 'amber' | 'red';
  badge?: ReactNode;
  children: ReactNode;
  isLast?: boolean;
}) {
  const iconTone =
    tone === 'slate'
      ? 'border-slate-300 bg-slate-50 text-slate-600'
      : tone === 'amber'
        ? 'border-amber-300 bg-amber-50 text-amber-700'
        : 'border-red-300 bg-red-50 text-red-700';
  return (
    <li className="relative flex gap-4 pb-7 last:pb-0">
      {!isLast && (
        <span
          className="absolute bottom-0 left-[17px] top-9 w-px bg-slate-200"
          aria-hidden="true"
        />
      )}
      <div
        className={cx(
          'relative z-10 flex h-9 w-9 shrink-0 items-center justify-center rounded-full border-2',
          iconTone,
        )}
      >
        <Icon className="h-4 w-4" />
      </div>
      <div className="min-w-0 flex-1 pt-1">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1.5">
          <span className="text-[10px] font-bold uppercase tracking-[0.16em] text-slate-400">
            Step {index}
          </span>
          <h3 className="text-sm font-semibold text-slate-900">{title}</h3>
          {badge}
        </div>
        <div className="mt-2.5">{children}</div>
      </div>
    </li>
  );
}

function Fact({ label, value, mono = false }: { label: string; value: string; mono?: boolean }) {
  return (
    <div className="rounded-lg border border-slate-200 bg-slate-50/70 px-3 py-2">
      <dt className="text-[10px] font-semibold uppercase tracking-[0.12em] text-slate-400">{label}</dt>
      <dd className={cx('mt-0.5 text-[13px] font-semibold text-slate-800', mono && 'font-mono tabular-nums')}>
        {value}
      </dd>
    </div>
  );
}

function TicketRow({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div className="flex flex-col gap-0.5 px-3 py-2 sm:flex-row sm:items-baseline sm:gap-3">
      <span className="w-28 shrink-0 text-[10.5px] font-semibold uppercase tracking-[0.1em] text-slate-400">
        {label}
      </span>
      <span className="min-w-0 flex-1 text-xs leading-relaxed text-slate-700">{value}</span>
    </div>
  );
}

function TestLine({ pass, label, expression }: { pass: boolean; label: string; expression: string }) {
  return (
    <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
      <span
        className={cx(
          'inline-flex w-[42px] shrink-0 justify-center rounded px-1 py-0.5 text-[10px] font-bold ring-1 ring-inset',
          pass
            ? 'bg-emerald-500/15 text-emerald-300 ring-emerald-400/30'
            : 'bg-red-500/15 text-red-300 ring-red-400/30',
        )}
      >
        {pass ? 'PASS' : 'FAIL'}
      </span>
      <span className="text-[11.5px] text-slate-400">{label}</span>
      <span className="ml-auto flex items-center gap-1.5 whitespace-nowrap font-semibold tabular-nums">
        {!pass && <XCircle className="h-3.5 w-3.5 text-red-400" />}
        <span className={pass ? 'text-emerald-300' : 'text-red-300'}>{expression}</span>
      </span>
    </div>
  );
}
