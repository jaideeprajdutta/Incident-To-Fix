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
    { id: 'INC-A', label: 'INC-A', count: kpis.incACount, dot: 'bg-amber-400' },
    { id: 'INC-B', label: 'INC-B', count: kpis.incBCount, dot: 'bg-red-500' },
    { id: 'CLEAN', label: 'Clean', count: kpis.clean, dot: 'bg-emerald-500' },
  ];

  return (
    <div className="animate-fade-up space-y-6">
      <SectionHeading
        eyebrow="Tab 02 · Live 100-Policy Replay & Human Review"
        title="Every premium re-priced. Every finding traced. Every action human."
        description="The deterministic engine replays 100 raw synthetic policies against the ratified spec and the change log. Flags are never stored on policies — each variance is linked to the production change that caused it, then queued for a timestamped human decision."
        right={
          <Badge
            tone={reconciliation.passed ? 'emerald' : 'red'}
            dot
            className="px-3 py-1.5"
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
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard
          label="Policies Replayed"
          value={formatNumber(kpis.total)}
          sub="Policy IDs 1001–1100"
          footnote="5 raw inputs per policy · 8 changes replayed"
          icon={Layers}
          iconClass="bg-slate-100 text-slate-600"
        />
        <KpiCard
          label="Flagged Policies"
          value={formatNumber(kpis.flagged)}
          sub="Non-zero variance vs the ratified spec"
          footnote={`INC-A ${formatNumber(kpis.incACount)} · INC-B ${formatNumber(kpis.incBCount)}`}
          footnoteTone="amber"
          icon={TriangleAlert}
          iconClass="bg-amber-50 text-amber-600"
        />
        <KpiCard
          label="Total Exposure"
          value={formatMoney(kpis.totalExposure, currency)}
          sub="Potential undercharge shortfall (expected − charged)"
          footnote={`INC-A ${formatMoney(kpis.incAExposure, currency)} + INC-B ${formatMoney(kpis.incBExposure, currency)}`}
          footnoteTone="red"
          icon={Banknote}
          iconClass="bg-red-50 text-red-600"
        />
        <KpiCard
          label="Clean Policies"
          value={formatNumber(kpis.clean)}
          sub="Zero variance · zero false positives"
          footnote={`Decoy CHG-2404 cleared at ${formatMoney(0, currency)} · 10 non-Tier-4 controls clean`}
          footnoteTone="emerald"
          icon={ShieldCheck}
          iconClass="bg-emerald-50 text-emerald-600"
          valueClass="text-emerald-700"
        />
      </div>

      {/* Incident cards */}
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-2">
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
      <Card className="px-5 py-4 sm:px-6">
        <div className="flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
          <div className="flex items-center gap-2 text-xs font-semibold text-slate-700">
            <GitBranch className="h-4 w-4 text-slate-400" />
            Change attribution
            <span className="font-normal text-slate-400">· 8 changes · linked flagged policies / exposure</span>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            {replay.changeImpacts.map((impact) => {
              const contributing = impact.linkedPolicyCount > 0;
              const isDecoy = impact.change.id === 'CHG-2404';
              const toneClass = contributing
                ? impact.change.approvalStatus === 'Approved'
                  ? 'border-amber-200 bg-amber-50 text-amber-900'
                  : 'border-red-200 bg-red-50 text-red-800'
                : isDecoy
                  ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                  : 'border-slate-200 bg-slate-50 text-slate-500';
              return (
                <span
                  key={impact.change.id}
                  title={`${impact.change.version} · ${impact.statusLabel}`}
                  className={cx(
                    'inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border px-2.5 py-1 text-[11px] font-medium',
                    toneClass,
                  )}
                >
                  <span className="font-mono font-semibold">{impact.change.id}</span>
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
          <div className="flex items-start gap-3">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-slate-600">
              <Clock className="h-[18px] w-[18px]" />
            </span>
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-slate-400">
                Human review audit trail
              </p>
              <h3 className="mt-0.5 text-base font-semibold tracking-[-0.01em] text-slate-900">
                Human Decision Log
              </h3>
            </div>
          </div>
          <Badge tone="slate">
            {decisionLog.length} {decisionLog.length === 1 ? 'entry' : 'entries'}
          </Badge>
        </div>

        {decisionLog.length === 0 ? (
          <div className="mt-4 rounded-xl border border-dashed border-slate-200 bg-slate-50/50 px-4 py-6 text-center">
            <p className="text-sm font-medium text-slate-600">No human decisions recorded yet</p>
            <p className="mx-auto mt-1 max-w-xl text-xs leading-relaxed text-slate-500">
              Use <span className="font-medium text-slate-700">Approve</span>,{' '}
              <span className="font-medium text-slate-700">Reject</span>, or{' '}
              <span className="font-medium text-slate-700">Request Evidence</span> on an incident card. Every
              action is timestamped (UTC), written to this log in memory, and included in the downloadable audit
              pack. No production system is touched.
            </p>
          </div>
        ) : (
          <ol className="nice-scroll mt-4 max-h-[300px] space-y-2 overflow-y-auto pr-1">
            {decisionLog.map((entry) => (
              <li
                key={entry.id}
                className="flex flex-col gap-2 rounded-xl border border-slate-200 bg-slate-50/60 px-4 py-3 sm:flex-row sm:items-start sm:gap-4"
              >
                <div className="flex shrink-0 items-center gap-2 whitespace-nowrap font-mono text-[11px] text-slate-500 sm:w-[196px]">
                  <Clock className="h-3.5 w-3.5 text-slate-400" />
                  {formatUtcTimestamp(new Date(entry.timestamp))}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <Badge tone={entry.incident === 'INC-A' ? 'amber' : 'red'} dot>
                      {entry.incident}
                    </Badge>
                    <Badge tone={DECISION_TONE[entry.action]}>{ACTION_LABEL[entry.action]}</Badge>
                    <span className="font-mono text-[10.5px] text-slate-400">{entry.id}</span>
                  </div>
                  <p className="mt-1.5 text-xs leading-relaxed text-slate-600">{entry.note}</p>
                </div>
              </li>
            ))}
          </ol>
        )}
      </Card>

      {/* Policy table */}
      <Card>
        <div className="flex flex-col gap-3 px-5 pb-4 pt-5 sm:flex-row sm:items-start sm:justify-between sm:px-6 sm:pt-6">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-slate-400">
              Deterministic replay output
            </p>
            <h3 className="mt-1 text-lg font-semibold tracking-[-0.015em] text-slate-900">
              Policy Replay Ledger
            </h3>
            <p className="mt-1 max-w-2xl text-[13px] leading-relaxed text-slate-500">
              Charged premium is the stored PAS outcome. Expected premium is recomputed from raw inputs at the
              ratified factors. Click any flagged row to open its cause chain.
            </p>
          </div>
          <label className="relative block w-full shrink-0 sm:w-[210px]">
            <span className="sr-only">Search by policy ID</span>
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              inputMode="numeric"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search policy ID…"
              className="w-full rounded-lg border border-slate-200 bg-slate-50 py-2 pl-9 pr-3 text-sm text-slate-800 outline-none transition-colors placeholder:text-slate-400 focus:border-slate-400 focus:bg-white"
            />
          </label>
        </div>

        <div className="flex flex-col gap-3 border-t border-slate-100 px-5 py-4 sm:px-6 lg:flex-row lg:items-center lg:justify-between">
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
                    'inline-flex items-center gap-2 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900 focus-visible:ring-offset-2',
                    active
                      ? 'border-slate-900 bg-slate-900 text-white shadow-sm'
                      : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300 hover:bg-slate-50 hover:text-slate-900',
                  )}
                >
                  {f.dot && <span className={cx('h-1.5 w-1.5 rounded-full', f.dot)} aria-hidden="true" />}
                  {f.label}
                  <span
                    className={cx(
                      'rounded px-1.5 py-0.5 font-mono text-[10.5px] font-semibold tabular-nums',
                      active ? 'bg-white/15 text-white' : 'bg-slate-100 text-slate-500',
                    )}
                  >
                    {formatNumber(f.count)}
                  </span>
                </button>
              );
            })}
          </div>
          <p className="flex items-center gap-1.5 text-[11px] text-slate-400">
            <span className="inline-flex h-4 w-4 items-center justify-center rounded border border-slate-200 text-slate-400">
              <ChevronRight className="h-3 w-3" />
            </span>
            Flagged rows open the 5-step cause chain
          </p>
        </div>

        <div className="nice-scroll max-h-[620px] overflow-auto border-t border-slate-100">
          <table className="w-full min-w-[860px] border-collapse text-left">
            <thead className="sticky top-0 z-10 bg-slate-50/95 backdrop-blur">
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
                  <td colSpan={8} className="px-6 py-12 text-center">
                    <p className="text-sm font-medium text-slate-600">No policies match this view</p>
                    <p className="mt-1 text-xs text-slate-400">
                      Try another filter or clear the policy ID search.
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        setFilter('ALL');
                        setQuery('');
                      }}
                      className="mt-3 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50"
                    >
                      Reset filters
                    </button>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        <div className="flex flex-col gap-2 border-t border-slate-100 px-5 py-4 text-xs text-slate-500 sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <p>
            Showing <span className="font-semibold tabular-nums text-slate-700">{formatNumber(filtered.length)}</span>{' '}
            of <span className="font-semibold tabular-nums text-slate-700">{formatNumber(kpis.total)}</span>{' '}
            policies
            {trimmedQuery !== '' && (
              <>
                {' '}
                matching “<span className="font-medium text-slate-700">{trimmedQuery}</span>”
              </>
            )}
            <span className="mx-2 text-slate-300">·</span>
            Variance = expected − charged
          </p>
          <p className="flex items-center gap-2">
            <span className="text-slate-500">Visible variance</span>
            <span
              className={cx(
                'font-mono text-[13px] font-semibold tabular-nums',
                visibleVariance > 0 ? 'text-red-600' : 'text-slate-700',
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
  valueClass = 'text-slate-900',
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
      ? 'text-amber-700'
      : footnoteTone === 'red'
        ? 'text-red-700'
        : footnoteTone === 'emerald'
          ? 'text-emerald-700'
          : 'text-slate-500';
  return (
    <Card className="flex flex-col p-5">
      <div className="flex items-start justify-between gap-3">
        <p className="text-[11px] font-semibold uppercase tracking-[0.15em] text-slate-400">{label}</p>
        <span className={cx('flex h-9 w-9 shrink-0 items-center justify-center rounded-lg', iconClass)}>
          <Icon className="h-[18px] w-[18px]" />
        </span>
      </div>
      <p
        className={cx(
          'mt-3 text-[32px] font-semibold leading-none tracking-[-0.03em] tabular-nums',
          valueClass,
        )}
      >
        {value}
      </p>
      <p className="mt-2.5 text-xs font-medium leading-relaxed text-slate-600">{sub}</p>
      <p className={cx('mt-2 border-t border-slate-100 pt-2.5 text-[11px] font-medium leading-relaxed', footnoteClass)}>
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
    <Card className="relative flex flex-col overflow-hidden p-5 sm:p-6">
      <span
        className={cx('absolute inset-y-0 left-0 w-1', isCaseA ? 'bg-amber-400' : 'bg-red-500')}
        aria-hidden="true"
      />
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <Badge tone={tone} dot>
            {incident.code}
          </Badge>
          <Badge tone="slate">Case {incident.caseType}</Badge>
          {isCaseA ? (
            <span className="text-[11px] font-medium text-slate-400">Valid ticket · wrong math</span>
          ) : (
            <span className="text-[11px] font-medium text-slate-400">Missing ticket · authorization gap</span>
          )}
        </div>
        <DecisionBadge decision={decision} />
      </div>

      <h3 className="mt-3 text-lg font-semibold leading-snug tracking-[-0.015em] text-slate-900">
        {incident.title}
      </h3>
      <p className="mt-1.5 text-[13px] leading-relaxed text-slate-600">{incident.description}</p>

      <div className="mt-4 grid grid-cols-3 divide-x divide-slate-200 overflow-hidden rounded-xl border border-slate-200 bg-slate-50/60">
        <div className="px-3.5 py-3">
          <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-slate-400">Policies</p>
          <p className="mt-1 text-[22px] font-semibold leading-none tabular-nums text-slate-900">
            {formatNumber(incident.policyCount)}
          </p>
        </div>
        <div className="px-3.5 py-3">
          <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-slate-400">Exposure</p>
          <p
            className={cx(
              'mt-1 text-[22px] font-semibold leading-none tabular-nums',
              isCaseA ? 'text-amber-700' : 'text-red-700',
            )}
          >
            {formatMoney(incident.exposure, currency)}
          </p>
        </div>
        <div className="px-3.5 py-3">
          <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-slate-400">Linked change</p>
          <p className="mt-1 truncate font-mono text-[15px] font-semibold leading-6 text-slate-900">
            {change?.id ?? '—'}
          </p>
        </div>
      </div>

      <dl className="mt-4 space-y-2.5 text-xs">
        <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:gap-3">
          <dt className="w-24 shrink-0 text-[10.5px] font-semibold uppercase tracking-[0.1em] text-slate-400">
            Routing
          </dt>
          <dd>
            <span
              className={cx(
                'inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-semibold',
                isCaseA
                  ? 'border-amber-200 bg-amber-50 text-amber-900'
                  : 'border-red-200 bg-red-50 text-red-800',
              )}
            >
              {incident.route}
            </span>
          </dd>
        </div>
        <div className="flex flex-col gap-1 sm:flex-row sm:items-baseline sm:gap-3">
          <dt className="w-24 shrink-0 text-[10.5px] font-semibold uppercase tracking-[0.1em] text-slate-400">
            Approval
          </dt>
          <dd className="leading-relaxed text-slate-600">
            {isCaseA ? (
              <>
                <span className="font-mono font-semibold text-slate-800">{change?.approvalRef}</span> · approved by{' '}
                {change?.approvedBy ?? 'CAB'} · actor{' '}
                <span className="font-mono text-slate-800">{change?.actor}</span>
              </>
            ) : (
              <>
                No ticket or CAB approval found · actor{' '}
                <span className="font-mono font-semibold text-slate-800">{change?.actor}</span> via{' '}
                <span className="font-mono">{change?.actorVia}</span>
              </>
            )}
          </dd>
        </div>
        <div className="flex flex-col gap-1 sm:flex-row sm:items-baseline sm:gap-3">
          <dt className="w-24 shrink-0 text-[10.5px] font-semibold uppercase tracking-[0.1em] text-slate-400">
            Evidence
          </dt>
          <dd className="flex flex-wrap items-center gap-x-2 gap-y-1 text-slate-600">
            <span className="font-mono font-semibold text-slate-800">{evidenceRange}</span>
            <span className="text-slate-300">·</span>
            <button
              type="button"
              onClick={() => onOpenEvidence(incident.code)}
              className="inline-flex items-center gap-1 font-semibold text-slate-700 underline decoration-slate-300 underline-offset-2 transition-colors hover:text-slate-900 hover:decoration-slate-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900 focus-visible:ring-offset-2"
            >
              View in Evidence Ledger
              <ArrowUpRight className="h-3.5 w-3.5" />
            </button>
          </dd>
        </div>
      </dl>

      {/* Decision controls */}
      <div className="mt-5 rounded-xl border border-slate-200 bg-slate-50/60 p-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-slate-400">
            Human decision
          </p>
          <p className="text-[10.5px] text-slate-400">Read-only · logged locally · no production writes</p>
        </div>
        <div className="mt-2.5 grid grid-cols-1 gap-2 sm:grid-cols-3">
          <DecisionButton
            action="Approved"
            label="Approve"
            icon={<Check className="h-4 w-4" />}
            active={decision === 'Approved'}
            activeClass="border-emerald-600 bg-emerald-600 text-white shadow-sm"
            idleClass="border-slate-200 bg-white text-slate-700 hover:border-emerald-300 hover:bg-emerald-50/50 hover:text-emerald-800"
            onClick={() => onDecision(incident.code, 'Approved')}
          />
          <DecisionButton
            action="Rejected"
            label="Reject"
            icon={<X className="h-4 w-4" />}
            active={decision === 'Rejected'}
            activeClass="border-red-600 bg-red-600 text-white shadow-sm"
            idleClass="border-slate-200 bg-white text-slate-700 hover:border-red-300 hover:bg-red-50/50 hover:text-red-800"
            onClick={() => onDecision(incident.code, 'Rejected')}
          />
          <DecisionButton
            action="Evidence Requested"
            label="Request Evidence"
            icon={<Search className="h-4 w-4" />}
            active={decision === 'Evidence Requested'}
            activeClass="border-amber-400 bg-amber-400 text-amber-950 shadow-sm"
            idleClass="border-slate-200 bg-white text-slate-700 hover:border-amber-300 hover:bg-amber-50/60 hover:text-amber-900"
            onClick={() => onDecision(incident.code, 'Evidence Requested')}
          />
        </div>
        <p className="mt-2.5 text-[11px] leading-relaxed text-slate-500" aria-live="polite">
          {lastEntry ? (
            <>
              <span className="font-semibold text-slate-700">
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
        <p className="mt-4 flex items-start gap-2.5 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-3 text-[11.5px] font-medium leading-relaxed text-slate-600">
          <ShieldAlert className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-600" aria-hidden="true" />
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
        'inline-flex items-center justify-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-semibold transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900 focus-visible:ring-offset-2',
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
        'whitespace-nowrap border-b border-slate-200 px-4 py-3 text-[10.5px] font-semibold uppercase tracking-[0.12em] text-slate-500',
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
  const flaggedAccent =
    classification === 'INC-A'
      ? 'border-l-amber-400'
      : classification === 'INC-B'
        ? 'border-l-red-500'
        : 'border-l-transparent';

  return (
    <tr
      onClick={flagged ? () => onOpen(policy.id) : undefined}
      className={cx(
        'border-b border-slate-100 border-l-2 transition-colors last:border-b-0',
        flaggedAccent,
        flagged ? 'cursor-pointer hover:bg-slate-50' : 'hover:bg-slate-50/40',
        selected && 'bg-slate-100/80 hover:bg-slate-100/80',
      )}
    >
      <td className="whitespace-nowrap px-4 py-3 pl-5">
        <span
          className={cx(
            'font-mono text-[13px] tabular-nums',
            flagged ? 'font-semibold text-slate-900' : 'font-medium text-slate-600',
          )}
        >
          {policy.id}
        </span>
      </td>
      <td className="whitespace-nowrap px-4 py-3 text-[13px] tabular-nums text-slate-600">
        {formatIsoDate(policy.issueDate)}
      </td>
      <td className="whitespace-nowrap px-4 py-3">
        <span className="inline-flex h-6 min-w-[34px] items-center justify-center rounded-md border border-slate-200 bg-slate-50 px-1.5 font-mono text-[11px] font-semibold text-slate-700">
          {policy.tier}
        </span>
      </td>
      <td className="whitespace-nowrap px-4 py-3 text-right font-mono text-[12.5px] tabular-nums text-slate-800">
        {formatMoney(policy.chargedPremium, currency)}
      </td>
      <td className="whitespace-nowrap px-4 py-3 text-right font-mono text-[12.5px] tabular-nums text-slate-700">
        {formatMoney(result.expectedPremium, currency)}
      </td>
      <td className="whitespace-nowrap px-4 py-3 text-right font-mono text-[12.5px] tabular-nums">
        {flagged ? (
          <span className={cx('font-semibold', variance > 0 ? 'text-red-600' : 'text-amber-600')}>
            {formatMoney(variance, currency, { signed: true })}
          </span>
        ) : (
          <span className="text-slate-400">{formatMoney(0, currency)}</span>
        )}
      </td>
      <td className="whitespace-nowrap px-4 py-3">
        {flagged && result.linkedChangeId ? (
          <Badge
            tone={incidentTone}
            className="font-mono"
            title={`${result.classificationLabel}${result.linkedChange ? ` · ${result.linkedChange.version}` : ''}`}
          >
            {result.linkedChangeId}
          </Badge>
        ) : (
          <span className="text-slate-300" aria-label="No linked change">
            —
          </span>
        )}
      </td>
      <td className="whitespace-nowrap px-4 py-3 pr-6 text-right">
        {flagged ? (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onOpen(policy.id);
            }}
            aria-label={`Open cause chain for Policy ${policy.id}`}
            className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-500 transition-colors hover:border-slate-400 hover:bg-slate-50 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900 focus-visible:ring-offset-2"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        ) : (
          <span className="text-[11px] font-medium text-slate-300">Clean</span>
        )}
      </td>
    </tr>
  );
}
