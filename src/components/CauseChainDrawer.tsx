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
        className="absolute inset-0 animate-fade-in bg-[#0b0f18]/45 backdrop-blur-[3px]"
        onClick={onClose}
        aria-hidden="true"
      />
      <aside className="absolute inset-y-0 right-0 flex w-full max-w-[600px] animate-slide-in flex-col border-l border-hairline bg-surface shadow-[0_24px_72px_rgba(0,0,0,0.25)]">
        {/* Header */}
        <div className="flex items-start justify-between gap-4 border-b border-hairline px-5 py-5 sm:px-7 sm:py-6">
          <div className="min-w-0">
            <p className="text-[11px] font-medium uppercase leading-4 text-ink-soft">Cause chain</p>
            <div className="mt-2 flex flex-wrap items-center gap-2.5">
              <h2
                id="cause-chain-title"
                className="font-display text-[28px] font-normal leading-none tracking-[-0.02em] text-ink-strong"
              >
                Policy {result.policy.id}
              </h2>
              <Badge tone={tone} dot>
                {incident} · Case {result.caseType}
              </Badge>
              <Badge tone="slate">{result.policy.tier}</Badge>
            </div>
            <p className="mt-2.5 text-micro leading-[18px] text-ink-muted">
              Issued {formatIsoDateTime(result.policy.issueDate)} · {RATIFIED_SPEC.tiers[result.policy.tier].label}
            </p>
          </div>
          <button
            ref={closeRef}
            type="button"
            onClick={onClose}
            aria-label="Close cause chain"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-hairline bg-white text-ink-muted transition-colors hover:border-pill-border hover:text-ink-strong"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Money strip */}
        <div className="grid grid-cols-3 divide-x divide-hairline border-b border-hairline bg-canvas">
          <div className="py-4 pl-5 pr-4 sm:pl-7">
            <p className="text-[10.5px] font-medium uppercase leading-4 text-ink-soft">Charged</p>
            <p className="mt-1.5 font-mono text-[17px] font-medium leading-6 tabular-nums text-ink-strong">
              {formatMoney(result.policy.chargedPremium, currency)}
            </p>
          </div>
          <div className="px-4 py-4">
            <p className="text-[10.5px] font-medium uppercase leading-4 text-ink-soft">
              Expected (ratified)
            </p>
            <p className="mt-1.5 font-mono text-[17px] font-medium leading-6 tabular-nums text-ink-strong">
              {formatMoney(result.expectedPremium, currency)}
            </p>
          </div>
          <div className="py-4 pl-4 pr-5 sm:pr-7">
            <p className="text-[10.5px] font-medium uppercase leading-4 text-ink-soft">Variance</p>
            <p
              className={cx(
                'mt-1.5 font-mono text-[17px] font-medium leading-6 tabular-nums',
                result.variance > 0 ? 'text-bad' : result.variance < 0 ? 'text-warn' : 'text-ink-muted',
              )}
            >
              {formatMoney(result.variance, currency, { signed: true })}
              <span className="ml-1.5 font-sans text-[11px] font-medium text-ink-soft">
                {result.direction === 'shortfall' ? 'shortfall' : result.direction === 'overcharge' ? 'overcharge' : ''}
              </span>
            </p>
          </div>
        </div>

        {/* Body */}
        <div className="nice-scroll flex-1 overflow-y-auto px-5 py-6 sm:px-7 sm:py-7">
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
              <p className="mt-3 text-micro leading-[18px] text-ink-muted">
                Raw PAS record: only id, issue date, tier, base premium and charged premium are stored. No
                incident flag lives on the policy — the classification below is derived by replay.
              </p>
            </ChainStep>

            {/* 2 — Rule */}
            <ChainStep index={2} icon={BookOpen} title="Rule" tone="slate" badge={<Badge tone="slate">{ruleId}</Badge>}>
              <p className="text-caption font-medium leading-[21px] text-ink-strong">
                {ruleTitle}
                {relevantIsTier
                  ? ` — ${ruleFactorLabel}`
                  : ' — applies to the base premium of every policy'}
              </p>
              <div className="code-block mt-3 overflow-x-auto whitespace-pre">
                <div>
                  <span className="code-prompt">$</span>{' '}
                  <span className="text-white/85">expected = round(base × tierFactor × adjFactor)</span>
                </div>
                <div className="mt-1 text-white/70">
                  {'          '}= round({formatNumber(result.policy.basePremium)} ×{' '}
                  {formatFactor(ratifiedTier, 3)} × {formatFactor(ratifiedAdj, 3)}) ={' '}
                  <span className="font-medium text-white">
                    {formatNumber(result.expectedPremium)}
                  </span>
                </div>
              </div>
              <p className="mt-3 text-micro leading-[18px] text-ink-muted">
                Source: ratified memo{' '}
                <span className="font-mono font-medium text-ink-strong">{RATIFIED_SPEC.specId}</span>{' '}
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
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="overflow-hidden rounded-card border border-good-border bg-white">
                  <div className="bg-good-tint px-3.5 py-2 text-[10.5px] font-medium uppercase leading-4 text-good">
                    Ratified memo
                  </div>
                  <div className="space-y-2.5 px-3.5 py-3">
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="text-[11px] leading-[15px] text-ink-muted">{memoRelevantLabel}</span>
                      <span className="font-mono text-caption font-medium tabular-nums text-ink-strong">
                        {formatFactor(memoRelevantValue, 3)}
                      </span>
                    </div>
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="text-[11px] leading-[15px] text-ink-muted">{memoOtherLabel}</span>
                      <span className="font-mono text-small tabular-nums text-ink-muted">
                        {formatFactor(memoOtherValue, 3)}
                      </span>
                    </div>
                  </div>
                </div>
                <div className="overflow-hidden rounded-card border border-bad-border bg-white">
                  <div className="flex items-center justify-between gap-2 bg-bad-tint px-3.5 py-2">
                    <span className="text-[10.5px] font-medium uppercase leading-4 text-bad">
                      Live on issue date
                    </span>
                    <span className="font-mono text-[10.5px] font-medium leading-4 text-bad">
                      {result.liveVersion}
                    </span>
                  </div>
                  <div className="space-y-2.5 px-3.5 py-3">
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="text-[11px] leading-[15px] text-ink-muted">{memoRelevantLabel}</span>
                      <span className="font-mono text-caption font-medium tabular-nums text-bad">
                        {formatFactor(liveRelevantValue, 3)}
                      </span>
                    </div>
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="text-[11px] leading-[15px] text-ink-muted">{memoOtherLabel}</span>
                      <span className="font-mono text-small tabular-nums text-ink-muted">
                        {formatFactor(liveOtherValue, 3)}
                      </span>
                    </div>
                  </div>
                </div>
              </div>
              <p className="mt-3.5 text-micro leading-[18px] text-ink-muted">
                <span className="font-medium text-ink-strong">Delta:</span>{' '}
                {relevantIsTier ? ruleFactorLabel : 'Adjustment factor'}{' '}
                <span className="font-mono text-ink-strong">{formatFactor(memoRelevantValue, 3)}</span> →{' '}
                <span className="font-mono text-ink-strong">{formatFactor(liveRelevantValue, 3)}</span> ({deltaText}), introduced
                by <span className="font-mono font-medium text-ink-strong">{result.linkedChangeId}</span> and still live when
                the policy was issued.
              </p>
              {showAttributionNote && (
                <p className="mt-3 rounded-card border border-hairline bg-canvas px-3.5 py-2.5 text-micro leading-[18px] text-ink-muted">
                  Latest applied version on the issue date was{' '}
                  <span className="font-mono font-medium text-ink-strong">{result.liveVersion}</span> (
                  <span className="font-mono">{result.liveChangeId}</span>), which touched no premium factor.
                  Causal attribution therefore stays with{' '}
                  <span className="font-mono font-medium text-ink-strong">{result.linkedChangeId}</span>.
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
              <div className="divide-y divide-hairline overflow-hidden rounded-card border border-hairline">
                <TicketRow
                  label="Change"
                  value={
                    <span>
                      <span className="font-mono font-medium text-ink-strong">{change?.id ?? 'Unattributed'}</span>
                      {change && <span className="text-ink-soft"> · {change.version}</span>}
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
                      {change?.actorVia && <span className="text-ink-soft"> via {change.actorVia}</span>}
                    </span>
                  }
                />
                <TicketRow
                  label="Approval"
                  value={
                    isCaseA ? (
                      <span>
                        <span className="font-mono font-medium text-good">{change?.approvalRef}</span>
                        <span className="text-ink-soft"> · Approved by {change?.approvedBy ?? 'CAB'}</span>
                      </span>
                    ) : (
                      <span className="font-medium text-bad">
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
                  'mt-3.5 flex items-start gap-2.5 rounded-card border px-3.5 py-3 text-micro leading-[18px]',
                  isCaseA
                    ? 'border-warn-border bg-warn-tint text-warn'
                    : 'border-bad-border bg-bad-tint text-bad',
                )}
              >
                {isCaseA ? (
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
                ) : (
                  <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />
                )}
                <span>
                  <span className="font-medium">{isCaseA ? CASE_A_LABEL : CASE_B_LABEL}.</span>{' '}
                  {isCaseA
                    ? `Valid approval trail with incorrect math — ${ROUTE_A}. The defect is in the deployed value, not the authorization.`
                    : `No change ticket or CAB approval exists. Missing evidence is treated as a control gap and routed via ${ROUTE_B}; no malicious intent is asserted.`}
                </span>
              </div>

              {evidenceIds.length > 0 && (
                <div className="mt-3.5 flex flex-wrap items-center gap-1.5">
                  <span className="mr-1 text-[10.5px] font-medium uppercase leading-4 text-ink-soft">
                    Evidence
                  </span>
                  {evidenceIds.map((id) => (
                    <button
                      key={id}
                      type="button"
                      onClick={() => onOpenEvidence(incident)}
                      className="rounded-pill border border-hairline bg-white px-2.5 py-1 font-mono text-[11px] font-medium leading-4 text-ink-strong transition-colors hover:border-pill-border hover:bg-canvas"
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
                <p className="text-small leading-[19.5px] text-ink-muted">
                  Jenkins Build #412 passed on v2.4 because no test asserted the Tier-4 boundary. Nothing pinned
                  Policy 1042 to its ratified premium of {formatMoney(19600, currency)}, so the superseded draft
                  value shipped silently.
                </p>
              ) : (
                <p className="text-small leading-[19.5px] text-ink-muted">
                  No pipeline test or admission policy covers direct cluster writes. The ConfigMap override
                  bypassed CI/CD and CAB review entirely, so no automated check compared the live adjustment
                  factor with the ratified 1.00.
                </p>
              )}

              <div className="code-block mt-3.5 space-y-1.5">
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
                <p className="!mt-3 border-t border-dashed border-white/[0.12] pt-2.5 font-sans text-[11px] leading-[17px] code-muted">
                  {isCaseA
                    ? `Regression test on Policy ${regEvidence.policy}: fails on v2.4, passes on v2.4.3.`
                    : `Evidence check on Policy ${regEvidence.policy}: all 8 policies were charged ${formatMoney(9500, currency)} against ${formatMoney(10000, currency)} expected; the rollback restores parity.`}
                </p>
              </div>
            </ChainStep>
          </ol>
        </div>

        {/* Footer */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-hairline bg-canvas/70 px-5 py-4 sm:px-7">
          <p className="text-[11px] leading-4 text-ink-soft">
            Read-only drill-down.
            <br className="hidden sm:block" /> No production writes.
          </p>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="inline-flex h-10 items-center rounded-pill border border-hairline bg-white px-4 text-micro font-medium text-ink-strong transition-colors hover:border-pill-border hover:bg-canvas"
            >
              Close
            </button>
            <button
              type="button"
              onClick={() => onOpenEvidence(incident)}
              className="inline-flex h-10 items-center gap-1.5 rounded-card bg-button-dark px-4 text-micro font-medium text-white transition-colors hover:bg-[#26272c]"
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
      ? 'border-hairline bg-canvas text-ink-muted'
      : tone === 'amber'
        ? 'border-warn-border bg-warn-tint text-warn'
        : 'border-bad-border bg-bad-tint text-bad';
  return (
    <li className="relative flex gap-4 pb-8 last:pb-0">
      {!isLast && (
        <span
          className="absolute bottom-0 left-[19.5px] top-11 w-px bg-hairline"
          aria-hidden="true"
        />
      )}
      <div
        className={cx(
          'relative z-10 flex h-10 w-10 shrink-0 items-center justify-center rounded-full border',
          iconTone,
        )}
      >
        <Icon className="h-4 w-4" strokeWidth={1.8} />
      </div>
      <div className="min-w-0 flex-1 pt-0.5">
        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1.5">
          <span className="text-[10.5px] font-medium uppercase leading-4 text-ink-soft">
            Step {index}
          </span>
          <h3 className="text-body-strong font-medium text-ink-strong">{title}</h3>
          {badge}
        </div>
        <div className="mt-3">{children}</div>
      </div>
    </li>
  );
}

function Fact({ label, value, mono = false }: { label: string; value: string; mono?: boolean }) {
  return (
    <div className="rounded-card border border-hairline bg-canvas/70 px-3.5 py-2.5">
      <dt className="text-[10.5px] font-medium uppercase leading-4 text-ink-soft">{label}</dt>
      <dd className={cx('mt-1 text-small font-medium text-ink-strong', mono && 'font-mono tabular-nums')}>
        {value}
      </dd>
    </div>
  );
}

function TicketRow({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div className="flex flex-col gap-0.5 px-3.5 py-2.5 sm:flex-row sm:items-baseline sm:gap-3">
      <span className="w-28 shrink-0 text-[10.5px] font-medium uppercase leading-4 text-ink-soft">
        {label}
      </span>
      <span className="min-w-0 flex-1 text-micro leading-[18px] text-ink">{value}</span>
    </div>
  );
}

function TestLine({ pass, label, expression }: { pass: boolean; label: string; expression: string }) {
  return (
    <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
      <span
        className={cx(
          'inline-flex h-[22px] w-[44px] shrink-0 items-center justify-center rounded-[6px] px-1 text-[10px] font-medium leading-none',
          pass ? 'bg-good-dark/15 text-good-dark' : 'bg-bad-dark/15 text-bad-dark',
        )}
      >
        {pass ? 'PASS' : 'FAIL'}
      </span>
      <span className="code-muted text-[11.5px] leading-4">{label}</span>
      <span className="ml-auto flex items-center gap-1.5 whitespace-nowrap font-medium tabular-nums">
        {!pass && <XCircle className="h-3.5 w-3.5 text-bad-dark" />}
        <span className={pass ? 'code-good' : 'code-bad'}>{expression}</span>
      </span>
    </div>
  );
}
