import { useMemo, useState } from 'react';
import type { CSSProperties } from 'react';
import {
  ArrowUpRight,
  Check,
  CheckCircle2,
  ChevronDown,
  FlaskConical,
  MinusCircle,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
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
} from '../format';
import { Card, SectionHeading, cx } from './ui';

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
  const [detailsOpen, setDetailsOpen] = useState(false);

  const sim = useMemo(
    () => simulateGate({ portfolioSize, candidateTier4Factor: candidateFactor, ticketPresent }, policies),
    [portfolioSize, candidateFactor, ticketPresent, policies],
  );

  const sizePercent = ((portfolioSize - SIZE_MIN) / (SIZE_MAX - SIZE_MIN)) * 100;
  const factorPercent = ((candidateFactor - FACTOR_MIN) / (FACTOR_MAX - FACTOR_MIN)) * 100;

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
    <div className="animate-fade-up space-y-8">
      <SectionHeading
        eyebrow="Tab 01 · Pre-Deploy Gate & Impact Simulator"
        title="Stop a defective rate change before it ships."
        description="Configure a candidate Tier-4 factor and approval state. The deterministic gate re-prices the affected cohort, projects the financial exposure at your selected portfolio scale, and previews the regression test that should have caught it."
      />

      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
        {/* ------------------------------ Controls ------------------------------ */}
        <Card className="lg:col-span-5">
          <div className="px-4 pb-1 pt-5 sm:px-6 sm:pt-6">
            <h3 className="font-display text-card-title font-normal text-ink-strong">Release Parameters</h3>
          </div>

          <div className="space-y-6 px-4 pb-5 pt-4 sm:px-6 sm:pb-6">
            {/* Portfolio size */}
            <div>
              <div className="flex items-center justify-between gap-4">
                <label htmlFor="portfolio-size" className="text-caption font-medium text-ink-strong">
                  Portfolio Size
                </label>
                <div className="flex items-center gap-2">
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
                    className="field h-8 w-[72px] px-2.5 text-right text-caption font-medium tabular-nums"
                    aria-describedby="portfolio-size-help"
                  />
                  <span className="text-xs text-ink-soft">policies</span>
                </div>
              </div>
              <input
                type="range"
                min={SIZE_MIN}
                max={SIZE_MAX}
                step={SIZE_STEP}
                value={portfolioSize}
                onChange={(e) => onSizeSlider(e.target.value)}
                className="range mt-4"
                style={trackStyle(sizePercent)}
                aria-label="Portfolio size"
                aria-valuetext={`${portfolioSize.toLocaleString('en-US')} policies`}
              />
              <div className="mt-3 flex justify-between text-[11px] font-medium tabular-nums leading-4 text-ink-soft">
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
            <div className="border-t border-hairline pt-5">
              <div className="flex items-center justify-between gap-4">
                <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                  <label htmlFor="t4-factor" className="text-caption font-medium text-ink-strong">
                    Candidate Tier-4 Factor
                  </label>
                  <span className="text-xs text-ink-soft">
                    Ratified: <span className="font-mono tabular-nums text-ink-muted">1.225</span>
                  </span>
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
                  className="field h-8 w-[84px] px-2.5 text-right font-mono text-caption font-medium tabular-nums"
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
                className="range mt-4"
                style={trackStyle(factorPercent)}
                aria-label="Candidate Tier-4 factor"
                aria-valuetext={candidateFactor.toFixed(3)}
              />
              <div className="relative mt-3 h-4">
                <span className="absolute left-0 top-0 text-[11px] font-medium tabular-nums leading-4 text-ink-soft">
                  0.900
                </span>
                <span className="absolute right-0 top-0 text-[11px] font-medium tabular-nums leading-4 text-ink-soft">
                  1.350
                </span>
              </div>
            </div>

            {/* Approval ticket */}
            <div className="border-t border-hairline pt-5">
              <div className="flex items-center justify-between gap-4">
                <div className="min-w-0">
                  <p id="ticket-label" className="text-caption font-medium text-ink-strong">
                    Approval ticket present
                  </p>
                  <p className="mt-0.5 text-xs leading-[18px] text-ink-soft">CHG-2403</p>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={ticketPresent}
                  aria-labelledby="ticket-label"
                  onClick={() => setTicketPresent((v) => !v)}
                  className={cx(
                    'relative inline-flex h-6 w-11 shrink-0 items-center rounded-full px-[3px] transition-colors',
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
            </div>

            {/* Presets */}
            <div className="border-t border-hairline pt-5">
              <p className="text-xs font-medium uppercase tracking-wide text-ink-soft">Quick Scenarios</p>
              <div className="mt-3 space-y-2">
                {GATE_PRESETS.map((preset) => {
                  const active = activePreset === preset.id;
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => applyPreset(preset.id)}
                      aria-pressed={active}
                      className={cx(
                        'flex w-full items-center justify-between gap-3 rounded-card border px-3.5 py-2.5 text-left transition-colors',
                        active
                          ? 'border-button-dark bg-button-dark text-white'
                          : 'border-hairline bg-surface text-ink-strong hover:border-pill-border hover:bg-canvas',
                      )}
                    >
                      <span className="min-w-0">
                        <span className="block text-small font-medium leading-[19.5px] sm:text-caption sm:leading-[21px]">
                          {preset.label}
                        </span>
                        <span
                          className={cx(
                            'mt-0.5 block text-xs leading-[18px]',
                            active ? 'text-white/60' : 'text-ink-soft',
                          )}
                        >
                          {preset.hint}
                        </span>
                      </span>
                      {active && <Check className="h-4 w-4 shrink-0 text-white" aria-hidden="true" />}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </Card>

        {/* ------------------------------ Verdict hero ------------------------------ */}
        <div className="lg:col-span-7">
          <VerdictHero
            sim={sim}
            currency={currency}
            onReset={resetAll}
            showHelperNote={activePreset === 'inc-b'}
            incBExposure={incBExposure}
            incBCount={incBCount}
          />
        </div>
      </div>

      {/* Collapsed-by-default regression details */}
      <RegressionDetails
        sim={sim}
        currency={currency}
        open={detailsOpen}
        onToggle={() => setDetailsOpen((v) => !v)}
      />
    </div>
  );
}

/* -------------------------------------------------------------------------- */

function VerdictHero({
  sim,
  currency,
  onReset,
  showHelperNote,
  incBExposure,
  incBCount,
}: {
  sim: GateSimulation;
  currency: Currency;
  onReset: () => void;
  showHelperNote: boolean;
  incBExposure: number;
  incBCount: number;
}) {
  const blocked = sim.verdict === 'BLOCKED';
  const classification = sim.caseType === 'A' ? 'Case A' : sim.caseType === 'B' ? 'Case B' : 'Compliant';
  const routeLabel = sim.verdict === 'ALLOWED' ? 'Approved to deploy' : sim.route;
  const routeTone =
    sim.verdict === 'ALLOWED'
      ? 'text-good-dark'
      : sim.caseType === 'B'
        ? 'text-bad-dark'
        : 'text-warn-dark';
  const dotTone =
    sim.verdict === 'ALLOWED' ? 'bg-good-dark' : sim.caseType === 'B' ? 'bg-bad-dark' : 'bg-warn-dark';

  return (
    <div
      data-tone={blocked ? 'bad' : 'good'}
      className="harness-panel surface-dark p-6 sm:p-8"
      role="status"
      aria-live="polite"
    >
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="text-xs font-medium uppercase tracking-wide text-white/50">Pre-deploy gate verdict</p>
          <h2
            className={cx(
              'mt-2 font-display text-[44px] font-normal leading-none tracking-[-0.02em] sm:text-[56px]',
              blocked ? 'text-bad-dark' : 'text-good-dark',
            )}
          >
            {sim.verdictHeadline}
          </h2>
        </div>
        <button
          type="button"
          onClick={onReset}
          title="Reset release parameters"
          className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-card px-3 text-small font-medium text-white/65 transition-colors hover:bg-white/10 hover:text-white"
        >
          <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
          Reset
        </button>
      </div>

      <div className="mt-8 sm:mt-10">
        <p className="text-xs font-medium uppercase tracking-wide text-white/50">Projected exposure</p>
        <p className="mt-2 font-display text-[48px] font-normal leading-none tracking-[-0.02em] tabular-nums text-white sm:text-[64px]">
          {formatMoney(sim.projected.exposure, currency)}
        </p>
      </div>

      <div className="mt-6 flex flex-wrap items-center justify-between gap-x-6 gap-y-2 border-t border-white/10 pt-4">
        <p className="text-caption text-white/75">
          <span className="font-mono font-medium tabular-nums text-white">
            {formatNumber(sim.projected.affectedPolicies)}
          </span>{' '}
          of <span className="font-mono tabular-nums">{formatNumber(sim.projected.portfolioSize)}</span>{' '}
          policies affected
        </p>
        <p className="flex items-center gap-2 text-caption text-white/75">
          <span className={cx('h-1.5 w-1.5 rounded-full', dotTone)} aria-hidden="true" />
          {classification}
        </p>
      </div>

      <p className={cx('mt-5 flex items-center gap-2 text-caption font-medium', routeTone)}>
        {sim.verdict === 'ALLOWED' ? (
          <ShieldCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
        ) : sim.caseType === 'B' ? (
          <ShieldAlert className="h-4 w-4 shrink-0" aria-hidden="true" />
        ) : (
          <ArrowUpRight className="h-4 w-4 shrink-0" aria-hidden="true" />
        )}
        {routeLabel}
      </p>

      {showHelperNote && (
        <p role="note" className="mt-4 max-w-xl text-xs leading-[18px] text-white/60">
          {`Illustrative Tier-4 stress test (${formatMoney(sim.baseScale.exposure, currency)}). Tab 2's actual INC-B incident applies 0.95 to the policy adjustment factor (${formatMoney(incBExposure, currency)} across ${incBCount} policies).`}
        </p>
      )}
    </div>
  );
}

function RegressionDetails({
  sim,
  currency,
  open,
  onToggle,
}: {
  sim: GateSimulation;
  currency: Currency;
  open: boolean;
  onToggle: () => void;
}) {
  const reg = sim.regression;
  const line = (l: RegressionLine) => ({
    left: l.charged,
    op: (l.passed ? '==' : '!=') as '==' | '!=',
    right: l.expected,
  });

  return (
    <Card>
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={open}
        aria-controls="regression-details-panel"
        className="flex w-full items-center justify-between gap-4 rounded-panel px-5 py-4 text-left sm:px-6"
      >
        <span className="flex min-w-0 items-center gap-2.5">
          <FlaskConical className="h-4 w-4 shrink-0 text-ink-soft" aria-hidden="true" />
          <span className="text-caption font-medium text-ink-strong">Regression check details</span>
        </span>
        <span className="flex shrink-0 items-center gap-3">
          <span className="hidden font-mono text-xs tabular-nums text-ink-soft sm:inline">
            Policy {reg.policyId} · v2.4 FAIL · v2.4.3 PASS
          </span>
          <ChevronDown
            className={cx('h-4 w-4 text-ink-soft transition-transform', open && 'rotate-180')}
            aria-hidden="true"
          />
        </span>
      </button>

      {open && (
        <div id="regression-details-panel" className="border-t border-hairline px-5 py-5 sm:px-6 sm:py-6">
          <div className="space-y-6">
            <section>
              <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
                <h3 className="text-caption font-medium text-ink-strong">
                  Regression test preview — Policy {reg.policyId}
                </h3>
                <p className="text-xs tabular-nums text-ink-soft">
                  {reg.tier} · base {formatMoney(reg.basePremium, currency)} · expected{' '}
                  {formatMoney(reg.expected, currency)}
                </p>
              </div>
              <div className="mt-3 divide-y divide-hairline border-y border-hairline">
                <RegressionRow
                  status={reg.onV24.passed ? 'PASS' : 'FAIL'}
                  label={`${reg.onV24.version} · defect config (T4 ${formatFactor(reg.onV24.factor)})`}
                  expression={line(reg.onV24)}
                />
                <RegressionRow
                  status={reg.onV243.passed ? 'PASS' : 'FAIL'}
                  label={`${reg.onV243.version} · hotfix (T4 ${formatFactor(reg.onV243.factor)})`}
                  expression={line(reg.onV243)}
                />
                <RegressionRow
                  status={reg.onCandidate.passed ? 'PASS' : 'FAIL'}
                  label={`Candidate · T4 ${formatFactor(reg.onCandidate.factor)} · gate check`}
                  expression={line(reg.onCandidate)}
                />
              </div>
              <p className="mt-3 max-w-3xl text-xs leading-[18px] text-ink-muted">
                Policy {reg.policyId} must be charged{' '}
                <span className="font-mono text-ink-strong">
                  round({formatMoney(reg.basePremium, currency)} × 1.225 × 1.00) ={' '}
                  {formatMoney(reg.expected, currency)}
                </span>
                . The defect configuration v2.4 fails ({formatNumber(reg.onV24.charged)} !={' '}
                {formatNumber(reg.onV24.expected)}); the v2.4.3 hotfix passes (
                {formatNumber(reg.onV243.charged)} == {formatNumber(reg.onV243.expected)}).
                Any candidate that misprices Policy {reg.policyId} is blocked before deploy.
              </p>
            </section>

            <section className="border-t border-hairline pt-5">
              <h3 className="text-xs font-medium uppercase tracking-wide text-ink-soft">Gate checks</h3>
              <ul className="mt-2 divide-y divide-hairline">
                {sim.checks.map((check) => (
                  <li key={check.id} className="flex items-start gap-3 py-3 first:pt-1 last:pb-0">
                    {check.status === 'pass' && (
                      <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-good" aria-hidden="true" />
                    )}
                    {check.status === 'fail' && (
                      <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-bad" aria-hidden="true" />
                    )}
                    {check.status === 'na' && (
                      <MinusCircle className="mt-0.5 h-4 w-4 shrink-0 text-ink-soft" aria-hidden="true" />
                    )}
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5">
                        <p className="text-caption font-medium text-ink-strong">{check.label}</p>
                        <span
                          className={cx(
                            'text-xs font-medium',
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
                      <p className="mt-1 text-xs leading-[18px] text-ink-muted">{check.detail}</p>
                    </div>
                  </li>
                ))}
              </ul>
            </section>

            <section className="border-t border-hairline pt-5">
              <h3 className="text-xs font-medium uppercase tracking-wide text-ink-soft">Impact model</h3>
              <p className="mt-2 max-w-3xl text-xs leading-[18px] text-ink-muted">
                The gate re-prices the {sim.baseScale.cohortPolicies}-policy Tier-4 cohort from the 100-policy
                book at the candidate factor, then scales exposure and affected count linearly to Portfolio
                Size. Presets load the factor and ticket state; Portfolio Size keeps your selected scale.
              </p>
            </section>
          </div>
        </div>
      )}
    </Card>
  );
}

function RegressionRow({
  status,
  label,
  expression,
}: {
  status: 'PASS' | 'FAIL';
  label: string;
  expression: { left: number; op: '==' | '!='; right: number };
}) {
  const pass = status === 'PASS';
  return (
    <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 py-2.5">
      <div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-0.5">
        <span
          className={cx(
            'font-mono text-xs font-medium leading-[18px]',
            pass ? 'text-good' : 'text-bad',
          )}
        >
          {status}
        </span>
        <span className="text-xs leading-[18px] text-ink-muted">{label}</span>
      </div>
      <span
        className={cx(
          'whitespace-nowrap font-mono text-xs font-medium leading-[18px] tabular-nums',
          pass ? 'text-good' : 'text-bad',
        )}
      >
        {formatNumber(expression.left)} {expression.op} {formatNumber(expression.right)}
      </span>
    </div>
  );
}
