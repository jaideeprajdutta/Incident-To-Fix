import { useMemo, useState } from 'react';
import type { CSSProperties } from 'react';
import {
  ArrowUpRight,
  Banknote,
  CheckCircle2,
  FlaskConical,
  Info,
  MinusCircle,
  RotateCcw,
  Route,
  ShieldAlert,
  ShieldCheck,
  TriangleAlert,
  Users,
  XCircle,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import {
  GATE_PRESETS,
  normalizeFactor,
  simulateGate,
  type Currency,
  type GateSimulation,
  type RawPolicy,
  type RegressionLine,
} from '../engine';
import {
  formatFactor,
  formatMoney,
  formatNumber,
  formatSigned,
  formatSignedPct,
} from '../format';
import { Badge, Card, SectionHeading, cx } from './ui';

interface GateSimulatorProps {
  policies: RawPolicy[];
  currency: Currency;
  /** Actual Tab 2 INC-B totals, used in the helper note under the INC-B preset verdict. */
  incBExposure: number;
  incBCount: number;
}

const SIZE_MIN = 100;
const SIZE_MAX = 50000;
const SIZE_STEP = 100;
const FACTOR_MIN = 0.9;
const FACTOR_MAX = 1.35;
const FACTOR_STEP = 0.005;
const DEFAULT_SIZE = 100;
const DEFAULT_FACTOR = 1.15;

type PresetId = (typeof GATE_PRESETS)[number]['id'];

const PRESET_META: Record<PresetId, { icon: LucideIcon; idleIconClass: string }> = {
  'inc-a': { icon: TriangleAlert, idleIconClass: 'bg-amber-50 text-amber-600' },
  'inc-b': { icon: ShieldAlert, idleIconClass: 'bg-red-50 text-red-600' },
  fix: { icon: ShieldCheck, idleIconClass: 'bg-emerald-50 text-emerald-600' },
};

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function snapFactor(value: number): number {
  return normalizeFactor(clamp(Math.round(value / FACTOR_STEP) * FACTOR_STEP, FACTOR_MIN, FACTOR_MAX));
}

function trackStyle(percent: number): CSSProperties {
  const p = clamp(percent, 0, 100);
  return {
    background: `linear-gradient(to right, #0f172a 0%, #0f172a ${p}%, #e2e8f0 ${p}%, #e2e8f0 100%)`,
  };
}

export default function GateSimulator({
  policies,
  currency,
  incBExposure,
  incBCount,
}: GateSimulatorProps) {
  const [portfolioSize, setPortfolioSize] = useState(DEFAULT_SIZE);
  const [sizeText, setSizeText] = useState(String(DEFAULT_SIZE));
  const [candidateFactor, setCandidateFactor] = useState(DEFAULT_FACTOR);
  const [factorText, setFactorText] = useState(DEFAULT_FACTOR.toFixed(3));
  const [ticketPresent, setTicketPresent] = useState(true);

  const sim = useMemo(
    () => simulateGate({ portfolioSize, candidateTier4Factor: candidateFactor, ticketPresent }, policies),
    [portfolioSize, candidateFactor, ticketPresent, policies],
  );

  const blocked = sim.verdict === 'BLOCKED';
  const matchesRatified = Math.abs(sim.factorDelta) < 1e-9;
  const sizePercent = ((portfolioSize - SIZE_MIN) / (SIZE_MAX - SIZE_MIN)) * 100;
  const factorPercent = ((candidateFactor - FACTOR_MIN) / (FACTOR_MAX - FACTOR_MIN)) * 100;
  const ratifiedMarkerLeft = `calc(10px + (100% - 20px) * ${((1.225 - FACTOR_MIN) / (FACTOR_MAX - FACTOR_MIN)).toFixed(6)})`;

  const activePreset: PresetId | null =
    GATE_PRESETS.find(
      (p) =>
        Math.abs(p.candidateTier4Factor - candidateFactor) < 1e-9 && p.ticketPresent === ticketPresent,
    )?.id ?? null;

  const applyPreset = (id: PresetId) => {
    const preset = GATE_PRESETS.find((p) => p.id === id);
    if (!preset) return;
    setCandidateFactor(preset.candidateTier4Factor);
    setFactorText(preset.candidateTier4Factor.toFixed(3));
    setTicketPresent(preset.ticketPresent);
  };

  const resetAll = () => {
    setPortfolioSize(DEFAULT_SIZE);
    setSizeText(String(DEFAULT_SIZE));
    setCandidateFactor(DEFAULT_FACTOR);
    setFactorText(DEFAULT_FACTOR.toFixed(3));
    setTicketPresent(true);
  };

  const onSizeSlider = (raw: string) => {
    const value = Number(raw);
    setPortfolioSize(value);
    setSizeText(String(value));
  };

  const onSizeText = (raw: string) => {
    const cleaned = raw.replace(/[^\d]/g, '').slice(0, 5);
    setSizeText(cleaned);
    const n = Number(cleaned);
    if (cleaned !== '' && Number.isFinite(n) && n >= SIZE_MIN && n <= SIZE_MAX) {
      setPortfolioSize(Math.round(n));
    }
  };

  const commitSizeText = () => {
    const n = Number(sizeText);
    const next =
      sizeText.trim() !== '' && Number.isFinite(n) ? clamp(Math.round(n), SIZE_MIN, SIZE_MAX) : portfolioSize;
    setPortfolioSize(next);
    setSizeText(String(next));
  };

  const onFactorSlider = (raw: string) => {
    const next = snapFactor(Number(raw));
    setCandidateFactor(next);
    setFactorText(next.toFixed(3));
  };

  const onFactorText = (raw: string) => {
    const cleaned = raw.replace(/[^\d.]/g, '').replace(/(\..*)\./g, '$1');
    setFactorText(cleaned);
    const n = Number(cleaned);
    if (cleaned !== '' && Number.isFinite(n) && n >= FACTOR_MIN && n <= FACTOR_MAX) {
      setCandidateFactor(snapFactor(n));
    }
  };

  const commitFactorText = () => {
    const n = Number(factorText);
    const next =
      factorText.trim() !== '' && Number.isFinite(n) ? snapFactor(n) : candidateFactor;
    setCandidateFactor(next);
    setFactorText(next.toFixed(3));
  };

  return (
    <div className="animate-fade-up space-y-6">
      <SectionHeading
        eyebrow="Tab 01 · Pre-Deploy Gate & Impact Simulator"
        title="Stop a defective rate change before it ships."
        description="Configure a candidate Tier-4 factor and approval state. The deterministic gate re-prices the affected cohort, projects the financial exposure at your selected portfolio scale, and previews the regression test that should have caught it."
        right={
          <div className="flex flex-wrap gap-2">
            <Badge tone="slate" dot>
              Deterministic gate
            </Badge>
            <Badge tone="slate">Zero production writes</Badge>
          </div>
        }
      />

      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
        {/* ------------------------------ Controls ------------------------------ */}
        <Card className="lg:col-span-5">
          <div className="flex items-start justify-between gap-3 border-b border-slate-100 px-6 py-5">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-slate-400">
                Candidate change
              </p>
              <h3 className="mt-1 text-lg font-semibold tracking-[-0.015em] text-slate-900">
                Configure the gate
              </h3>
              <p className="mt-1 text-[13px] text-slate-500">
                Model one Tier-4 factor change before it reaches production.
              </p>
            </div>
            <button
              type="button"
              onClick={resetAll}
              className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-600 transition-colors hover:bg-slate-50 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900 focus-visible:ring-offset-2"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Reset
            </button>
          </div>

          <div className="divide-y divide-slate-100">
            {/* Portfolio size */}
            <div className="space-y-3 px-6 py-5">
              <div className="flex items-end justify-between gap-4">
                <div>
                  <label htmlFor="portfolio-size" className="text-sm font-semibold text-slate-800">
                    Portfolio Size
                  </label>
                  <p className="mt-0.5 text-xs text-slate-500">
                    Linear scale from the 100-policy synthetic book
                  </p>
                </div>
                <div className="flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 transition-colors focus-within:border-slate-400 focus-within:bg-white">
                  <input
                    id="portfolio-size"
                    type="text"
                    inputMode="numeric"
                    value={sizeText}
                    onChange={(e) => onSizeText(e.target.value)}
                    onBlur={commitSizeText}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') e.currentTarget.blur();
                    }}
                    className="w-[62px] bg-transparent text-right text-sm font-semibold tabular-nums text-slate-900 outline-none"
                    aria-describedby="portfolio-size-help"
                  />
                  <span className="text-xs text-slate-500">policies</span>
                </div>
              </div>
              <input
                type="range"
                min={SIZE_MIN}
                max={SIZE_MAX}
                step={SIZE_STEP}
                value={portfolioSize}
                onChange={(e) => onSizeSlider(e.target.value)}
                className="range"
                style={trackStyle(sizePercent)}
                aria-label="Portfolio size"
                aria-valuetext={`${portfolioSize.toLocaleString('en-US')} policies`}
              />
              <div className="flex justify-between text-[11px] font-medium tabular-nums text-slate-400">
                <span>100</span>
                <span>10k</span>
                <span>20k</span>
                <span>30k</span>
                <span>40k</span>
                <span>50k</span>
              </div>
              <p id="portfolio-size-help" className="sr-only">
                Slide or type a portfolio size between 100 and 50,000 policies.
              </p>
            </div>

            {/* Candidate Tier-4 factor */}
            <div className="space-y-3 px-6 py-5">
              <div className="flex items-end justify-between gap-4">
                <div>
                  <label htmlFor="t4-factor" className="text-sm font-semibold text-slate-800">
                    Candidate Tier-4 Factor
                  </label>
                  <p className="mt-0.5 text-xs text-slate-500">
                    Ratified spec pins Tier-4 at{' '}
                    <span className="font-mono font-semibold text-slate-700">1.225</span> (RR-TERR-01)
                  </p>
                </div>
                <input
                  id="t4-factor"
                  type="text"
                  inputMode="decimal"
                  value={factorText}
                  onChange={(e) => onFactorText(e.target.value)}
                  onBlur={commitFactorText}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') e.currentTarget.blur();
                  }}
                  className="w-[78px] rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-right font-mono text-sm font-semibold tabular-nums text-slate-900 outline-none transition-colors focus:border-slate-400 focus:bg-white"
                  aria-label="Candidate Tier-4 factor"
                />
              </div>
              <input
                type="range"
                min={FACTOR_MIN}
                max={FACTOR_MAX}
                step={FACTOR_STEP}
                value={candidateFactor}
                onChange={(e) => onFactorSlider(e.target.value)}
                className="range"
                style={trackStyle(factorPercent)}
                aria-label="Candidate Tier-4 factor"
                aria-valuetext={candidateFactor.toFixed(3)}
              />
              <div className="relative h-5">
                <span className="absolute left-0 top-0 text-[11px] font-medium tabular-nums text-slate-400">
                  0.900
                </span>
                <span
                  className="absolute top-0 flex -translate-x-1/2 items-center gap-1 whitespace-nowrap text-[11px] font-semibold tabular-nums text-emerald-700"
                  style={{ left: ratifiedMarkerLeft }}
                >
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" aria-hidden="true" />
                  Ratified 1.225
                </span>
                <span className="absolute right-0 top-0 text-[11px] font-medium tabular-nums text-slate-400">
                  1.350
                </span>
              </div>
              <div
                className={cx(
                  'flex items-start gap-2 rounded-lg border px-3 py-2 text-xs leading-relaxed',
                  matchesRatified
                    ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                    : ticketPresent
                      ? 'border-amber-200 bg-amber-50 text-amber-900'
                      : 'border-red-200 bg-red-50 text-red-800',
                )}
                role="status"
              >
                {matchesRatified ? (
                  <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                ) : (
                  <TriangleAlert className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                )}
                <span>
                  {matchesRatified ? (
                    'Matches the ratified spec — no factor deviation and no exposure.'
                  ) : (
                    <>
                      Deviation vs ratified:{' '}
                      <span className="font-mono font-semibold">{formatSigned(sim.factorDelta, 3)}</span> (
                      {formatSignedPct(sim.factorDeltaPct)}) — factor sits{' '}
                      {sim.factorDelta < 0 ? 'below' : 'above'} the ratified 1.225.
                    </>
                  )}
                </span>
              </div>
            </div>

            {/* Approval ticket */}
            <div className="px-6 py-5">
              <div
                className={cx(
                  'rounded-xl border p-4 transition-colors',
                  ticketPresent ? 'border-slate-200 bg-slate-50/70' : 'border-red-200 bg-red-50/50',
                )}
              >
                <div className="flex items-start justify-between gap-4">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span id="ticket-label" className="text-sm font-semibold text-slate-800">
                        Approval Ticket Present
                      </span>
                      <Badge tone={ticketPresent ? 'emerald' : 'red'} dot>
                        {ticketPresent ? 'CAB-APPR-2403' : 'Missing ticket'}
                      </Badge>
                    </div>
                    <p className="mt-1.5 text-xs leading-relaxed text-slate-500">
                      <span className="font-medium text-slate-700">On</span> = CHG-2403 ticket present →{' '}
                      <span className="font-semibold text-amber-700">Case A</span>.{' '}
                      <span className="font-medium text-slate-700">Off</span> = missing ticket →{' '}
                      <span className="font-semibold text-red-700">Case B</span>.
                    </p>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={ticketPresent}
                    aria-labelledby="ticket-label"
                    onClick={() => setTicketPresent((v) => !v)}
                    className={cx(
                      'relative mt-0.5 inline-flex h-6 w-11 shrink-0 items-center rounded-full px-[3px] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900 focus-visible:ring-offset-2',
                      ticketPresent ? 'bg-slate-900' : 'bg-red-500',
                    )}
                  >
                    <span
                      className={cx(
                        'inline-block h-[18px] w-[18px] rounded-full bg-white shadow-sm transition-transform duration-200',
                        ticketPresent ? 'translate-x-[20px]' : 'translate-x-0',
                      )}
                    />
                  </button>
                </div>
                <div
                  className={cx(
                    'mt-3 rounded-lg border px-3 py-2 text-xs font-medium leading-relaxed',
                    ticketPresent
                      ? 'border-amber-200/80 bg-amber-50 text-amber-900'
                      : 'border-red-200 bg-red-50 text-red-800',
                  )}
                >
                  {ticketPresent
                    ? 'Case A · Valid approval trail, wrong math → Route to Actuary & Engineering'
                    : 'Case B · Suspected Unauthorized Change — Escalate to Security'}
                </div>
              </div>
            </div>

            {/* Presets */}
            <div className="space-y-3 px-6 py-5">
              <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-slate-400">
                Quick presets
              </p>
              <div className="space-y-2">
                {GATE_PRESETS.map((preset) => {
                  const meta = PRESET_META[preset.id];
                  const Icon = meta.icon;
                  const active = activePreset === preset.id;
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => applyPreset(preset.id)}
                      aria-pressed={active}
                      className={cx(
                        'group flex w-full items-center gap-3 rounded-xl border px-3.5 py-2.5 text-left transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900 focus-visible:ring-offset-2',
                        active
                          ? 'border-slate-900 bg-slate-900 text-white shadow-sm'
                          : 'border-slate-200 bg-white text-slate-800 hover:border-slate-300 hover:bg-slate-50',
                      )}
                    >
                      <span
                        className={cx(
                          'flex h-8 w-8 shrink-0 items-center justify-center rounded-lg',
                          active ? 'bg-white/10 text-white' : meta.idleIconClass,
                        )}
                      >
                        <Icon className="h-4 w-4" />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block text-[13px] font-semibold leading-snug">
                          {preset.label}
                        </span>
                        <span
                          className={cx(
                            'mt-0.5 block text-[11px]',
                            active ? 'text-white/65' : 'text-slate-500',
                          )}
                        >
                          {preset.hint}
                        </span>
                      </span>
                      <ArrowUpRight
                        className={cx(
                          'h-4 w-4 shrink-0 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5',
                          active ? 'text-white/70' : 'text-slate-300',
                        )}
                      />
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          <div className="rounded-b-2xl border-t border-slate-100 bg-slate-50/70 px-6 py-4">
            <p className="text-[11.5px] leading-relaxed text-slate-500">
              <span className="font-semibold text-slate-600">Impact model:</span> the gate re-prices the{' '}
              {sim.baseScale.cohortPolicies}-policy Tier-4 cohort from the 100-policy book at the candidate
              factor, then scales exposure and affected count linearly to Portfolio Size. Presets load the
              factor and ticket state; Portfolio Size keeps your selected scale.
            </p>
          </div>
        </Card>

        {/* ------------------------------ Live output ------------------------------ */}
        <div className="space-y-5 lg:col-span-7">
          <VerdictBanner sim={sim} />

          {activePreset === 'inc-b' && (
            <p
              role="note"
              className="flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs font-medium leading-relaxed text-amber-900"
            >
              <Info className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" aria-hidden="true" />
              <span>
                Illustrative Tier-4 stress test ({formatMoney(sim.baseScale.exposure, currency)}). Tab 2&apos;s
                actual INC-B incident applies 0.95 to the policy adjustment factor (
                {formatMoney(incBExposure, currency)} across {incBCount} policies).
              </span>
            </p>
          )}

          {/* Metric cards */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <ExposureCard sim={sim} currency={currency} />
            <AffectedCard sim={sim} />
            <RoutingCard sim={sim} />
          </div>

          {/* Gate checks */}
          <Card className="p-5 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-slate-400">
                  Gate checks
                </p>
                <h3 className="mt-1 text-base font-semibold tracking-[-0.01em] text-slate-900">
                  Deterministic controls evaluated before deploy
                </h3>
              </div>
              <Badge tone={blocked ? 'red' : 'emerald'} dot>
                {blocked ? 'Deployment blocked' : 'All checks passed'}
              </Badge>
            </div>
            <ul className="mt-4 divide-y divide-slate-100">
              {sim.checks.map((check) => (
                <li key={check.id} className="flex items-start gap-3 py-3 first:pt-1 last:pb-0">
                  {check.status === 'pass' && (
                    <CheckCircle2 className="mt-0.5 h-[18px] w-[18px] shrink-0 text-emerald-600" />
                  )}
                  {check.status === 'fail' && (
                    <XCircle className="mt-0.5 h-[18px] w-[18px] shrink-0 text-red-600" />
                  )}
                  {check.status === 'na' && (
                    <MinusCircle className="mt-0.5 h-[18px] w-[18px] shrink-0 text-slate-400" />
                  )}
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
                      <p className="text-sm font-medium text-slate-800">{check.label}</p>
                      <span
                        className={cx(
                          'text-[10px] font-bold uppercase tracking-[0.12em]',
                          check.status === 'pass'
                            ? 'text-emerald-600'
                            : check.status === 'fail'
                              ? 'text-red-600'
                              : 'text-slate-400',
                        )}
                      >
                        {check.status === 'pass' ? 'Pass' : check.status === 'fail' ? 'Fail' : 'Not required'}
                      </span>
                    </div>
                    <p className="mt-0.5 text-xs leading-relaxed text-slate-500">{check.detail}</p>
                  </div>
                </li>
              ))}
            </ul>
          </Card>

          {/* Regression preview */}
          <RegressionPreviewCard sim={sim} currency={currency} />
        </div>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */

function VerdictBanner({ sim }: { sim: GateSimulation }) {
  const blocked = sim.verdict === 'BLOCKED';
  return (
    <div
      className={cx(
        'relative overflow-hidden rounded-2xl px-6 py-6 text-white shadow-lg sm:px-7 sm:py-7',
        blocked
          ? 'bg-gradient-to-br from-red-600 via-red-600 to-rose-700 shadow-red-900/15'
          : 'bg-gradient-to-br from-emerald-600 via-emerald-600 to-teal-700 shadow-emerald-900/15',
      )}
      role="status"
      aria-live="polite"
    >
      <div
        className="pointer-events-none absolute -right-20 -top-28 h-72 w-72 rounded-full border-[28px] border-white/10"
        aria-hidden="true"
      />
      <div
        className="pointer-events-none absolute -bottom-28 right-28 h-56 w-56 rounded-full border-[20px] border-white/[0.06]"
        aria-hidden="true"
      />
      <div className="relative flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-4">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-white/15 ring-1 ring-inset ring-white/25">
            {blocked ? (
              <ShieldAlert className="h-7 w-7" strokeWidth={2} />
            ) : (
              <ShieldCheck className="h-7 w-7" strokeWidth={2} />
            )}
          </div>
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-white/70">
              Pre-deploy gate · verdict
            </p>
            <h2 className="mt-1.5 text-5xl font-bold leading-[0.95] tracking-[-0.035em] sm:text-[56px]">
              {sim.verdictHeadline}
            </h2>
            <p className="mt-3 max-w-xl text-[13px] leading-relaxed text-white/85">{sim.verdictDetail}</p>
          </div>
        </div>
        <div className="shrink-0 self-start sm:self-center">
          <div className="rounded-xl bg-white/10 px-4 py-3 ring-1 ring-inset ring-white/20 backdrop-blur-sm">
            <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-white/65">
              Candidate Tier-4
            </p>
            <p className="mt-0.5 font-mono text-[26px] font-semibold leading-tight tabular-nums">
              {formatFactor(sim.candidateTier4Factor)}
            </p>
            <p className="mt-0.5 text-[11px] text-white/75">
              Ratified {formatFactor(sim.ratifiedTier4Factor)}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

function ExposureCard({ sim, currency }: { sim: GateSimulation; currency: Currency }) {
  const allowed = sim.verdict === 'ALLOWED';
  const direction = sim.projected.direction;
  const tone: 'emerald' | 'red' | 'amber' = allowed ? 'emerald' : direction === 'overcharge' ? 'amber' : 'red';
  const iconClass =
    tone === 'emerald'
      ? 'bg-emerald-50 text-emerald-600'
      : tone === 'amber'
        ? 'bg-amber-50 text-amber-600'
        : 'bg-red-50 text-red-600';
  const sub =
    direction === 'none'
      ? 'No variance against the ratified spec'
      : direction === 'shortfall'
        ? 'Potential undercharge shortfall (carrier exposure)'
        : 'Potential overcharge — refund exposure (policyholder)';

  return (
    <Card className="p-5">
      <div className="flex items-center justify-between gap-2">
        <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-slate-400">
          Projected exposure
        </p>
        <span className={cx('flex h-8 w-8 items-center justify-center rounded-lg', iconClass)}>
          <Banknote className="h-4 w-4" />
        </span>
      </div>
      <p
        className={cx(
          'mt-3 text-[28px] font-semibold leading-none tracking-[-0.025em] tabular-nums',
          allowed ? 'text-emerald-700' : 'text-slate-900',
        )}
      >
        {formatMoney(sim.projected.exposure, currency)}
      </p>
      <p className="mt-2.5 text-xs font-medium text-slate-600">{sub}</p>
      <p className="mt-1 text-[11px] leading-relaxed text-slate-400">
        {formatMoney(sim.baseScale.exposure, currency)} at 100-policy base scale · linear projection to{' '}
        {formatNumber(sim.projected.portfolioSize)} policies
      </p>
    </Card>
  );
}

function AffectedCard({ sim }: { sim: GateSimulation }) {
  const allowed = sim.verdict === 'ALLOWED';
  return (
    <Card className="p-5">
      <div className="flex items-center justify-between gap-2">
        <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-slate-400">
          Affected policies
        </p>
        <span
          className={cx(
            'flex h-8 w-8 items-center justify-center rounded-lg',
            allowed ? 'bg-emerald-50 text-emerald-600' : 'bg-slate-100 text-slate-600',
          )}
        >
          <Users className="h-4 w-4" />
        </span>
      </div>
      <p className="mt-3 flex items-baseline gap-2">
        <span
          className={cx(
            'text-[28px] font-semibold leading-none tracking-[-0.025em] tabular-nums',
            allowed ? 'text-emerald-700' : 'text-slate-900',
          )}
        >
          {formatNumber(sim.projected.affectedPolicies)}
        </span>
        <span className="text-xs font-medium tabular-nums text-slate-400">
          / {formatNumber(sim.projected.portfolioSize)}
        </span>
      </p>
      <p className="mt-2.5 text-xs font-medium text-slate-600">
        {formatNumber(sim.baseScale.affectedPolicies)} of {sim.baseScale.cohortPolicies} Tier-4 cohort
        policies affected at base scale
      </p>
      <p className="mt-1 text-[11px] leading-relaxed text-slate-400">
        Non-Tier-4 policies and the 10 control policies carry zero variance.
      </p>
    </Card>
  );
}

function RoutingCard({ sim }: { sim: GateSimulation }) {
  const allowed = sim.verdict === 'ALLOWED';
  const tone = allowed ? 'emerald' : sim.routeTone;
  const routeClasses =
    tone === 'emerald'
      ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
      : tone === 'amber'
        ? 'border-amber-200 bg-amber-50 text-amber-900'
        : 'border-red-200 bg-red-50 text-red-800';
  const iconWrap =
    tone === 'emerald'
      ? 'bg-emerald-50 text-emerald-600'
      : tone === 'amber'
        ? 'bg-amber-50 text-amber-600'
        : 'bg-red-50 text-red-600';

  return (
    <Card className="p-5">
      <div className="flex items-center justify-between gap-2">
        <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-slate-400">Routing</p>
        <span className={cx('flex h-8 w-8 items-center justify-center rounded-lg', iconWrap)}>
          <Route className="h-4 w-4" />
        </span>
      </div>
      <div
        className={cx(
          'mt-3 inline-flex items-start gap-2 rounded-xl border px-3 py-2 text-[13px] font-semibold leading-snug',
          routeClasses,
        )}
      >
        {allowed ? (
          <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0" />
        ) : sim.caseType === 'B' ? (
          <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />
        ) : (
          <ArrowUpRight className="mt-0.5 h-4 w-4 shrink-0" />
        )}
        <span>{sim.route}</span>
      </div>
      <p className="mt-2.5 text-xs font-medium leading-relaxed text-slate-600">
        {sim.classificationLabel}
      </p>
      <p className="mt-1 text-[11px] leading-relaxed text-slate-400">
        {allowed
          ? 'No human escalation needed — the change matches the ratified spec.'
          : sim.caseType === 'A'
            ? 'Human approval required before any corrective action is applied.'
            : 'Missing authorization evidence is a control gap — escalate to Security; no motive is asserted.'}
      </p>
    </Card>
  );
}

function RegressionRow({
  status,
  label,
  expression,
  currency,
  highlight = false,
}: {
  status: 'PASS' | 'FAIL';
  label: string;
  expression: { left: number; op: '==' | '!='; right: number };
  currency: Currency;
  highlight?: boolean;
}) {
  const pass = status === 'PASS';
  return (
    <div
      className={cx(
        'flex flex-wrap items-center gap-x-3 gap-y-1.5 rounded-lg px-2.5 py-2',
        highlight ? 'bg-white/[0.06] ring-1 ring-inset ring-white/10' : '',
      )}
    >
      <span
        className={cx(
          'inline-flex w-[46px] shrink-0 justify-center rounded-md px-1.5 py-0.5 text-[10px] font-bold tracking-[0.08em] ring-1 ring-inset',
          pass
            ? 'bg-emerald-500/15 text-emerald-300 ring-emerald-400/30'
            : 'bg-red-500/15 text-red-300 ring-red-400/30',
        )}
      >
        {status}
      </span>
      <span className="text-[12px] text-slate-400">{label}</span>
      <span
        className={cx(
          'ml-auto whitespace-nowrap text-[12.5px] font-semibold tabular-nums',
          pass ? 'text-emerald-300' : 'text-red-300',
        )}
      >
        {formatMoney(expression.left, currency)} {expression.op}{' '}
        {formatMoney(expression.right, currency)}
      </span>
    </div>
  );
}

function RegressionPreviewCard({ sim, currency }: { sim: GateSimulation; currency: Currency }) {
  const reg = sim.regression;
  const line = (l: RegressionLine) => ({
    left: l.charged,
    op: (l.passed ? '==' : '!=') as '==' | '!=',
    right: l.expected,
  });

  return (
    <Card className="p-5 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-slate-600">
            <FlaskConical className="h-[18px] w-[18px]" />
          </span>
          <div>
            <h3 className="text-base font-semibold tracking-[-0.01em] text-slate-900">
              Regression test preview
            </h3>
            <p className="mt-0.5 text-xs text-slate-500">
              Policy {reg.policyId} · {reg.tier} · base {formatMoney(reg.basePremium, currency)} ·
              expected {formatMoney(reg.expected, currency)}
            </p>
          </div>
        </div>
        <Badge tone={reg.onCandidate.passed ? 'emerald' : 'red'} dot>
          {reg.onCandidate.passed ? 'Candidate passes' : 'Candidate fails'}
        </Badge>
      </div>

      <div className="mt-4 overflow-hidden rounded-xl border border-slate-800 bg-slate-950 p-4">
        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500">
          <span className="font-mono">regression.spec.ts · policy-1042-tier4</span>
          <span className="font-mono">expected = round(base × 1.225 × 1.00)</span>
        </div>
        <div className="mt-3 space-y-1.5 font-mono">
          <RegressionRow
            status={reg.onV24.passed ? 'PASS' : 'FAIL'}
            label={`${reg.onV24.version} · defect config (T4 ${formatFactor(reg.onV24.factor)})`}
            expression={line(reg.onV24)}
            currency={currency}
          />
          <RegressionRow
            status={reg.onV243.passed ? 'PASS' : 'FAIL'}
            label={`${reg.onV243.version} · hotfix (T4 ${formatFactor(reg.onV243.factor)})`}
            expression={line(reg.onV243)}
            currency={currency}
          />
          <div className="!my-2.5 border-t border-dashed border-slate-800" />
          <RegressionRow
            status={reg.onCandidate.passed ? 'PASS' : 'FAIL'}
            label={`Candidate · T4 ${formatFactor(reg.onCandidate.factor)} · gate check`}
            expression={line(reg.onCandidate)}
            currency={currency}
            highlight
          />
        </div>
      </div>
      <p className="mt-3 text-xs leading-relaxed text-slate-500">
        Policy {reg.policyId} must be charged{' '}
        <span className="font-mono font-semibold text-slate-700">
          round({formatMoney(reg.basePremium, currency)} × 1.225 × 1.00) = {formatMoney(reg.expected, currency)}
        </span>
        . The defect configuration v2.4 fails (
        {formatMoney(reg.onV24.charged, currency)} != {formatMoney(reg.onV24.expected, currency)}); the v2.4.3
        hotfix passes ({formatMoney(reg.onV243.charged, currency)} == {formatMoney(reg.onV243.expected, currency)}
        ). Any candidate that misprices Policy {reg.policyId} is blocked before deploy.
      </p>
    </Card>
  );
}
