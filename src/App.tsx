import { useCallback, useEffect, useMemo, useState } from 'react';
import type { KeyboardEvent } from 'react';
import {
  ArrowUpRight,
  Fingerprint,
  Gauge,
  Lock,
  Menu,
  Network,
  ShieldCheck,
  Table2,
  X,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import {
  PRODUCTION_CHANGE_LOG,
  RATIFIED_SPEC,
  generateSyntheticPolicies,
  reconcileReplay,
  replayPortfolio,
  type Currency,
  type IncidentCode,
} from './engine';
import {
  INITIAL_DECISIONS,
  decisionNote,
  type DecisionAction,
  type DecisionRecord,
  type DecisionsState,
} from './audit';
import ArchitectureModal from './components/ArchitectureModal';
import GateSimulator from './components/GateSimulator';
import PolicyReplay from './components/PolicyReplay';
import EvidenceLedger from './components/EvidenceLedger';
import { cx } from './components/ui';

type TabId = 'gate' | 'replay' | 'ledger';

const TABS: {
  id: TabId;
  label: string;
  icon: LucideIcon;
  meta?: string;
  metaTone?: 'amber' | 'slate';
}[] = [
  { id: 'gate', label: 'Pre-Deploy Gate & Impact Simulator', icon: Gauge },
  {
    id: 'replay',
    label: 'Live 100-Policy Replay & Human Review',
    icon: Table2,
    meta: '45 flagged',
    metaTone: 'amber',
  },
  {
    id: 'ledger',
    label: 'Tamper-Proof Evidence Ledger',
    icon: Fingerprint,
    meta: 'SHA-256',
    metaTone: 'slate',
  },
];

export default function App() {
  const [currency, setCurrency] = useState<Currency>('USD');
  const [tab, setTab] = useState<TabId>('gate');
  const [mobileOpen, setMobileOpen] = useState(false);

  // Deterministic synthetic book + replay, computed once on the client.
  const policies = useMemo(() => generateSyntheticPolicies(), []);
  const replay = useMemo(
    () => replayPortfolio(policies, RATIFIED_SPEC, PRODUCTION_CHANGE_LOG),
    [policies],
  );
  const reconciliation = useMemo(() => reconcileReplay(replay), [replay]);

  // Human review state (in-memory only; exported in the audit pack).
  const [decisions, setDecisions] = useState<DecisionsState>(() => ({ ...INITIAL_DECISIONS }));
  const [decisionLog, setDecisionLog] = useState<DecisionRecord[]>([]);
  const [evidenceFocus, setEvidenceFocus] = useState<IncidentCode | null>(null);
  const [architectureOpen, setArchitectureOpen] = useState(false);

  const handleDecision = useCallback(
    (incident: IncidentCode, action: DecisionAction) => {
      if (decisions[incident] === action) return;
      setDecisions((prev) => ({ ...prev, [incident]: action }));
      const timestamp = new Date().toISOString();
      setDecisionLog((prev) => [
        {
          id: `DEC-${String(prev.length + 1).padStart(3, '0')}`,
          timestamp,
          incident,
          action,
          note: decisionNote(incident, action),
        },
        ...prev,
      ]);
    },
    [decisions],
  );

  const handleTabChange = useCallback((next: TabId) => {
    setTab(next);
    setMobileOpen(false);
    if (next !== 'ledger') setEvidenceFocus(null);
  }, []);

  const handleOpenEvidence = useCallback((incident: IncidentCode) => {
    setEvidenceFocus(incident);
    setTab('ledger');
  }, []);

  const handleClearFocus = useCallback(() => setEvidenceFocus(null), []);
  const closeArchitecture = useCallback(() => setArchitectureOpen(false), []);

  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
    // Keep the selected tab visible inside the horizontally scrollable tab strip on narrow screens.
    document
      .getElementById(`tab-${tab}`)
      ?.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'instant' });
  }, [tab]);

  useEffect(() => {
    if (!mobileOpen) return;
    const onKeyDown = (event: globalThis.KeyboardEvent) => {
      if (event.key === 'Escape') setMobileOpen(false);
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [mobileOpen]);

  const onTabKeyDown = (event: KeyboardEvent<HTMLButtonElement>, index: number) => {
    if (event.key !== 'ArrowRight' && event.key !== 'ArrowLeft' && event.key !== 'Home' && event.key !== 'End') {
      return;
    }
    event.preventDefault();
    let nextIndex = index;
    if (event.key === 'ArrowRight') nextIndex = (index + 1) % TABS.length;
    if (event.key === 'ArrowLeft') nextIndex = (index - 1 + TABS.length) % TABS.length;
    if (event.key === 'Home') nextIndex = 0;
    if (event.key === 'End') nextIndex = TABS.length - 1;
    const next = TABS[nextIndex];
    handleTabChange(next.id);
    document.getElementById(`tab-${next.id}`)?.focus();
  };

  return (
    <div className="relative flex min-h-screen flex-col overflow-x-clip bg-canvas">
      <div className="sky-field" aria-hidden="true" />

      {/* Header */}
      <header className="relative z-40">
        <div className="mx-auto flex w-full max-w-[1280px] items-center justify-between gap-4 px-5 py-5 sm:px-8 lg:px-[72px] lg:py-6">
          <div className="flex min-w-0 items-center gap-3">
            <span
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[12px] bg-primary text-on-primary"
              aria-hidden="true"
            >
              <ShieldCheck className="h-[22px] w-[22px]" strokeWidth={1.8} />
            </span>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
                <h1 className="text-title font-medium text-ink-strong">Incident-to-Fix</h1>
                <span className="hidden items-center rounded-pill border border-pill-border/70 bg-white/45 px-2.5 py-0.5 text-[11px] font-medium leading-4 text-ink-muted backdrop-blur-md xxs:inline-flex">
                  Insurance AI Trust &amp; Replay Demo
                </span>
              </div>
              <p className="mt-0.5 hidden text-small text-ink-muted md:block">
                AI parses documents. Deterministic code verifies every dollar. Humans approve every action.
              </p>
            </div>
          </div>

          {/* Desktop controls */}
          <div className="hidden shrink-0 items-center gap-1.5 sm:flex">
            <span className="hidden items-center gap-1.5 rounded-pill border border-pill-border/70 bg-white/45 px-3.5 py-2 text-micro font-medium text-ink-muted backdrop-blur-md lg:inline-flex">
              <Lock className="h-3.5 w-3.5 shrink-0 text-ink-soft" aria-hidden="true" />
              Synthetic Demo Dataset · Read-Only · Zero Production Writes
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-pill border border-pill-border/70 bg-white/45 px-3.5 py-2 text-micro font-medium text-ink-muted backdrop-blur-md lg:hidden">
              <Lock className="h-3.5 w-3.5 shrink-0 text-ink-soft" aria-hidden="true" />
              Read-only synthetic demo
            </span>
            <button
              type="button"
              onClick={() => setArchitectureOpen(true)}
              aria-haspopup="dialog"
              aria-expanded={architectureOpen}
              className="btn-ghost"
            >
              <Network className="h-4 w-4 text-ink-soft" aria-hidden="true" />
              Architecture
            </button>
            <CurrencyToggle currency={currency} onChange={setCurrency} />
          </div>

          {/* Mobile menu trigger */}
          <button
            type="button"
            onClick={() => setMobileOpen((v) => !v)}
            aria-expanded={mobileOpen}
            aria-controls="mobile-menu"
            aria-label={mobileOpen ? 'Close menu' : 'Open menu'}
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-pill-border/70 bg-white/55 text-ink-strong backdrop-blur-md transition-colors hover:bg-white/80 sm:hidden"
          >
            {mobileOpen ? <X className="h-[18px] w-[18px]" /> : <Menu className="h-[18px] w-[18px]" />}
          </button>
        </div>

        {mobileOpen && (
          <div
            id="mobile-menu"
            className="absolute inset-x-0 top-full z-40 border-y border-hairline bg-surface/95 px-5 shadow-l3 backdrop-blur-xl sm:hidden"
          >
            <div className="divide-y divide-hairline">
              <div className="flex items-start gap-2.5 py-3.5 text-small text-ink-muted">
                <Lock className="mt-0.5 h-4 w-4 shrink-0 text-ink-soft" aria-hidden="true" />
                <span>Synthetic Demo Dataset · Read-Only · Zero Production Writes</span>
              </div>
              <button
                type="button"
                onClick={() => {
                  setMobileOpen(false);
                  setArchitectureOpen(true);
                }}
                className="flex min-h-[52px] w-full items-center justify-between gap-3 py-3 text-left text-body-strong font-medium text-ink-strong"
              >
                <span className="flex items-center gap-2.5">
                  <Network className="h-[18px] w-[18px] text-ink-soft" aria-hidden="true" />
                  Architecture
                </span>
                <ArrowUpRight className="h-4 w-4 text-ink-soft" aria-hidden="true" />
              </button>
              <div className="flex items-center justify-between gap-3 py-3">
                <span className="text-small text-ink-muted">Display currency</span>
                <CurrencyToggle currency={currency} onChange={setCurrency} />
              </div>
            </div>
          </div>
        )}
      </header>

      {/* Tabs */}
      <nav
        className="sticky top-0 z-30 border-b border-hairline/90 bg-canvas/80 backdrop-blur-xl"
        aria-label="Demo sections"
      >
        <div
          className="no-scrollbar mx-auto flex w-full max-w-[1280px] items-stretch gap-6 overflow-x-auto px-5 sm:gap-8 sm:px-8 lg:px-[72px]"
          role="tablist"
          aria-label="Incident-to-Fix workflow"
        >
          {TABS.map((t, index) => {
            const active = tab === t.id;
            const Icon = t.icon;
            return (
              <button
                key={t.id}
                id={`tab-${t.id}`}
                type="button"
                role="tab"
                aria-selected={active}
                aria-controls={`panel-${t.id}`}
                tabIndex={active ? 0 : -1}
                onClick={() => handleTabChange(t.id)}
                onKeyDown={(e) => onTabKeyDown(e, index)}
                className={cx(
                  'group relative flex shrink-0 items-center gap-2 whitespace-nowrap py-4 text-caption font-medium transition-colors',
                  active ? 'text-ink-strong' : 'text-ink-soft hover:text-ink-strong',
                )}
              >
                <Icon
                  className={cx(
                    'h-4 w-4 shrink-0 transition-colors',
                    active ? 'text-ink-strong' : 'text-ink-soft group-hover:text-ink-muted',
                  )}
                />
                <span>{t.label}</span>
                {t.meta && (
                  <span
                    className={cx(
                      'ml-0.5 inline-flex h-[22px] items-center rounded-pill border px-2 text-[11px] font-medium leading-none',
                      t.metaTone === 'amber'
                        ? 'border-warn-border bg-warn-tint text-warn'
                        : active
                          ? 'border-pill-border bg-white/70 text-ink-muted'
                          : 'border-hairline bg-white/50 text-ink-soft',
                    )}
                  >
                    {t.meta}
                  </span>
                )}
                {active && (
                  <span
                    className="absolute inset-x-0 -bottom-px h-[2px] rounded-full bg-ink-strong"
                    aria-hidden="true"
                  />
                )}
              </button>
            );
          })}
        </div>
      </nav>

      {/* Panels — kept mounted so simulator, decisions and ledger state survive tab switches. */}
      <main className="relative z-10 mx-auto w-full max-w-[1280px] flex-1 px-5 pb-16 pt-8 xs:px-6 sm:px-8 sm:pb-20 sm:pt-10 lg:px-[72px]">
        <div
          id="panel-gate"
          role="tabpanel"
          aria-labelledby="tab-gate"
          hidden={tab !== 'gate'}
        >
          <GateSimulator
            policies={policies}
            currency={currency}
            incBExposure={replay.kpis.incBExposure}
            incBCount={replay.kpis.incBCount}
          />
        </div>
        <div
          id="panel-replay"
          role="tabpanel"
          aria-labelledby="tab-replay"
          hidden={tab !== 'replay'}
        >
          <PolicyReplay
            replay={replay}
            reconciliation={reconciliation}
            currency={currency}
            decisions={decisions}
            decisionLog={decisionLog}
            onDecision={handleDecision}
            onOpenEvidence={handleOpenEvidence}
          />
        </div>
        <div
          id="panel-ledger"
          role="tabpanel"
          aria-labelledby="tab-ledger"
          hidden={tab !== 'ledger'}
        >
          <EvidenceLedger
            replay={replay}
            currency={currency}
            decisions={decisions}
            decisionLog={decisionLog}
            focusIncident={evidenceFocus}
            onClearFocus={handleClearFocus}
          />
        </div>
      </main>

      {/* Footer */}
      <footer className="relative z-10 mt-6 border-t border-hairline bg-canvas sm:mt-10">
        <div className="mx-auto flex w-full max-w-[1280px] flex-col gap-6 px-5 py-8 sm:px-8 lg:flex-row lg:items-start lg:justify-between lg:gap-12 lg:px-[72px] lg:py-10">
          <div className="max-w-3xl">
            <div className="flex items-center gap-2">
              <span
                className="flex h-6 w-6 items-center justify-center rounded-[7px] bg-primary text-on-primary"
                aria-hidden="true"
              >
                <ShieldCheck className="h-3.5 w-3.5" strokeWidth={1.9} />
              </span>
              <span className="text-caption font-medium text-ink-strong">Incident-to-Fix</span>
              <span className="text-micro text-ink-soft">· Synthetic demonstration only</span>
            </div>
            <p className="mt-3 max-w-2xl text-small text-ink-muted">
              <span className="font-medium text-ink-strong">Synthetic demonstration only.</span> All policies,
              identities, configuration changes and amounts are fictional. Missing approval evidence is treated
              as a control gap and escalated to Security — a suspected unauthorized change, with no assertion of
              malicious intent. Human review actions are simulated in memory and write nothing to production.
              Currency toggle reuses the same numeric values (no FX conversion).
            </p>
          </div>
          <p className="shrink-0 font-mono text-[11px] leading-[18px] text-ink-soft lg:text-right">
            100% client-side · zero backend · no external API calls
            <br />
            Deterministic TypeScript replay · SHA-256 via Web Crypto
          </p>
        </div>
      </footer>

      <ArchitectureModal open={architectureOpen} onClose={closeArchitecture} />
    </div>
  );
}

function CurrencyToggle({
  currency,
  onChange,
}: {
  currency: Currency;
  onChange: (currency: Currency) => void;
}) {
  return (
    <div
      className="inline-flex h-8 items-center gap-0.5 rounded-pill border border-black/10 bg-glass/70 px-1 py-[3px] backdrop-blur-md"
      role="group"
      aria-label="Display currency — same numeric values, no conversion"
    >
      {(['USD', 'INR'] as Currency[]).map((c) => {
        const active = currency === c;
        const symbol = c === 'USD' ? '$' : '₹';
        return (
          <button
            key={c}
            type="button"
            aria-pressed={active}
            onClick={() => onChange(c)}
            title={
              c === 'USD'
                ? 'Display amounts in USD ($)'
                : 'Display amounts in INR (₹) — same numeric values, no FX conversion'
            }
            className={cx(
              'inline-flex h-6 items-center gap-1 rounded-pill px-2.5 text-micro font-medium leading-none transition-all',
              active ? 'bg-white/90 text-ink-strong shadow-l1' : 'text-ink-soft hover:text-ink-muted',
            )}
          >
            <span
              className={cx('text-[13px] leading-none', active ? 'text-ink-strong' : 'text-ink-soft')}
              aria-hidden="true"
            >
              {symbol}
            </span>
            {c}
          </button>
        );
      })}
    </div>
  );
}
