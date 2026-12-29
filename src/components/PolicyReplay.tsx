import { useCallback, useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import {
  ArrowUpRight,
  Banknote,
  Check,
  CheckCircle2,
  ChevronRight,
  Clock,
  GitBranch,
  Layers,
  Search,
  ShieldAlert,
  ShieldCheck,
  TriangleAlert,
  X,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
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
import type { Tone } from './ui';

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

const DECISION_TONE: Record<DecisionAction, Tone> = {
  Approved: 'emerald',
  Rejected: 'red',
  'Evidence Requested': 'amber',
};

const ACTION_LABEL: Record<DecisionAction, string> = {
  Approved: 'Approved',
  Rejected: 'Rejected',
  'Evidence Requested': 'Evidence requested',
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

  const filters: { id: FilterId; label: string; count: number; dot: string | null }[] = [
    { id: 'ALL', label: 'All', count: kpis.total, dot: null },
    { id: 'INC-A', label: 'INC-A', count: kpis.incACount, dot: 'bg-warn' },
    { id: 'INC-B', label: 'INC-B', count: kpis.incBCount, dot: 'bg-bad' },
    { id: 'CLEAN', label: 'Clean', count: kpis.clean, dot: 'bg-good' },
  ];

  return (
    <div className="animate-fade-up space-y-7 sm:space-y-9">
      <SectionHeading
        eyebrow="Tab 02 · Live 100-Policy Replay & Human Review"
        title="Every premium re-priced. Every finding traced. Every action human."
        description="The deterministic engine replays 100 raw synthetic policies against the ratified spec and the change log. Flags are never stored on policies — each variance is linked to the production change that caused it, then queued for a timestamped human decision."
        right={
          <Badge
            tone={reconciliation.passed ? 'emerald' : 'red'}
            dot
            className="px-3.5 py-2"
            title={reconciliation.checks
              .map((c) => `${c.passed ? 'PASS' : 'FAIL'} ${c.label}: ${c.actual} (expected ${c.expected})`)
              .join('\n')}
          >
            {reconciliation.passed
              ? `Reconciled · 100 / 45 / 55 · ${formatMoney(kpis.totalExposure, currency)}`
              : 'Reconciliation failed — inspect engine'}
          </Badge>
        }
      />

      {/* KPI cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4 lg:gap-5">
        <KpiCard
          label="Policies Replayed"
          value={formatNumber(kpis.total)}
          sub="Policy IDs 1001–1100"
          footnote="5 raw inputs per policy · 8 changes replayed"
          icon={Layers}
          iconClass="bg-pill-fill text-ink-muted"
        />
        <KpiCard
          label="Flagged Policies"
          value={formatNumber(kpis.flagged)}
          sub="Non-zero variance vs the ratified spec"
          footnote={`INC-A ${formatNumber(kpis.incACount)} · INC-B ${formatNumber(kpis.incBCount)}`}
          footnoteTone="amber"
          icon={TriangleAlert}
          iconClass="bg-warn-tint text-warn"
        />
        <KpiCard
          label="Total Exposure"
          value={formatMoney(kpis.totalExposure, currency)}
          sub="Potential undercharge shortfall (expected − charged)"
          footnote={`INC-A ${formatMoney(kpis.incAExposure, currency)} + INC-B ${formatMoney(kpis.incBExposure, currency)}`}
          footnoteTone="red"
          icon={Banknote}
          iconClass="bg-bad-tint text-bad"
        />
        <KpiCard
          label="Clean Policies"
          value={formatNumber(kpis.clean)}
          sub="Zero variance · zero false positives"
          footnote={`Decoy CHG-2404 cleared at ${formatMoney(0, currency)} · 10 non-Tier-4 controls clean`}
          footnoteTone="emerald"
          icon={ShieldCheck}
          iconClass="bg-good-tint text-good"
          valueClass="text-good"
        />
      </div>

      {/* Incident cards */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2 lg:gap-8">
        {replay.incidents.map((incident) => (
          <IncidentCard
            key={incident.code}
            incident={incident}
            currency={currency}
            decision={decisions[incident.code]}
            lastEntry={decisionLog.find((entry) => entry.incident === incident.code)}
            onDecision={onDecision}
            onOpenEvidence={onOpenEvidence}
          />
        ))}
      </div>

      {/* Change attribution strip */}
      <Card className="px-5 py-4 sm:px-6 sm:py-5">
        <div className="flex flex-col gap-3.5 xl:flex-row xl:items-center xl:justify-between">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-caption font-medium text-ink-strong">
            <span className="flex items-center gap-2">
              <GitBranch className="h-4 w-4 text-ink-soft" />
              Change attribution
            </span>
            <span className="font-normal text-ink-soft">
              · 8 changes · linked flagged policies / exposure
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {replay.changeImpacts.map((impact) => {
              const contributing = impact.linkedPolicyCount > 0;
              const isDecoy = impact.change.id === 'CHG-2404';
              const toneClass = contributing
                ? impact.change.approvalStatus === 'Approved'
                  ? 'border-warn-border bg-warn-tint text-warn'
                  : 'border-bad-border bg-bad-tint text-bad'
                : isDecoy
                  ? 'border-good-border bg-good-tint text-good'
                  : 'border-hairline bg-canvas text-ink-soft';
              return (
                <span
                  key={impact.change.id}
                  title={`${impact.change.version} · ${impact.statusLabel}`}
                  className={cx(
                    'inline-flex items-center gap-1.5 whitespace-nowrap rounded-pill border px-3 py-1 text-[11.5px] font-medium leading-[18px]',
                    toneClass,
                  )}
                >
                  <span className="font-mono font-medium">{impact.change.id}</span>
                  {contributing ? (
                    <span>
                      · {impact.linkedPolicyCount} · {formatMoney(impact.linkedExposure, currency)}
                    </span>
                  ) : isDecoy ? (
                    <>
                      <span>decoy · cleared at {formatMoney(0, currency)}</span>
                      <CheckCircle2 className="h-3 w-3" />
                    </>
                  ) : (
                    <span>· 0</span>
                  )}
                </span>
              );
            })}
          </div>
        </div>
      </Card>

      {/* Human decision log */}
      <Card className="p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-start gap-3.5">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-card bg-pill-fill text-ink-muted">
              <Clock className="h-[18px] w-[18px]" />
            </span>
            <div>
              <p className="text-[11px] font-medium uppercase leading-4 text-ink-soft">
                Human review audit trail
              </p>
              <h3 className="mt-1 font-display text-download-title font-normal text-ink-strong">
                Human Decision Log
              </h3>
            </div>
          </div>
          <Badge tone="slate">
            {decisionLog.length} {decisionLog.length === 1 ? 'entry' : 'entries'}
          </Badge>
        </div>

        {decisionLog.length === 0 ? (
          <div className="mt-5 rounded-panel border border-dashed border-pill-border/80 bg-canvas/60 px-4 py-7 text-center">
            <p className="text-caption font-medium text-ink-strong">No human decisions recorded yet</p>
            <p className="mx-auto mt-1.5 max-w-xl text-micro leading-[18px] text-ink-muted">
              Use <span className="font-medium text-ink-strong">Approve</span>,{' '}
              <span className="font-medium text-ink-strong">Reject</span>, or{' '}
              <span className="font-medium text-ink-strong">Request Evidence</span> on an incident card. Every
              action is timestamped (UTC), written to this log in memory, and included in the downloadable audit
              pack. No production system is touched.
            </p>
          </div>
        ) : (
          <ol className="nice-scroll mt-5 max-h-[320px] divide-y divide-hairline overflow-y-auto border-t border-hairline">
            {decisionLog.map((entry) => (
              <li
                key={entry.id}
                className="flex flex-col gap-2 py-4 sm:flex-row sm:items-start sm:gap-4"
              >
                <div className="flex shrink-0 items-center gap-2 whitespace-nowrap font-mono text-[11.5px] leading-5 text-ink-soft sm:w-[200px]">
                  <Clock className="h-3.5 w-3.5 text-ink-soft" />
                  {formatUtcTimestamp(new Date(entry.timestamp))}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <Badge tone={entry.incident === 'INC-A' ? 'amber' : 'red'} dot>
                      {entry.incident}
                    </Badge>
                    <Badge tone={DECISION_TONE[entry.action]}>{ACTION_LABEL[entry.action]}</Badge>
                    <span className="font-mono text-[11px] text-ink-soft">{entry.id}</span>
                  </div>
                  <p className="mt-2 text-micro leading-[18px] text-ink-muted">{entry.note}</p>
                </div>
              </li>
            ))}
          </ol>
        )}
      </Card>

      {/* Policy table */}
      <Card className="overflow-hidden">
        <div className="flex flex-col gap-4 px-5 pb-5 pt-5 sm:flex-row sm:items-end sm:justify-between sm:px-6 sm:pb-6 sm:pt-6">
          <div>
            <p className="text-[11px] font-medium uppercase leading-4 text-ink-soft">
              Deterministic replay output
            </p>
            <h3 className="mt-1.5 font-display text-download-title font-normal text-ink-strong">
              Policy Replay Ledger
            </h3>
            <p className="mt-1.5 max-w-2xl text-small leading-[19.5px] text-ink-muted">
              Charged premium is the stored PAS outcome. Expected premium is recomputed from raw inputs at the
              ratified factors. Click any flagged row to open its cause chain.
            </p>
          </div>
          <label className="relative block w-full shrink-0 sm:w-[230px]">
            <span className="sr-only">Search by policy ID</span>
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-soft" />
            <input
              type="text"
              inputMode="numeric"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search policy ID…"
              className="field h-10 w-full rounded-pill py-2 pl-9 pr-4 text-small"
            />
          </label>
        </div>

        <div className="flex flex-col gap-3 border-t border-hairline px-5 py-4 sm:px-6 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Filter policies by classification">
            {filters.map((f) => {
              const active = filter === f.id;
              return (
                <button
                  key={f.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setFilter(f.id)}
                  className={cx(
                    'inline-flex h-8 items-center gap-2 rounded-pill border px-3.5 text-micro font-medium transition-colors',
                    active
                      ? 'border-button-dark bg-button-dark text-white'
                      : 'border-hairline bg-white text-ink-muted hover:border-pill-border hover:text-ink-strong',
                  )}
                >
                  {f.dot && <span className={cx('h-1.5 w-1.5 rounded-full', f.dot)} aria-hidden="true" />}
                  {f.label}
                  <span
                    className={cx(
                      'inline-flex h-5 min-w-[22px] items-center justify-center rounded-pill px-1.5 font-mono text-[10.5px] leading-none',
                      active ? 'bg-white/15 text-white' : 'bg-pill-fill text-ink-muted',
                    )}
                  >
                    {formatNumber(f.count)}
                  </span>
                </button>
              );
            })}
          </div>
          <p className="flex items-center gap-1.5 text-[11px] leading-4 text-ink-soft">
            <span className="inline-flex h-4 w-4 items-center justify-center rounded-[5px] border border-hairline text-ink-soft">
              <ChevronRight className="h-3 w-3" />
            </span>
            Flagged rows open the 5-step cause chain
          </p>
        </div>

        <div className="nice-scroll max-h-[620px] overflow-auto border-t border-hairline">
          <table className="w-full min-w-[880px] border-collapse text-left">
            <thead className="sticky top-0 z-10 bg-canvas/95 backdrop-blur">
              <tr>
                <Th className="pl-6">Policy ID</Th>
                <Th>Issue Date</Th>
                <Th>Tier</Th>
                <Th align="right">Charged</Th>
                <Th align="right">Expected</Th>
                <Th align="right">Variance</Th>
                <Th>Linked Change ID</Th>
                <Th align="right" className="pr-6">
                  <span className="sr-only">Cause chain</span>
                  <span aria-hidden="true">Trace</span>
                </Th>
              </tr>
            </thead>
            <tbody>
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
                    <p className="mt-1 text-micro text-ink-soft">
                      Try another filter or clear the policy ID search.
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        setFilter('ALL');
                        setQuery('');
                      }}
                      className="mt-4 rounded-pill border border-hairline bg-white px-4 py-2 text-micro font-medium text-ink-strong transition-colors hover:bg-canvas"
                    >
                      Reset filters
                    </button>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        <div className="flex flex-col gap-2 border-t border-hairline px-5 py-4 text-micro leading-[18px] text-ink-muted sm:flex-row sm:items-center sm:justify-between sm:px-6">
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
          <p className="flex items-center gap-2">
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

function KpiCard({
  label,
  value,
  sub,
  footnote,
  footnoteTone = 'slate',
  icon: Icon,
  iconClass,
  valueClass = 'text-ink-strong',
}: {
  label: string;
  value: string;
  sub: string;
  footnote: ReactNode;
  footnoteTone?: 'slate' | 'amber' | 'red' | 'emerald';
  icon: LucideIcon;
  iconClass: string;
  valueClass?: string;
}) {
  const footnoteClass =
    footnoteTone === 'amber'
      ? 'text-warn'
      : footnoteTone === 'red'
        ? 'text-bad'
        : footnoteTone === 'emerald'
          ? 'text-good'
          : 'text-ink-muted';
  return (
    <Card className="flex flex-col p-5 sm:p-6">
      <div className="flex items-start justify-between gap-3">
        <p className="text-[11px] font-medium uppercase leading-4 text-ink-soft">{label}</p>
        <span className={cx('flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px]', iconClass)}>
          <Icon className="h-[18px] w-[18px]" strokeWidth={1.8} />
        </span>
      </div>
      <p
        className={cx(
          'mt-5 font-display text-[34px] font-normal leading-none tracking-[-0.02em] tabular-nums sm:text-[38px]',
          valueClass,
        )}
      >
        {value}
      </p>
      <p className="mt-3 text-micro font-medium leading-[18px] text-ink">{sub}</p>
      <p
        className={cx(
          'mt-3 border-t border-hairline pt-3 text-[11.5px] font-medium leading-[18px]',
          footnoteClass,
        )}
      >
        {footnote}
      </p>
    </Card>
  );
}

function IncidentCard({
  incident,
  currency,
  decision,
  lastEntry,
  onDecision,
  onOpenEvidence,
}: {
  incident: IncidentSummary;
  currency: Currency;
  decision: DecisionAction | null;
  lastEntry: DecisionRecord | undefined;
  onDecision: (incident: IncidentCode, action: DecisionAction) => void;
  onOpenEvidence: (incident: IncidentCode) => void;
}) {
  const isCaseA = incident.caseType === 'A';
  const tone: 'amber' | 'red' = isCaseA ? 'amber' : 'red';
  const change = incident.linkedChange;
  const evidenceIds = incident.evidenceIds;
  const evidenceRange =
    evidenceIds.length > 0
      ? evidenceIds.length === 1
        ? evidenceIds[0]
        : `${evidenceIds[0]} – ${evidenceIds[evidenceIds.length - 1]}`
      : '—';

  return (
    <Card className="relative flex flex-col overflow-hidden p-5 sm:p-7">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <Badge tone={tone} dot>
            {incident.code}
          </Badge>
          <Badge tone="slate">Case {incident.caseType}</Badge>
          {isCaseA ? (
            <span className="text-[11px] font-medium leading-4 text-ink-soft">
              Valid ticket · wrong math
            </span>
          ) : (
            <span className="text-[11px] font-medium leading-4 text-ink-soft">
              Missing ticket · authorization gap
            </span>
          )}
        </div>
        <DecisionBadge decision={decision} />
      </div>

      <h3 className="mt-4 font-display text-card-title font-normal text-ink-strong sm:text-download-title">
        {incident.title}
      </h3>
      <p className="mt-2 text-caption leading-[21px] text-ink-muted">{incident.description}</p>

      <div className="mt-5 grid grid-cols-3 divide-x divide-hairline border-y border-hairline">
        <div className="px-3.5 py-4 pl-0">
          <p className="text-[10.5px] font-medium uppercase leading-4 text-ink-soft">Policies</p>
          <p className="mt-2 font-display text-[24px] font-normal leading-none tracking-[-0.01em] tabular-nums text-ink-strong">
            {formatNumber(incident.policyCount)}
          </p>
        </div>
        <div className="px-3.5 py-4">
          <p className="text-[10.5px] font-medium uppercase leading-4 text-ink-soft">Exposure</p>
          <p
            className={cx(
              'mt-2 font-display text-[24px] font-normal leading-none tracking-[-0.01em] tabular-nums',
              isCaseA ? 'text-warn' : 'text-bad',
            )}
          >
            {formatMoney(incident.exposure, currency)}
          </p>
        </div>
        <div className="px-3.5 py-4 pr-0">
          <p className="text-[10.5px] font-medium uppercase leading-4 text-ink-soft">Linked change</p>
          <p className="mt-2 truncate font-mono text-[15px] font-medium leading-6 text-ink-strong">
            {change?.id ?? '—'}
          </p>
        </div>
      </div>

      <dl className="mt-5 space-y-3 text-small">
        <div className="flex flex-col gap-1.5 sm:flex-row sm:items-center sm:gap-3">
          <dt className="w-24 shrink-0 text-[10.5px] font-medium uppercase leading-4 text-ink-soft">
            Routing
          </dt>
          <dd>
            <span
              className={cx(
                'inline-flex items-center gap-1.5 rounded-pill border px-3 py-1 text-micro font-medium',
                isCaseA
                  ? 'border-warn-border bg-warn-tint text-warn'
                  : 'border-bad-border bg-bad-tint text-bad',
              )}
            >
              {incident.route}
            </span>
          </dd>
        </div>
        <div className="flex flex-col gap-1 sm:flex-row sm:items-baseline sm:gap-3">
          <dt className="w-24 shrink-0 text-[10.5px] font-medium uppercase leading-4 text-ink-soft">
            Approval
          </dt>
          <dd className="leading-[21px] text-ink-muted">
            {isCaseA ? (
              <>
                <span className="font-mono font-medium text-ink-strong">{change?.approvalRef}</span> · approved by{' '}
                {change?.approvedBy ?? 'CAB'} · actor{' '}
                <span className="font-mono text-ink-strong">{change?.actor}</span>
              </>
            ) : (
              <>
                No ticket or CAB approval found · actor{' '}
                <span className="font-mono font-medium text-ink-strong">{change?.actor}</span> via{' '}
                <span className="font-mono">{change?.actorVia}</span>
              </>
            )}
          </dd>
        </div>
        <div className="flex flex-col gap-1 sm:flex-row sm:items-baseline sm:gap-3">
          <dt className="w-24 shrink-0 text-[10.5px] font-medium uppercase leading-4 text-ink-soft">
            Evidence
          </dt>
          <dd className="flex flex-wrap items-center gap-x-2 gap-y-1 leading-[21px] text-ink-muted">
            <span className="font-mono font-medium text-ink-strong">{evidenceRange}</span>
            <span className="text-pill-border">·</span>
            <button
              type="button"
              onClick={() => onOpenEvidence(incident.code)}
              className="inline-flex items-center gap-1 font-medium text-ink-strong underline decoration-hairline-strong underline-offset-[3px] transition-colors hover:decoration-ink-strong"
            >
              View in Evidence Ledger
              <ArrowUpRight className="h-3.5 w-3.5" />
            </button>
          </dd>
        </div>
      </dl>

      {/* Decision controls */}
      <div className="mt-6 border-t border-hairline pt-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-[11px] font-medium uppercase leading-4 text-ink-soft">Human decision</p>
          <p className="text-[11px] leading-4 text-ink-soft">Read-only · logged locally · no production writes</p>
        </div>
        <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-3">
          <DecisionButton
            action="Approved"
            label="Approve"
            icon={<Check className="h-4 w-4" />}
            active={decision === 'Approved'}
            activeClass="border-good bg-good text-white"
            idleClass="border-hairline bg-white text-ink-strong hover:border-good-border hover:bg-good-tint"
            onClick={() => onDecision(incident.code, 'Approved')}
          />
          <DecisionButton
            action="Rejected"
            label="Reject"
            icon={<X className="h-4 w-4" />}
            active={decision === 'Rejected'}
            activeClass="border-bad bg-bad text-white"
            idleClass="border-hairline bg-white text-ink-strong hover:border-bad-border hover:bg-bad-tint"
            onClick={() => onDecision(incident.code, 'Rejected')}
          />
          <DecisionButton
            action="Evidence Requested"
            label="Request Evidence"
            icon={<Search className="h-4 w-4" />}
            active={decision === 'Evidence Requested'}
            activeClass="border-warn bg-warn text-white"
            idleClass="border-hairline bg-white text-ink-strong hover:border-warn-border hover:bg-warn-tint"
            onClick={() => onDecision(incident.code, 'Evidence Requested')}
          />
        </div>
        <p className="mt-3 text-micro leading-[18px] text-ink-muted" aria-live="polite">
          {lastEntry ? (
            <>
              <span className="font-medium text-ink-strong">
                Last action: {ACTION_LABEL[lastEntry.action]}
              </span>{' '}
              at <span className="font-mono">{formatUtcTimestamp(new Date(lastEntry.timestamp))}</span> —{' '}
              {lastEntry.note}
            </>
          ) : (
            'No decision recorded yet. Choose an action to log a timestamped human decision.'
          )}
        </p>
      </div>

      {!isCaseA && (
        <p className="mt-5 flex items-start gap-2.5 rounded-panel border border-hairline bg-canvas/70 px-4 py-3.5 text-micro font-medium leading-[18px] text-ink-muted">
          <ShieldAlert className="mt-0.5 h-3.5 w-3.5 shrink-0 text-warn" aria-hidden="true" />
          <span>{SECURITY_DISCLAIMER}</span>
        </p>
      )}
    </Card>
  );
}

function DecisionBadge({ decision }: { decision: DecisionAction | null }) {
  if (!decision) {
    return (
      <Badge tone="slate" dot>
        Pending review
      </Badge>
    );
  }
  return (
    <Badge tone={DECISION_TONE[decision]} dot>
      {decision === 'Evidence Requested' ? 'Evidence requested' : decision}
    </Badge>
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
        'inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-pill border px-3.5 py-2 text-small font-medium transition-all',
        active ? activeClass : idleClass,
      )}
    >
      {icon}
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
        'whitespace-nowrap border-b border-hairline bg-canvas/60 px-4 py-3 text-[10.5px] font-medium uppercase leading-4 text-ink-soft',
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
  const incidentTone: Tone = classification === 'INC-A' ? 'amber' : 'red';
  const dotClass = classification === 'INC-A' ? 'bg-warn' : 'bg-bad';

  return (
    <tr
      onClick={flagged ? () => onOpen(policy.id) : undefined}
      className={cx(
        'border-b border-hairline transition-colors last:border-b-0',
        flagged ? 'cursor-pointer hover:bg-canvas' : 'hover:bg-canvas/60',
        selected && 'bg-pill-fill/50 hover:bg-pill-fill/50',
      )}
    >
      <td className="whitespace-nowrap px-4 py-3.5 pl-6">
        <span className="inline-flex items-center gap-2">
          {flagged && <span className={cx('h-1.5 w-1.5 shrink-0 rounded-full', dotClass)} aria-hidden="true" />}
          <span
            className={cx(
              'font-mono text-[13px] tabular-nums',
              flagged ? 'font-medium text-ink-strong' : 'text-ink-muted',
              !flagged && 'ml-3.5',
            )}
          >
            {policy.id}
          </span>
        </span>
      </td>
      <td className="whitespace-nowrap px-4 py-3.5 text-small tabular-nums text-ink-muted">
        {formatIsoDate(policy.issueDate)}
      </td>
      <td className="whitespace-nowrap px-4 py-3.5">
        <span className="inline-flex h-6 min-w-[36px] items-center justify-center rounded-pill border border-hairline bg-canvas px-2 font-mono text-[11px] font-medium text-ink-muted">
          {policy.tier}
        </span>
      </td>
      <td className="whitespace-nowrap px-4 py-3.5 text-right font-mono text-[12.5px] tabular-nums text-ink-strong">
        {formatMoney(policy.chargedPremium, currency)}
      </td>
      <td className="whitespace-nowrap px-4 py-3.5 text-right font-mono text-[12.5px] tabular-nums text-ink">
        {formatMoney(result.expectedPremium, currency)}
      </td>
      <td className="whitespace-nowrap px-4 py-3.5 text-right font-mono text-[12.5px] tabular-nums">
        {flagged ? (
          <span className={cx('font-medium', variance > 0 ? 'text-bad' : 'text-warn')}>
            {formatMoney(variance, currency, { signed: true })}
          </span>
        ) : (
          <span className="text-ink-soft">{formatMoney(0, currency)}</span>
        )}
      </td>
      <td className="whitespace-nowrap px-4 py-3.5">
        {flagged && result.linkedChangeId ? (
          <Badge
            tone={incidentTone}
            className="font-mono"
            title={`${result.classificationLabel}${result.linkedChange ? ` · ${result.linkedChange.version}` : ''}`}
          >
            {result.linkedChangeId}
          </Badge>
        ) : (
          <span className="text-pill-border" aria-label="No linked change">
            —
          </span>
        )}
      </td>
      <td className="whitespace-nowrap px-4 py-3.5 pr-6 text-right">
        {flagged ? (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onOpen(policy.id);
            }}
            aria-label={`Open cause chain for Policy ${policy.id}`}
            className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-hairline bg-white text-ink-muted transition-colors hover:border-ink-strong hover:bg-button-dark hover:text-white"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        ) : (
          <span className="text-[11px] font-medium text-ink-soft">Clean</span>
        )}
      </td>
    </tr>
  );
}
