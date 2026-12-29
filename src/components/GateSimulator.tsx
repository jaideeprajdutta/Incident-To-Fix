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
  'inc-a': { icon: TriangleAlert, idleIconClass: 'bg-warn-tint text-warn' },
  'inc-b': { icon: ShieldAlert, idleIconClass: 'bg-bad-tint text-bad' },
  fix: { icon: ShieldCheck, idleIconClass: 'bg-good-tint text-good' },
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
    background: `linear-gradient(to right, #121c31 0%, #121c31 ${p}%, #e7e6e4 ${p}%, #e7e6e4 100%)`,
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
    <div className="animate-fade-up space-y-7 sm:space-y-9">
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

      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12 lg:gap-8">
        {/* ------------------------------ Controls ------------------------------ */}
        <Card className="overflow-hidden lg:col-span-5">
          <div className="flex items-start justify-between gap-3 border-b border-hairline px-5 py-5 sm:px-6 sm:py-6">
            <div>
              <p className="text-[11px] font-medium uppercase leading-4 text-ink-soft">Candidate change</p>
              <h3 className="mt-1.5 font-display text-download-title font-normal text-ink-strong">
                Configure the gate
              </h3>
              <p className="mt-1 text-small text-ink-muted">
                Model one Tier-4 factor change before it reaches production.
              </p>
            </div>
            <button type="button" onClick={resetAll} className="btn-ghost -mr-2 shrink-0">
              <RotateCcw className="h-3.5 w-3.5 text-ink-soft" />
              Reset
            </button>
          </div>

          <div className="divide-y divide-hairline">
            {/* Portfolio size */}
            <div className="space-y-3.5 px-5 py-5 sm:px-6 sm:py-6">
              <div className="flex items-end justify-between gap-4">
                <div>
                  <label htmlFor="portfolio-size" className="text-caption font-medium text-ink-strong">
                    Portfolio Size
                  </label>
                  <p className="mt-0.5 text-micro leading-[18px] text-ink-muted">
                    Linear scale from the 100-policy synthetic book
                  </p>
                </div>
                <div className="flex items-center gap-1.5 rounded-card border border-hairline bg-canvas px-3 py-1.5 transition-colors focus-within:border-primary/60 focus-within:bg-white focus-within:shadow-[0_0_0_3px_rgba(65,118,230,0.12)]">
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
                    className="w-[62px] bg-transparent text-right text-caption font-medium tabular-nums text-ink-strong outline-none"
                    aria-describedby="portfolio-size-help"
                  />
                  <span className="text-micro text-ink-muted">policies</span>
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
              <div className="flex justify-between text-[11px] font-medium tabular-nums leading-4 text-ink-soft">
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
            <div className="space-y-3.5 px-5 py-5 sm:px-6 sm:py-6">
              <div className="flex items-end justify-between gap-4">
                <div>
                  <label htmlFor="t4-factor" className="text-caption font-medium text-ink-strong">
                    Candidate Tier-4 Factor
                  </label>
                  <p className="mt-0.5 text-micro leading-[18px] text-ink-muted">
                    Ratified spec pins Tier-4 at{' '}
                    <span className="font-mono font-medium text-ink-strong">1.225</span> (RR-TERR-01)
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
                  className="field w-[86px] px-3 py-1.5 text-right font-mono text-caption font-medium tabular-nums"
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
                <span className="absolute left-0 top-0 text-[11px] font-medium tabular-nums leading-4 text-ink-soft">
                  0.900
                </span>
                <span
                  className="absolute top-0 flex -translate-x-1/2 items-center gap-1 whitespace-nowrap text-[11px] font-medium tabular-nums leading-4 text-good"
                  style={{ left: ratifiedMarkerLeft }}
                >
                  <span className="h-1.5 w-1.5 rounded-full bg-good" aria-hidden="true" />
                  Ratified 1.225
                </span>
                <span className="absolute right-0 top-0 text-[11px] font-medium tabular-nums leading-4 text-ink-soft">
                  1.350
                </span>
              </div>
              <div
                className={cx(
                  'flex items-start gap-2 rounded-card border px-3.5 py-2.5 text-micro leading-[18px]',
                  matchesRatified
                    ? 'border-good-border bg-good-tint text-good'
                    : ticketPresent
                      ? 'border-warn-border bg-warn-tint text-warn'
                      : 'border-bad-border bg-bad-tint text-bad',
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
                      <span className="font-mono font-medium">{formatSigned(sim.factorDelta, 3)}</span> (
                      {formatSignedPct(sim.factorDeltaPct)}) — factor sits{' '}
                      {sim.factorDelta < 0 ? 'below' : 'above'} the ratified 1.225.
                    </>
                  )}
                </span>
              </div>
            </div>

            {/* Approval ticket */}
            <div className="px-5 py-5 sm:px-6 sm:py-6">
              <div
                className={cx(
                  'rounded-panel border p-4 transition-colors sm:p-5',
                  ticketPresent ? 'border-hairline bg-canvas/70' : 'border-bad-border bg-bad-tint/60',
                )}
              >
                <div className="flex items-start justify-between gap-4">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span id="ticket-label" className="text-caption font-medium text-ink-strong">
                        Approval Ticket Present
                      </span>
                      <Badge tone={ticketPresent ? 'emerald' : 'red'} dot>
                        {ticketPresent ? 'CAB-APPR-2403' : 'Missing ticket'}
                      </Badge>
                    </div>
                    <p className="mt-2 text-micro leading-[18px] text-ink-muted">
                      <span className="font-medium text-ink-strong">On</span> = CHG-2403 ticket present →{' '}
                      <span className="font-medium text-warn">Case A</span>.{' '}
                      <span className="font-medium text-ink-strong">Off</span> = missing ticket →{' '}
                      <span className="font-medium text-bad">Case B</span>.
                    </p>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={ticketPresent}
                    aria-labelledby="ticket-label"
                    onClick={() => setTicketPresent((v) => !v)}
                    className={cx(
                      'relative mt-0.5 inline-flex h-6 w-11 shrink-0 items-center rounded-full px-[3px] transition-colors',
                      ticketPresent ? 'bg-ink-strong' : 'bg-bad',
                    )}
                  >
                    <span
                      className={cx(
                        'inline-block h-[18px] w-[18px] rounded-full bg-white shadow-l1 transition-transform duration-200',
                        ticketPresent ? 'translate-x-[20px]' : 'translate-x-0',
                      )}
                    />
                  </button>
                </div>
                <div
                  className={cx(
                    'mt-3.5 rounded-card border px-3.5 py-2.5 text-micro font-medium leading-[18px]',
                    ticketPresent
                      ? 'border-warn-border bg-warn-tint text-warn'
                      : 'border-bad-border bg-bad-tint text-bad',
                  )}
                >
                  {ticketPresent
                    ? 'Case A · Valid approval trail, wrong math → Route to Actuary & Engineering'
                    : 'Case B · Suspected Unauthorized Change — Escalate to Security'}
                </div>
              </div>
            </div>

            {/* Presets */}
            <div className="space-y-3.5 px-5 py-5 sm:px-6 sm:py-6">
              <p className="text-[11px] font-medium uppercase leading-4 text-ink-soft">Quick presets</p>
              <div className="space-y-2.5">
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
                        'group flex w-full items-center gap-3 rounded-panel border px-3.5 py-3 text-left transition-all',
                        active
                          ? 'border-button-dark bg-button-dark text-white'
                          : 'border-hairline bg-white text-ink-strong hover:border-pill-border hover:bg-canvas',
                      )}
                    >
                      <span
                        className={cx(
                          'flex h-9 w-9 shrink-0 items-center justify-center rounded-card',
                          active ? 'bg-white/10 text-white' : meta.idleIconClass,
                        )}
                      >
                        <Icon className="h-4 w-4" />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block text-caption font-medium leading-[21px]">
                          {preset.label}
                        </span>
                        <span
                          className={cx(
                            'mt-0.5 block text-micro leading-[18px]',
                            active ? 'text-white/60' : 'text-ink-muted',
                          )}
                        >
                          {preset.hint}
                        </span>
                      </span>
                      <ArrowUpRight
                        className={cx(
                          'h-4 w-4 shrink-0 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5',
                          active ? 'text-white/70' : 'text-ink-soft',
                        )}
                      />
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          <div className="border-t border-hairline bg-canvas/70 px-5 py-4 sm:px-6">
            <p className="text-[11.5px] leading-[18px] text-ink-muted">
              <span className="font-medium text-ink-strong">Impact model:</span> the gate re-prices the{' '}
              {sim.baseScale.cohortPolicies}-policy Tier-4 cohort from the 100-policy book at the candidate
              factor, then scales exposure and affected count linearly to Portfolio Size. Presets load the
              factor and ticket state; Portfolio Size keeps your selected scale.
            </p>
          </div>
        </Card>

        {/* ------------------------------ Live output ------------------------------ */}
        <div className="space-y-5 sm:space-y-6 lg:col-span-7">
          <VerdictBanner sim={sim} />

          {activePreset === 'inc-b' && (
            <p
              role="note"
              className="flex items-start gap-2.5 rounded-panel border border-warn-border bg-warn-tint px-4 py-3.5 text-micro font-medium leading-[18px] text-warn"
            >
              <Info className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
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
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-[11px] font-medium uppercase leading-4 text-ink-soft">Gate checks</p>
                <h3 className="mt-1.5 font-display text-card-title font-normal text-ink-strong">
                  Deterministic controls evaluated before deploy
                </h3>
              </div>
              <Badge tone={blocked ? 'red' : 'emerald'} dot>
                {blocked ? 'Deployment blocked' : 'All checks passed'}
              </Badge>
            </div>
            <ul className="mt-4 divide-y divide-hairline border-t border-hairline">
              {sim.checks.map((check) => (
                <li key={check.id} className="flex items-start gap-3 py-3.5 last:pb-0">
                  {check.status === 'pass' && (
                    <CheckCircle2 className="mt-0.5 h-[18px] w-[18px] shrink-0 text-good" />
                  )}
                  {check.status === 'fail' && (
                    <XCircle className="mt-0.5 h-[18px] w-[18px] shrink-0 text-bad" />
                  )}
                  {check.status === 'na' && (
                    <MinusCircle className="mt-0.5 h-[18px] w-[18px] shrink-0 text-ink-soft" />
                  )}
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
                      <p className="text-caption font-medium text-ink-strong">{check.label}</p>
                      <span
                        className={cx(
                          'text-[10.5px] font-medium uppercase leading-4',
                          check.status === 'pass'
                            ? 'text-good'
                            : check.status === 'fail'
                              ? 'text-bad'
                              : 'text-ink-soft',
                        )}
                      >
                        {check.status === 'pass' ? 'Pass' : check.status === 'fail' ? 'Fail' : 'Not required'}
                      </span>
                    </div>
                    <p className="mt-1 text-micro leading-[18px] text-ink-muted">{check.detail}</p>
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
      data-tone={blocked ? 'bad' : 'good'}
      className="harness-panel surface-dark px-6 py-7 sm:px-8 sm:py-8"
      role="status"
      aria-live="polite"
    >
      <div className="flex flex-col gap-6 sm:flex-row sm:items-end sm:justify-between">
        <div className="flex items-start gap-4 sm:gap-5">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-panel border border-white/10 bg-white/[0.06] text-white">
            {blocked ? (
              <ShieldAlert className="h-6 w-6" strokeWidth={1.8} />
            ) : (
              <ShieldCheck className="h-6 w-6" strokeWidth={1.8} />
            )}
          </div>
          <div className="min-w-0">
            <p className="text-[11px] font-medium uppercase leading-4 text-white/55">
              Pre-deploy gate · verdict
            </p>
            <h2 className="mt-3 font-display text-[42px] font-normal leading-[1.1] tracking-[-0.02em] text-white sm:text-[52px]">
              {sim.verdictHeadline}
            </h2>
            <p className="mt-4 max-w-xl text-caption leading-[21px] text-white/70">{sim.verdictDetail}</p>
          </div>
        </div>
        <div className="shrink-0 self-start sm:self-end">
          <div className="min-w-[164px] rounded-panel border border-white/10 bg-white/[0.05] px-4 py-3.5 backdrop-blur-sm">
            <p className="text-[10.5px] font-medium uppercase leading-4 text-white/50">Candidate Tier-4</p>
            <p className="mt-1.5 font-mono text-[28px] font-medium leading-none tabular-nums text-white">
              {formatFactor(sim.candidateTier4Factor)}
            </p>
            <p className="mt-2 text-[11px] leading-4 text-white/55">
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
      ? 'bg-good-tint text-good'
      : tone === 'amber'
        ? 'bg-warn-tint text-warn'
        : 'bg-bad-tint text-bad';
  const sub =
    direction === 'none'
      ? 'No variance against the ratified spec'
      : direction === 'shortfall'
        ? 'Potential undercharge shortfall (carrier exposure)'
        : 'Potential overcharge — refund exposure (policyholder)';

  return (
    <Card className="flex flex-col p-5">
      <div className="flex items-center justify-between gap-2">
        <p className="text-[11px] font-medium uppercase leading-4 text-ink-soft">Projected exposure</p>
        <span className={cx('flex h-8 w-8 items-center justify-center rounded-[10px]', iconClass)}>
          <Banknote className="h-4 w-4" />
        </span>
      </div>
      <p
        className={cx(
          'mt-4 font-display text-[30px] font-normal leading-none tracking-[-0.02em] tabular-nums',
          allowed ? 'text-good' : 'text-ink-strong',
        )}
      >
        {formatMoney(sim.projected.exposure, currency)}
      </p>
      <p className="mt-3 text-micro font-medium leading-[18px] text-ink">{sub}</p>
      <p className="mt-1.5 text-[11px] leading-[17px] text-ink-soft">
        {formatMoney(sim.baseScale.exposure, currency)} at 100-policy base scale · linear projection to{' '}
        {formatNumber(sim.projected.portfolioSize)} policies
      </p>
    </Card>
  );
}

function AffectedCard({ sim }: { sim: GateSimulation }) {
  const allowed = sim.verdict === 'ALLOWED';
  return (
    <Card className="flex flex-col p-5">
      <div className="flex items-center justify-between gap-2">
        <p className="text-[11px] font-medium uppercase leading-4 text-ink-soft">Affected policies</p>
        <span
          className={cx(
            'flex h-8 w-8 items-center justify-center rounded-[10px]',
            allowed ? 'bg-good-tint text-good' : 'bg-pill-fill text-ink-muted',
          )}
        >
          <Users className="h-4 w-4" />
        </span>
      </div>
      <p className="mt-4 flex items-baseline gap-2">
        <span
          className={cx(
            'font-display text-[30px] font-normal leading-none tracking-[-0.02em] tabular-nums',
            allowed ? 'text-good' : 'text-ink-strong',
          )}
        >
          {formatNumber(sim.projected.affectedPolicies)}
        </span>
        <span className="text-micro font-medium tabular-nums text-ink-soft">
          / {formatNumber(sim.projected.portfolioSize)}
        </span>
      </p>
      <p className="mt-3 text-micro font-medium leading-[18px] text-ink">
        {formatNumber(sim.baseScale.affectedPolicies)} of {sim.baseScale.cohortPolicies} Tier-4 cohort
        policies affected at base scale
      </p>
      <p className="mt-1.5 text-[11px] leading-[17px] text-ink-soft">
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
      ? 'border-good-border bg-good-tint text-good'
      : tone === 'amber'
        ? 'border-warn-border bg-warn-tint text-warn'
        : 'border-bad-border bg-bad-tint text-bad';
  const iconWrap =
    tone === 'emerald'
      ? 'bg-good-tint text-good'
      : tone === 'amber'
        ? 'bg-warn-tint text-warn'
        : 'bg-bad-tint text-bad';

  return (
    <Card className="flex flex-col p-5">
      <div className="flex items-center justify-between gap-2">
        <p className="text-[11px] font-medium uppercase leading-4 text-ink-soft">Routing</p>
        <span className={cx('flex h-8 w-8 items-center justify-center rounded-[10px]', iconWrap)}>
          <Route className="h-4 w-4" />
        </span>
      </div>
      <div
        className={cx(
          'mt-4 inline-flex items-start gap-2 self-start rounded-card border px-3.5 py-2.5 text-caption font-medium leading-[21px]',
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
      <p className="mt-3 text-micro font-medium leading-[18px] text-ink">{sim.classificationLabel}</p>
      <p className="mt-1.5 text-[11px] leading-[17px] text-ink-soft">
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
        'flex flex-wrap items-center gap-x-3 gap-y-1.5 rounded-[8px] px-2.5 py-2',
        highlight ? 'bg-white/[0.06] ring-1 ring-inset ring-white/10' : '',
      )}
    >
      <span
        className={cx(
          'inline-flex h-[22px] w-[46px] shrink-0 items-center justify-center rounded-[6px] px-1.5 text-[10px] font-medium leading-none',
          pass ? 'bg-good-dark/15 text-good-dark' : 'bg-bad-dark/15 text-bad-dark',
        )}
      >
        {status}
      </span>
      <span className="code-muted text-[11.5px] leading-4">{label}</span>
      <span
        className={cx(
          'ml-auto whitespace-nowrap text-[12px] font-medium leading-4 tabular-nums',
          pass ? 'code-good' : 'code-bad',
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
        <div className="flex items-start gap-3.5">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-card bg-pill-fill text-ink-muted">
            <FlaskConical className="h-[18px] w-[18px]" />
          </span>
          <div>
            <h3 className="font-display text-download-title font-normal text-ink-strong">
              Regression test preview
            </h3>
            <p className="mt-0.5 text-micro leading-[18px] text-ink-muted">
              Policy {reg.policyId} · {reg.tier} · base {formatMoney(reg.basePremium, currency)} ·
              expected {formatMoney(reg.expected, currency)}
            </p>
          </div>
        </div>
        <Badge tone={reg.onCandidate.passed ? 'emerald' : 'red'} dot>
          {reg.onCandidate.passed ? 'Candidate passes' : 'Candidate fails'}
        </Badge>
      </div>

      <div className="code-block mt-5">
        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] leading-4">
          <span className="font-mono">
            <span className="code-prompt">$</span>{' '}
            <span className="text-white/85">regression.spec.ts</span>{' '}
            <span className="code-muted">· policy-1042-tier4</span>
          </span>
          <span className="code-muted font-mono">expected = round(base × 1.225 × 1.00)</span>
        </div>
        <div className="mt-3.5 space-y-1.5 font-mono">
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
          <div className="!my-3 border-t border-dashed border-white/[0.12]" />
          <RegressionRow
            status={reg.onCandidate.passed ? 'PASS' : 'FAIL'}
            label={`Candidate · T4 ${formatFactor(reg.onCandidate.factor)} · gate check`}
            expression={line(reg.onCandidate)}
            currency={currency}
            highlight
          />
        </div>
      </div>
      <p className="mt-4 text-micro leading-[18px] text-ink-muted">
        Policy {reg.policyId} must be charged{' '}
        <span className="font-mono font-medium text-ink-strong">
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
