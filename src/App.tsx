import { useCallback, useEffect, useMemo, useState } from 'react';
import type { KeyboardEvent } from 'react';
import { Network, ShieldCheck } from 'lucide-react';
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

const TABS: { id: TabId; label: string; fullLabel: string }[] = [
  { id: 'gate', label: 'Pre-Deploy Gate', fullLabel: 'Pre-Deploy Gate & Impact Simulator' },
  { id: 'replay', label: 'Policy Replay', fullLabel: 'Live 100-Policy Replay & Human Review' },
  { id: 'ledger', label: 'Evidence Ledger', fullLabel: 'Tamper-Proof Evidence Ledger' },
];

export default function App() {
  const [currency, setCurrency] = useState<Currency>('USD');
  const [tab, setTab] = useState<TabId>('gate');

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
    // Keep the selected tab visible inside the horizontally scrollable strip on narrow screens.
    document
      .getElementById(`tab-${tab}`)
      ?.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'instant' });
  }, [tab]);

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

      {/* Sticky slim header with centered tab links on desktop and an underline strip beneath on narrow screens */}
      <header className="sticky top-0 z-40 border-b border-hairline bg-canvas/85 backdrop-blur-xl">
        <div className="mx-auto grid w-full max-w-6xl grid-cols-[minmax(0,1fr)_auto] grid-rows-[56px_auto] items-center gap-x-2 px-4 sm:px-6 lg:grid-cols-[auto_minmax(0,1fr)_auto] lg:grid-rows-[56px] lg:gap-x-8 lg:px-8">
          <div className="col-start-1 row-start-1 flex min-w-0 items-center gap-2 sm:gap-2.5">
            <span
              className="hidden h-8 w-8 shrink-0 items-center justify-center rounded-card bg-primary text-on-primary sm:flex"
              aria-hidden="true"
            >
              <ShieldCheck className="h-[18px] w-[18px]" strokeWidth={1.9} />
            </span>
            <h1 className="whitespace-nowrap text-[15px] font-medium leading-6 tracking-[-0.01em] text-ink-strong xs:text-[16px] sm:text-title">
              Incident-to-Fix
            </h1>
          </div>

          <nav
            className="no-scrollbar col-span-2 col-start-1 row-start-2 -mx-4 flex h-11 items-stretch overflow-x-auto border-t border-hairline/80 px-4 sm:-mx-6 sm:px-6 lg:col-span-1 lg:col-start-2 lg:row-start-1 lg:mx-0 lg:h-full lg:justify-center lg:border-t-0 lg:px-0"
            aria-label="Demo sections"
          >
            <div
              className="flex items-stretch gap-4 sm:gap-8"
              role="tablist"
              aria-label="Incident-to-Fix workflow"
            >
              {TABS.map((t, index) => {
                const active = tab === t.id;
                return (
                  <button
                    key={t.id}
                    id={`tab-${t.id}`}
                    type="button"
                    role="tab"
                    title={t.fullLabel}
                    aria-selected={active}
                    aria-controls={`panel-${t.id}`}
                    tabIndex={active ? 0 : -1}
                    onClick={() => handleTabChange(t.id)}
                    onKeyDown={(e) => onTabKeyDown(e, index)}
                    className={cx(
                      'relative inline-flex h-full shrink-0 items-center whitespace-nowrap text-small font-medium transition-colors sm:text-caption',
                      active ? 'text-ink-strong' : 'text-ink-soft hover:text-ink-strong',
                    )}
                  >
                    {t.label}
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

          <div className="col-start-2 row-start-1 flex items-center justify-end gap-1 sm:gap-2 lg:col-start-3">
            <CurrencyToggle currency={currency} onChange={setCurrency} />
            <button
              type="button"
              onClick={() => setArchitectureOpen(true)}
              aria-haspopup="dialog"
              aria-expanded={architectureOpen}
              className="btn-ghost px-2 xs:px-3"
            >
              <Network className="hidden h-4 w-4 text-ink-soft xs:block" aria-hidden="true" />
              Architecture
            </button>
          </div>
        </div>
      </header>

      {/* Panels — kept mounted so simulator, decisions and ledger state survive tab switches. */}
      <main className="relative z-10 mx-auto w-full max-w-6xl flex-1 px-4 pb-12 pt-8 sm:px-6 sm:pb-16 lg:px-8">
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

      {/* Quiet centered footer */}
      <footer className="relative z-10 border-t border-hairline bg-canvas">
        <div className="mx-auto w-full max-w-6xl px-4 py-6 sm:px-6 lg:px-8">
          <p className="text-center text-small text-ink-muted sm:text-caption">
            AI parses documents. Deterministic code verifies every dollar. Humans approve every action.
          </p>
          <p className="mt-1 text-center text-xs leading-[18px] text-ink-soft">
            Synthetic Demo Dataset · Read-Only · Zero Production Writes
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
      className="inline-flex h-8 items-center gap-0.5 rounded-pill border border-black/10 bg-glass/70 p-1 backdrop-blur-md"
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
            aria-label={`${c === 'USD' ? 'USD' : 'INR'} — same numeric values, no FX conversion`}
            onClick={() => onChange(c)}
            title={
              c === 'USD'
                ? 'Display amounts in USD ($)'
                : 'Display amounts in INR (₹) — same numeric values, no FX conversion'
            }
            className={cx(
              'inline-flex h-6 items-center gap-1 rounded-pill px-2 text-micro font-medium leading-none tabular-nums transition-all sm:px-2.5',
              active ? 'bg-white/90 text-ink-strong shadow-l1' : 'text-ink-soft hover:text-ink-muted',
            )}
          >
            <span
              className={cx('text-[13px] leading-none', active ? 'text-ink-strong' : 'text-ink-soft')}
              aria-hidden="true"
            >
              {symbol}
            </span>
            <span className={cx('hidden sm:inline', active ? 'text-ink-strong' : 'text-ink-soft')}>{c}</span>
          </button>
        );
      })}
    </div>
  );
}
