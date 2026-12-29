import { useEffect, useRef } from 'react';
import type { ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { ArrowRight, CheckCircle2, ShieldAlert, X } from 'lucide-react';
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

  const valueTone = isCaseA ? 'text-warn' : 'text-bad';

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
      <aside className="absolute inset-y-0 right-0 flex w-full max-w-lg animate-slide-in flex-col border-l border-hairline bg-surface shadow-l4">
        {/* Header */}
        <div className="flex items-start justify-between gap-4 px-5 py-5 sm:px-6">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2.5">
              <h2
                id="cause-chain-title"
                className="font-display text-[24px] font-normal leading-[32px] tracking-[-0.02em] text-ink-strong"
              >
                Policy #{result.policy.id}
              </h2>
              <Badge tone={tone} dot>
                {incident} · Case {result.caseType}
              </Badge>
            </div>
            <p className="mt-1.5 text-xs leading-[18px] text-ink-soft">
              Issued <span className="font-mono tabular-nums">{formatIsoDateTime(result.policy.issueDate)}</span>{' '}
              · {result.policy.tier} · {RATIFIED_SPEC.tiers[result.policy.tier].label}
            </p>
          </div>
          <button
            ref={closeRef}
            type="button"
            onClick={onClose}
            aria-label="Close cause chain"
            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-card text-ink-soft transition-colors hover:bg-canvas hover:text-ink-strong"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Flat money strip */}
        <div className="grid grid-cols-3 divide-x divide-hairline border-y border-hairline">
          <div className="py-4 pl-5 pr-4 sm:pl-6">
            <p className="text-xs font-medium uppercase leading-[18px] tracking-wide text-ink-soft">Charged</p>
            <p className="mt-1.5 font-mono text-[17px] font-medium leading-6 tabular-nums text-ink-strong">
              {formatMoney(result.policy.chargedPremium, currency)}
            </p>
          </div>
          <div className="px-4 py-4">
            <p className="text-xs font-medium uppercase leading-[18px] tracking-wide text-ink-soft">Expected</p>
            <p className="mt-1.5 font-mono text-[17px] font-medium leading-6 tabular-nums text-ink-strong">
              {formatMoney(result.expectedPremium, currency)}
            </p>
          </div>
          <div className="py-4 pl-4 pr-5 sm:pr-6">
            <p className="text-xs font-medium uppercase leading-[18px] tracking-wide text-ink-soft">Variance</p>
            <p
              className={cx(
                'mt-1.5 font-mono text-[17px] font-medium leading-6 tabular-nums',
                result.variance > 0 ? 'text-bad' : result.variance < 0 ? 'text-warn' : 'text-ink-muted',
              )}
            >
              {formatMoney(result.variance, currency, { signed: true })}
            </p>
          </div>
        </div>

        {/* Body — calm connected timeline */}
        <div className="nice-scroll flex-1 overflow-y-auto px-5 py-6 sm:px-6">
          <ol className="relative space-y-7">
            <span
              className="pointer-events-none absolute bottom-2 left-[5px] top-2 w-px bg-hairline"
              aria-hidden="true"
            />

            {/* 1 — Policy */}
            <ChainStep index={1} title="Policy">
              <dl className="grid grid-cols-2 gap-x-6 gap-y-4">
                <Fact label="Policy ID" value={`#${result.policy.id}`} mono />
                <Fact
                  label="Tier"
                  value={`${result.policy.tier} · ${RATIFIED_SPEC.tiers[result.policy.tier].label.split('—')[0].trim()}`}
                />
                <Fact label="Base premium" value={formatMoney(result.policy.basePremium, currency)} mono />
                <Fact label="Issue date (UTC)" value={formatIsoDateTime(result.policy.issueDate)} mono />
              </dl>
              <p className="text-xs leading-[18px] text-ink-muted">
                Raw PAS record: only id, issue date, tier, base premium and charged premium are stored. No
                incident flag lives on the policy — the classification below is derived by replay.
              </p>
            </ChainStep>

            {/* 2 — Rule */}
            <ChainStep
              index={2}
              title="Rule"
              meta={<span className="font-mono text-xs tabular-nums text-ink-soft">{ruleId}</span>}
            >
              <p className="text-caption font-medium leading-[21px] text-ink-strong">
                {ruleTitle}
                {relevantIsTier
                  ? ` — ${ruleFactorLabel}`
                  : ' — applies to the base premium of every policy'}
              </p>
              <div className="code-block overflow-x-auto whitespace-pre">
                <div>
                  <span className="code-prompt">$</span>{' '}
                  <span className="text-white/85">expected = round(base × tierFactor × adjFactor)</span>
                </div>
                <div className="mt-1 text-white/70">
                  {'          '}= round({formatNumber(result.policy.basePremium)} ×{' '}
                  {formatFactor(ratifiedTier, 3)} × {formatFactor(ratifiedAdj, 3)}) ={' '}
                  <span className="font-medium text-white">{formatNumber(result.expectedPremium)}</span>
                </div>
              </div>
              <p className="text-xs leading-[18px] text-ink-muted">
                Source: ratified memo{' '}
                <span className="font-mono font-medium text-ink-strong">{RATIFIED_SPEC.specId}</span> (
                {RATIFIED_SPEC.approvalRef}, {RATIFIED_SPEC.approvedBy}), effective{' '}
                {formatIsoDateTime(RATIFIED_SPEC.effectiveFrom)}.
              </p>
            </ChainStep>

            {/* 3 — Live config vs ratified memo */}
            <ChainStep
              index={3}
              title="Live config vs ratified memo"
              tone={tone}
              meta={<span className={cx('text-xs font-medium leading-[18px]', valueTone)}>Mismatch</span>}
            >
              <div className="grid grid-cols-1 gap-x-6 gap-y-4 sm:grid-cols-2">
                <div>
                  <p className="border-b border-hairline pb-2 text-xs font-medium uppercase leading-[18px] tracking-wide text-ink-soft">
                    Ratified memo
                  </p>
                  <dl className="mt-2.5 space-y-2">
                    <div className="flex items-baseline justify-between gap-3">
                      <dt className="text-xs leading-[18px] text-ink-muted">{memoRelevantLabel}</dt>
                      <dd className="whitespace-nowrap font-mono text-caption font-medium tabular-nums text-ink-strong">
                        {formatFactor(memoRelevantValue, 3)}
                      </dd>
                    </div>
                    <div className="flex items-baseline justify-between gap-3">
                      <dt className="text-xs leading-[18px] text-ink-muted">{memoOtherLabel}</dt>
                      <dd className="whitespace-nowrap font-mono text-xs tabular-nums text-ink-muted">
                        {formatFactor(memoOtherValue, 3)}
                      </dd>
                    </div>
                  </dl>
                </div>
                <div>
                  <p className="flex items-baseline justify-between gap-2 border-b border-hairline pb-2 text-xs font-medium uppercase leading-[18px] tracking-wide text-ink-soft">
                    <span>Live on issue date</span>
                    <span className="font-mono normal-case tracking-normal text-ink-muted">
                      {result.liveVersion}
                    </span>
                  </p>
                  <dl className="mt-2.5 space-y-2">
                    <div className="flex items-baseline justify-between gap-3">
                      <dt className="text-xs leading-[18px] text-ink-muted">{memoRelevantLabel}</dt>
                      <dd className={cx('whitespace-nowrap font-mono text-caption font-medium tabular-nums', valueTone)}>
                        {formatFactor(liveRelevantValue, 3)}
                      </dd>
                    </div>
                    <div className="flex items-baseline justify-between gap-3">
                      <dt className="text-xs leading-[18px] text-ink-muted">{memoOtherLabel}</dt>
                      <dd className="whitespace-nowrap font-mono text-xs tabular-nums text-ink-muted">
                        {formatFactor(liveOtherValue, 3)}
                      </dd>
                    </div>
                  </dl>
                </div>
              </div>
              <p className="text-xs leading-[18px] text-ink-muted">
                <span className="font-medium text-ink-strong">Delta:</span>{' '}
                {relevantIsTier ? ruleFactorLabel : 'Adjustment factor'}{' '}
                <span className="font-mono tabular-nums text-ink-strong">
                  {formatFactor(memoRelevantValue, 3)}
                </span>{' '}
                →{' '}
                <span className="font-mono tabular-nums text-ink-strong">
                  {formatFactor(liveRelevantValue, 3)}
                </span>{' '}
                (<span className="tabular-nums">{deltaText}</span>), introduced by{' '}
                <span className="font-mono font-medium text-ink-strong">{result.linkedChangeId}</span> and
                still live when the policy was issued.
              </p>
              {showAttributionNote && (
                <p className="text-xs leading-[18px] text-ink-muted">
                  <span className="font-medium text-ink-strong">Attribution note:</span> latest applied version
                  on the issue date was{' '}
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
              title="Change ticket & actor"
              tone={tone}
              meta={
                <span
                  className={cx(
                    'text-xs font-medium leading-[18px]',
                    isCaseA ? 'text-good' : 'text-bad',
                  )}
                >
                  {isCaseA ? 'Ticket approved' : 'Missing ticket'}
                </span>
              }
            >
              <dl className="divide-y divide-hairline border-y border-hairline">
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
                  value={<span className="font-mono tabular-nums">{change ? formatIsoDateTime(change.effectiveAt) : '—'}</span>}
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
                    <span className="font-mono tabular-nums">
                      {relevantIsTier ? 'tier4Factor' : 'adjFactor'}{' '}
                      {formatFactor(memoRelevantValue, relevantIsTier ? 3 : 2)} →{' '}
                      {formatFactor(liveRelevantValue, relevantIsTier ? 3 : 2)}
                    </span>
                  }
                />
              </dl>

              <p className="flex items-start gap-2 text-xs leading-[18px] text-ink-muted">
                {isCaseA ? (
                  <CheckCircle2 className={cx('mt-0.5 h-3.5 w-3.5 shrink-0', valueTone)} aria-hidden="true" />
                ) : (
                  <ShieldAlert className={cx('mt-0.5 h-3.5 w-3.5 shrink-0', valueTone)} aria-hidden="true" />
                )}
                <span>
                  <span className="font-medium text-ink-strong">
                    {isCaseA ? CASE_A_LABEL : CASE_B_LABEL}.
                  </span>{' '}
                  {isCaseA
                    ? `Valid approval trail with incorrect math — ${ROUTE_A}. The defect is in the deployed value, not the authorization.`
                    : `No change ticket or CAB approval exists. Missing evidence is treated as a control gap and routed via ${ROUTE_B}; no malicious intent is asserted.`}
                </span>
              </p>

              {evidenceIds.length > 0 && (
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
                  <span className="text-xs font-medium uppercase leading-[18px] tracking-wide text-ink-soft">
                    Evidence
                  </span>
                  {evidenceIds.map((id) => (
                    <button
                      key={id}
                      type="button"
                      onClick={() => onOpenEvidence(incident)}
                      className="font-mono text-xs font-medium tabular-nums text-ink-strong underline decoration-hairline-strong underline-offset-[3px] transition-colors hover:decoration-ink-strong"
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
              title="Missing test"
              tone={tone}
              meta={<span className={cx('text-xs font-medium leading-[18px]', valueTone)}>Control gap</span>}
            >
              {isCaseA ? (
                <p className="text-xs leading-[18px] text-ink-muted">
                  Jenkins Build #412 passed on v2.4 because no test asserted the Tier-4 boundary. Nothing pinned
                  Policy 1042 to its ratified premium of {formatMoney(19600, currency)}, so the superseded draft
                  value shipped silently.
                </p>
              ) : (
                <p className="text-xs leading-[18px] text-ink-muted">
                  No pipeline test or admission policy covers direct cluster writes. The ConfigMap override
                  bypassed CI/CD and CAB review entirely, so no automated check compared the live adjustment
                  factor with the ratified 1.00.
                </p>
              )}

              <div className="divide-y divide-hairline border-y border-hairline">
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
              </div>
              <p className="text-xs leading-[18px] text-ink-muted">
                {isCaseA
                  ? `Regression test on Policy ${regEvidence.policy}: fails on v2.4, passes on v2.4.3.`
                  : `Evidence check on Policy ${regEvidence.policy}: all 8 policies were charged ${formatMoney(9500, currency)} against ${formatMoney(10000, currency)} expected; the rollback restores parity.`}
              </p>
            </ChainStep>
          </ol>
        </div>

        {/* Pinned footer actions */}
        <div className="flex flex-col gap-3 border-t border-hairline px-5 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <p className="text-xs leading-[18px] text-ink-soft">Read-only drill-down · no production writes</p>
          <div className="flex items-center gap-2">
            <button type="button" onClick={onClose} className="btn-outline">
              Close
            </button>
            <button
              type="button"
              onClick={() => onOpenEvidence(incident)}
              className="btn-dark"
            >
              Open Evidence Ledger
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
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
  title,
  tone = 'slate',
  meta,
  children,
}: {
  index: number;
  title: string;
  tone?: 'slate' | 'amber' | 'red';
  meta?: ReactNode;
  children: ReactNode;
}) {
  const dotTone =
    tone === 'slate'
      ? 'border-ink-soft'
      : tone === 'amber'
        ? 'border-warn'
        : 'border-bad';
  return (
    <li className="relative pl-7">
      <span
        className={cx(
          'absolute left-0 top-[6px] h-[11px] w-[11px] rounded-full border-2 bg-surface',
          dotTone,
        )}
        aria-hidden="true"
      />
      <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-1">
        <span className="text-xs font-medium uppercase leading-[18px] tracking-wide text-ink-soft">
          Step {index}
        </span>
        <h3 className="text-body-strong font-medium leading-6 text-ink-strong">{title}</h3>
        {meta}
      </div>
      <div className="mt-3 space-y-3">{children}</div>
    </li>
  );
}

function Fact({ label, value, mono = false }: { label: string; value: string; mono?: boolean }) {
  return (
    <div>
      <dt className="text-xs font-medium uppercase leading-[18px] tracking-wide text-ink-soft">{label}</dt>
      <dd
        className={cx(
          'mt-1 text-small font-medium leading-[19.5px] text-ink-strong',
          mono && 'font-mono tabular-nums',
        )}
      >
        {value}
      </dd>
    </div>
  );
}

function TicketRow({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div className="flex flex-col gap-0.5 py-2.5 sm:flex-row sm:items-baseline sm:gap-3">
      <dt className="w-28 shrink-0 text-xs font-medium uppercase leading-[18px] tracking-wide text-ink-soft">
        {label}
      </dt>
      <dd className="min-w-0 flex-1 text-xs leading-[18px] text-ink">{value}</dd>
    </div>
  );
}

function TestLine({ pass, label, expression }: { pass: boolean; label: string; expression: string }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 py-2.5">
      <div className="flex min-w-0 flex-wrap items-center gap-x-2.5 gap-y-0.5">
        <span
          className={cx(
            'font-mono text-xs font-medium leading-[18px]',
            pass ? 'text-good' : 'text-bad',
          )}
        >
          {pass ? 'PASS' : 'FAIL'}
        </span>
        <span className="text-xs leading-[18px] text-ink-muted">{label}</span>
      </div>
      <span
        className={cx(
          'whitespace-nowrap font-mono text-xs font-medium leading-[18px] tabular-nums',
          pass ? 'text-good' : 'text-bad',
        )}
      >
        {expression}
      </span>
    </div>
  );
}
