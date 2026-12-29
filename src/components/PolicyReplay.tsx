import { useCallback, useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import {
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Clock,
  Search,
  ShieldAlert,
  X,
} from 'lucide-react';
import type { ReconciliationCheck } from '../engine';
import type {
  Currency,
  IncidentCode,
  IncidentSummary,
  ReplayPolicyResult,
  ReplayResult,
} from '../engine';
import type { DecisionAction, DecisionRecord, DecisionsState } from '../audit';
import { SECURITY_DISCLAIMER } from '../evidence';
import {
  formatIsoDate,
  formatMoney,
  formatNumber,
  formatUtcTimestamp,
} from '../format';
import CauseChainDrawer from './CauseChainDrawer';
import { Badge, Card, SectionHeading, cx } from './ui';

interface PolicyReplayProps {
  replay: ReplayResult;
  reconciliation: { passed: boolean; checks: ReconciliationCheck[] };
  currency: Currency;
  decisions: DecisionsState;
  decisionLog: DecisionRecord[];
  onDecision: (incident: IncidentCode, action: DecisionAction) => void;
  onOpenEvidence: (incident: IncidentCode) => void;
}

type FilterId = 'ALL' | 'INC-A' | 'INC-B' | 'CLEAN';

const ACTION_LABEL: Record<DecisionAction, string> = {
  Approved: 'Approved',
  Rejected: 'Rejected',
  'Evidence Requested': 'Evidence requested',
};

const ACTION_TONE: Record<DecisionAction, string> = {
  Approved: 'text-good',
  Rejected: 'text-bad',
  'Evidence Requested': 'text-warn',
};

export default function PolicyReplay({
  replay,
  reconciliation,
  currency,
  decisions,
  decisionLog,
  onDecision,
  onOpenEvidence,
}: PolicyReplayProps) {
  const [filter, setFilter] = useState<FilterId>('ALL');
  const [query, setQuery] = useState('');
  const [selectedPolicyId, setSelectedPolicyId] = useState<number | null>(null);
  const [logOpen, setLogOpen] = useState(false);

  const kpis = replay.kpis;
  const trimmedQuery = query.trim();

  const filtered = useMemo(() => {
    return replay.results.filter((r) => {
      if (filter === 'INC-A' && r.classification !== 'INC-A') return false;
      if (filter === 'INC-B' && r.classification !== 'INC-B') return false;
      if (filter === 'CLEAN' && r.classification !== 'Clean') return false;
      if (trimmedQuery !== '' && !String(r.policy.id).includes(trimmedQuery.replace(/^#/, ''))) {
        return false;
      }
      return true;
    });
  }, [replay.results, filter, trimmedQuery]);

  const visibleVariance = useMemo(
    () => filtered.reduce((sum, r) => sum + r.variance, 0),
    [filtered],
  );

  const selectedResult = useMemo(
    () => replay.results.find((r) => r.policy.id === selectedPolicyId) ?? null,
    [replay.results, selectedPolicyId],
  );

  const closeDrawer = useCallback(() => setSelectedPolicyId(null), []);
  const openDrawer = useCallback((id: number) => setSelectedPolicyId(id), []);
  const openEvidenceFromDrawer = useCallback(
    (incident: IncidentCode) => {
      setSelectedPolicyId(null);
      onOpenEvidence(incident);
    },
    [onOpenEvidence],
  );

  const filters: { id: FilterId; label: string; count: number }[] = [
    { id: 'ALL', label: 'All', count: kpis.total },
    { id: 'INC-A', label: 'INC-A', count: kpis.incACount },
    { id: 'INC-B', label: 'INC-B', count: kpis.incBCount },
    { id: 'CLEAN', label: 'Clean', count: kpis.clean },
  ];

  return (
    <div className="animate-fade-up space-y-8">
      <SectionHeading
        eyebrow="Tab 02 · Live 100-Policy Replay & Human Review"
        title="Every premium re-priced. Every finding traced. Every action human."
        description="The deterministic engine replays 100 raw synthetic policies against the ratified spec and the change log. Flags are never stored on policies — each variance is linked to the production change that caused it, then queued for a timestamped human decision."
        right={
          <p
            className="flex items-center gap-2 text-xs leading-[18px] text-ink-muted"
            title={reconciliation.checks
              .map((c) => `${c.passed ? 'PASS' : 'FAIL'} ${c.label}: ${c.actual} (expected ${c.expected})`)
              .join('\n')}
          >
            <CheckCircle2
              className={cx('h-4 w-4 shrink-0', reconciliation.passed ? 'text-good' : 'text-bad')}
              aria-hidden="true"
            />
            <span className="tabular-nums">
              {reconciliation.passed
                ? `Reconciled · 100 / 45 / 55 · ${formatMoney(kpis.totalExposure, currency)}`
                : 'Reconciliation failed — inspect engine'}
            </span>
          </p>
        }
      />

      {/* Band 1 — flat KPI summary strip */}
      <Card className="overflow-hidden">
        <div className="grid grid-cols-2 gap-px bg-hairline lg:grid-cols-4">
          <KpiCell
            label="Policies Replayed"
            value={formatNumber(kpis.total)}
            sub="Policy IDs 1001–1100"
            footnote="5 raw inputs per policy · 8 changes replayed"
          />
          <KpiCell
            label="Flagged Policies"
            value={formatNumber(kpis.flagged)}
            sub="Non-zero variance vs the ratified spec"
            footnote={`INC-A ${formatNumber(kpis.incACount)} · INC-B ${formatNumber(kpis.incBCount)}`}
          />
          <KpiCell
            label="Total Exposure"
            value={formatMoney(kpis.totalExposure, currency)}
            sub="Potential undercharge shortfall (expected − charged)"
            footnote={`INC-A ${formatMoney(kpis.incAExposure, currency)} + INC-B ${formatMoney(kpis.incBExposure, currency)}`}
          />
          <KpiCell
            label="Clean Policies"
            value={formatNumber(kpis.clean)}
            sub="Zero variance · zero false positives"
            footnote={`Decoy CHG-2404 cleared at ${formatMoney(0, currency)} · 10 non-Tier-4 controls clean`}
          />
        </div>
      </Card>

      {/* Band 2 — incident review cards */}
      <div className="grid grid-cols-1 items-stretch gap-6 lg:grid-cols-2">
        {replay.incidents.map((incident) => (
          <IncidentCard
            key={incident.code}
            incident={incident}
            currency={currency}
            decision={decisions[incident.code]}
            lastEntry={decisionLog.find((entry) => entry.incident === incident.code)}
            onDecision={onDecision}
          />
        ))}
      </div>

      {/* Band 3 — decision log, collapsed by default */}
      <Card className="overflow-hidden">
        <button
          type="button"
          onClick={() => setLogOpen((v) => !v)}
          aria-expanded={logOpen}
          aria-controls="decision-log-panel"
          className="flex w-full items-center justify-between gap-3 rounded-panel px-4 py-3.5 text-left sm:px-6"
        >
          <span className="flex items-center gap-2 text-caption font-medium text-ink-strong">
            <Clock className="h-4 w-4 text-ink-soft" aria-hidden="true" />
            Decision log
            <span className="font-mono font-normal tabular-nums text-ink-soft">({decisionLog.length})</span>
          </span>
          <ChevronDown
            className={cx('h-4 w-4 text-ink-soft transition-transform', logOpen && 'rotate-180')}
            aria-hidden="true"
          />
        </button>

        {logOpen && (
          <div id="decision-log-panel" className="border-t border-hairline px-4 py-4 sm:px-6">
            {decisionLog.length === 0 ? (
              <p className="max-w-2xl text-xs leading-[18px] text-ink-muted">
                No human decisions recorded yet. Use Approve, Reject, or Request Evidence on an incident card.
                Every action is timestamped (UTC), written to this log in memory, and included in the
                downloadable audit pack. No production system is touched.
              </p>
            ) : (
              <ol className="nice-scroll max-h-[320px] divide-y divide-hairline overflow-y-auto">
                {decisionLog.map((entry) => (
                  <li
                    key={entry.id}
                    className="flex flex-col gap-1.5 py-3 first:pt-0 last:pb-0 sm:flex-row sm:items-start sm:gap-5"
                  >
                    <span className="flex shrink-0 items-center gap-1.5 whitespace-nowrap font-mono text-xs leading-[18px] tabular-nums text-ink-soft sm:w-[190px]">
                      {formatUtcTimestamp(new Date(entry.timestamp))}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs leading-[18px]">
                        <span className="font-medium text-ink-strong">{entry.incident}</span>
                        <span className="text-ink-soft" aria-hidden="true">
                          ·
                        </span>
                        <span className={cx('font-medium', ACTION_TONE[entry.action])}>
                          {ACTION_LABEL[entry.action]}
                        </span>
                        <span className="font-mono tabular-nums text-ink-soft">{entry.id}</span>
                      </p>
                      <p className="mt-1 text-xs leading-[18px] text-ink-muted">{entry.note}</p>
                    </div>
                  </li>
                ))}
              </ol>
            )}
          </div>
        )}
      </Card>

      {/* Band 4 — filter toolbar + policy table */}
      <Card className="overflow-hidden">
        <div className="flex flex-col gap-3 border-b border-hairline px-4 py-3 sm:px-6 lg:flex-row lg:items-center lg:justify-between lg:gap-6 lg:py-0">
          <div
            className="no-scrollbar flex items-center gap-6 overflow-x-auto lg:h-12"
            role="group"
            aria-label="Filter policies by classification"
          >
            {filters.map((f) => {
              const active = filter === f.id;
              return (
                <button
                  key={f.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setFilter(f.id)}
                  className={cx(
                    'relative inline-flex h-9 shrink-0 items-center gap-1.5 whitespace-nowrap text-caption font-medium transition-colors lg:h-12',
                    active ? 'text-ink-strong' : 'text-ink-soft hover:text-ink-strong',
                  )}
                >
                  {f.label}
                  <span
                    className={cx(
                      'font-mono text-xs tabular-nums',
                      active ? 'text-ink-muted' : 'text-ink-soft',
                    )}
                  >
                    {formatNumber(f.count)}
                  </span>
                  {active && (
                    <span
                      className="absolute inset-x-0 bottom-0 h-[2px] rounded-full bg-ink-strong"
                      aria-hidden="true"
                    />
                  )}
                </button>
              );
            })}
          </div>
          <label className="relative block w-full shrink-0 lg:w-[230px]">
            <span className="sr-only">Search by policy ID</span>
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-soft"
              aria-hidden="true"
            />
            <input
              type="text"
              inputMode="numeric"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search policy ID…"
              className="field h-9 w-full py-0 pl-9 pr-3 text-small"
            />
          </label>
        </div>

        <div className="nice-scroll max-h-[600px] overflow-auto">
          <table className="w-full min-w-[820px] border-collapse text-left">
            <thead className="sticky top-0 z-10 bg-canvas/95 backdrop-blur">
              <tr>
                <Th>Policy ID</Th>
                <Th>Issue Date</Th>
                <Th>Tier</Th>
                <Th align="right">Charged</Th>
                <Th align="right">Expected</Th>
                <Th align="right">Variance</Th>
                <Th>Change ID</Th>
                <Th align="right">
                  <span className="sr-only">Cause chain</span>
                </Th>
              </tr>
            </thead>
            <tbody className="divide-y divide-hairline">
              {filtered.map((r) => (
                <PolicyRow
                  key={r.policy.id}
                  result={r}
                  currency={currency}
                  selected={selectedPolicyId === r.policy.id}
                  onOpen={openDrawer}
                />
              ))}
              {filtered.length === 0 && (
                <tr>
                  <td colSpan={8} className="px-6 py-14 text-center">
                    <p className="text-caption font-medium text-ink-strong">No policies match this view</p>
                    <p className="mt-1 text-xs text-ink-soft">
                      Try another filter or clear the policy ID search.
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        setFilter('ALL');
                        setQuery('');
                      }}
                      className="btn-outline btn-compact mt-4"
                    >
                      Reset filters
                    </button>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        <div className="flex flex-col gap-1.5 border-t border-hairline px-4 py-3.5 text-xs leading-[18px] text-ink-muted sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <p>
            Showing{' '}
            <span className="font-medium tabular-nums text-ink-strong">{formatNumber(filtered.length)}</span> of{' '}
            <span className="font-medium tabular-nums text-ink-strong">{formatNumber(kpis.total)}</span>{' '}
            policies
            {trimmedQuery !== '' && (
              <>
                {' '}
                matching “<span className="font-medium text-ink-strong">{trimmedQuery}</span>”
              </>
            )}
            <span className="mx-2 text-pill-border">·</span>
            Variance = expected − charged
          </p>
          <p className="flex items-center gap-2 whitespace-nowrap">
            <span className="text-ink-soft">Visible variance</span>
            <span
              className={cx(
                'font-mono text-caption font-medium tabular-nums',
                visibleVariance > 0 ? 'text-bad' : 'text-ink-strong',
              )}
            >
              {formatMoney(visibleVariance, currency, { signed: visibleVariance > 0 })}
            </span>
          </p>
        </div>
      </Card>

      <CauseChainDrawer
        result={selectedResult}
        currency={currency}
        onClose={closeDrawer}
        onOpenEvidence={openEvidenceFromDrawer}
      />
    </div>
  );
}

/* -------------------------------------------------------------------------- */

function KpiCell({
  label,
  value,
  sub,
  footnote,
}: {
  label: string;
  value: string;
  sub: string;
  footnote: string;
}) {
  return (
    <div className="bg-surface px-4 py-5 sm:px-6 sm:py-6">
      <p className="text-xs font-medium uppercase leading-[18px] tracking-wide text-ink-soft">{label}</p>
      <p className="mt-3 font-display text-[32px] font-normal leading-none tracking-[-0.02em] tabular-nums text-ink-strong sm:text-[36px]">
        {value}
      </p>
      <p className="mt-2.5 text-xs leading-[18px] text-ink-muted">{sub}</p>
      <p className="mt-1 text-xs leading-[18px] text-ink-soft">{footnote}</p>
    </div>
  );
}

function IncidentCard({
  incident,
  currency,
  decision,
  lastEntry,
  onDecision,
}: {
  incident: IncidentSummary;
  currency: Currency;
  decision: DecisionAction | null;
  lastEntry: DecisionRecord | undefined;
  onDecision: (incident: IncidentCode, action: DecisionAction) => void;
}) {
  const isCaseA = incident.caseType === 'A';
  const tone: 'amber' | 'red' = isCaseA ? 'amber' : 'red';
  const change = incident.linkedChange;

  return (
    <Card className="flex flex-col p-5 sm:p-6">
      {/* Header: ID + one status pill */}
      <div className="flex items-center gap-2.5">
        <span className="font-mono text-caption font-medium leading-none tabular-nums text-ink-strong">
          {incident.code}
        </span>
        <Badge tone={tone} dot>
          Case {incident.caseType}
        </Badge>
      </div>

      <h3 className="mt-4 font-display text-card-title font-normal text-ink-strong">{incident.title}</h3>

      {/* Two-stat row */}

      <div className="mt-5 grid grid-cols-2 divide-x divide-hairline border-y border-hairline">
        <div className="py-4 pr-4">
          <p className="font-display text-[26px] font-normal leading-none tracking-[-0.01em] tabular-nums text-ink-strong">
            {formatNumber(incident.policyCount)}
          </p>
          <p className="mt-2 text-xs leading-[18px] text-ink-muted">policies</p>
        </div>
        <div className="py-4 pl-4">
          <p
            className={cx(
              'font-display text-[26px] font-normal leading-none tracking-[-0.01em] tabular-nums',
              isCaseA ? 'text-warn' : 'text-bad',
            )}
          >
            {formatMoney(incident.exposure, currency)}
          </p>
          <p className="mt-2 text-xs leading-[18px] text-ink-muted">shortfall</p>
        </div>
      </div>

      {/* Decision controls anchored to the bottom */}
      <div className="mt-auto pt-6">
        <div
          className="flex items-center gap-2"
          role="group"
          aria-label={`Human decision for ${incident.code}`}
        >
          <DecisionButton
            action="Approved"
            label="Approve"
            icon={<Check className="h-3.5 w-3.5" />}
            active={decision === 'Approved'}
            activeClass="border-good bg-good text-white"
            idleClass="border-hairline bg-surface text-ink-strong hover:border-pill-border hover:bg-canvas"
            onClick={() => onDecision(incident.code, 'Approved')}
          />
          <DecisionButton
            action="Rejected"
            label="Reject"
            icon={<X className="h-3.5 w-3.5" />}
            active={decision === 'Rejected'}
            activeClass="border-bad bg-bad text-white"
            idleClass="border-hairline bg-surface text-ink-strong hover:border-pill-border hover:bg-canvas"
            onClick={() => onDecision(incident.code, 'Rejected')}
          />
          <DecisionButton
            action="Evidence Requested"
            label="Request Evidence"
            icon={<Search className="h-3.5 w-3.5" />}
            active={decision === 'Evidence Requested'}
            activeClass="border-warn bg-warn text-white"
            idleClass="border-hairline bg-surface text-ink-strong hover:border-pill-border hover:bg-canvas"
            onClick={() => onDecision(incident.code, 'Evidence Requested')}
          />
        </div>
        <p className="mt-3 text-xs leading-[18px] text-ink-muted" aria-live="polite">
          {lastEntry ? (
            <>
              <span className="font-medium text-ink-strong">
                Last decision: {ACTION_LABEL[lastEntry.action]}
              </span>{' '}
              · <span className="font-mono tabular-nums">{formatUtcTimestamp(new Date(lastEntry.timestamp))}</span>
            </>
          ) : (
            'No decision recorded yet.'
          )}
        </p>
      </div>

      {/* Hairline-separated footer line */}
      <div className="mt-4 flex items-start gap-2 border-t border-hairline pt-4 text-xs leading-[18px] text-ink-muted">
        {isCaseA ? (
          <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-ink-soft" aria-hidden="true" />
        ) : (
          <ShieldAlert className="mt-0.5 h-3.5 w-3.5 shrink-0 text-ink-soft" aria-hidden="true" />
        )}
        <span>
          {isCaseA ? (
            <>
              Approval trail:{' '}
              <span className="font-mono font-medium text-ink-muted">{change?.approvalRef ?? '—'}</span>{' '}
              approved by {change?.approvedBy ?? 'CAB'}; actor{' '}
              <span className="font-mono font-medium text-ink-muted">{change?.actor ?? '—'}</span>. Valid
              approval, wrong deployed math — no authorization breach.
            </>
          ) : (
            SECURITY_DISCLAIMER
          )}
        </span>
      </div>
    </Card>
  );
}

function DecisionButton({
  action,
  label,
  icon,
  active,
  activeClass,
  idleClass,
  onClick,
}: {
  action: DecisionAction;
  label: string;
  icon: ReactNode;
  active: boolean;
  activeClass: string;
  idleClass: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      aria-pressed={active}
      aria-label={`${label} — ${action}`}
      onClick={onClick}
      className={cx(
        'inline-flex h-8 items-center justify-center gap-1.5 whitespace-nowrap rounded-card border px-3 text-xs font-medium transition-colors',
        active ? activeClass : idleClass,
      )}
    >
      <span className="hidden xs:inline-flex" aria-hidden="true">
        {icon}
      </span>
      {label}
    </button>
  );
}

function Th({
  children,
  align = 'left',
  className,
}: {
  children: ReactNode;
  align?: 'left' | 'right';
  className?: string;
}) {
  return (
    <th
      scope="col"
      className={cx(
        'whitespace-nowrap border-b border-hairline bg-canvas/60 px-4 py-3 text-xs font-medium uppercase leading-[18px] tracking-wide text-ink-soft',
        align === 'right' ? 'text-right' : 'text-left',
        className,
      )}
    >
      {children}
    </th>
  );
}

function PolicyRow({
  result,
  currency,
  selected,
  onOpen,
}: {
  result: ReplayPolicyResult;
  currency: Currency;
  selected: boolean;
  onOpen: (id: number) => void;
}) {
  const { policy, flagged, classification, variance } = result;
  const dotClass = classification === 'INC-A' ? 'bg-warn' : 'bg-bad';
  const changeTone = classification === 'INC-A' ? 'text-warn' : 'text-bad';

  return (
    <tr
      onClick={flagged ? () => onOpen(policy.id) : undefined}
      className={cx(
        'transition-colors',
        flagged ? 'cursor-pointer hover:bg-canvas' : 'cursor-default',
        selected && 'bg-pill-fill/50 hover:bg-pill-fill/50',
      )}
    >
      <td className="whitespace-nowrap px-4 py-3">
        <span className="inline-flex items-center gap-2">
          {flagged && <span className={cx('h-1.5 w-1.5 shrink-0 rounded-full', dotClass)} aria-hidden="true" />}
          <span
            className={cx(
              'font-mono text-small tabular-nums',
              flagged ? 'font-medium text-ink-strong' : 'ml-3.5 text-ink-soft',
            )}
          >
            {policy.id}
          </span>
        </span>
      </td>
      <td className="whitespace-nowrap px-4 py-3 text-small tabular-nums text-ink-muted">
        {formatIsoDate(policy.issueDate)}
      </td>
      <td className="whitespace-nowrap px-4 py-3 font-mono text-xs text-ink-muted">{policy.tier}</td>
      <td className="whitespace-nowrap px-4 py-3 text-right font-mono text-small tabular-nums text-ink-strong">
        {formatMoney(policy.chargedPremium, currency)}
      </td>
      <td className="whitespace-nowrap px-4 py-3 text-right font-mono text-small tabular-nums text-ink-muted">
        {formatMoney(result.expectedPremium, currency)}
      </td>
      <td className="whitespace-nowrap px-4 py-3 text-right font-mono text-small tabular-nums">
        {flagged ? (
          <span className={cx('font-medium', variance > 0 ? 'text-bad' : 'text-warn')}>
            {formatMoney(variance, currency, { signed: true })}
          </span>
        ) : (
          <span className="text-ink-soft">{formatMoney(0, currency)}</span>
        )}
      </td>
      <td className="whitespace-nowrap px-4 py-3">
        {flagged && result.linkedChangeId ? (
          <span
            className={cx('font-mono text-xs font-medium tabular-nums', changeTone)}
            title={`${result.classificationLabel}${result.linkedChange ? ` · ${result.linkedChange.version}` : ''}`}
          >
            {result.linkedChangeId}
          </span>
        ) : (
          <span className="text-ink-soft" aria-label="No linked change">
            —
          </span>
        )}
      </td>
      <td className="whitespace-nowrap px-4 py-3 text-right">
        {flagged ? (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onOpen(policy.id);
            }}
            aria-label={`Open cause chain for Policy ${policy.id}`}
            className="inline-flex h-8 w-8 items-center justify-center rounded-card text-ink-soft transition-colors hover:bg-pill-fill hover:text-ink-strong"
          >
            <ChevronRight className="h-4 w-4" aria-hidden="true" />
          </button>
        ) : null}
      </td>
    </tr>
  );
}
