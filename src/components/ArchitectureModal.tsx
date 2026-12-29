import { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import {
  ArrowUpRight,
  Check,
  Circle,
  Cloud,
  MonitorSmartphone,
  Network,
  X,
} from 'lucide-react';
import { cx } from './ui';

interface ArchitectureModalProps {
  open: boolean;
  onClose: () => void;
}

const LIVE_IN_POC = [
  'Deterministic replay',
  'Case A vs Case B rules',
  'Human Approve/Reject log',
  'Pre-deploy gate',
  'Browser SHA-256 tamper detection',
] as const;

const PLANNED_PRODUCTION = [
  'Enterprise connectors',
  'FastAPI orchestration',
  'LLM + RAG (ChromaDB)',
  'PostgreSQL',
  'S3/Supabase storage',
  'Automated CI test runners',
] as const;

export default function ArchitectureModal({ open, onClose }: ArchitectureModalProps) {
  const panelRef = useRef<HTMLDivElement | null>(null);
  const closeRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const previouslyFocused = document.activeElement instanceof HTMLElement ? document.activeElement : null;

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        onClose();
        return;
      }
      if (event.key !== 'Tab') return;
      const root = panelRef.current;
      if (!root) return;
      const focusable = Array.from(
        root.querySelectorAll<HTMLElement>('a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])'),
      ).filter((el) => el.offsetParent !== null);
      if (focusable.length === 0) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };

    document.addEventListener('keydown', onKeyDown);
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    closeRef.current?.focus();

    return () => {
      document.removeEventListener('keydown', onKeyDown);
      document.body.style.overflow = previousOverflow;
      previouslyFocused?.focus({ preventScroll: true });
    };
  }, [open, onClose]);

  if (!open) return null;

  return createPortal(
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center p-3 sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-labelledby="architecture-modal-title"
      aria-describedby="architecture-modal-description"
    >
      <div
        className="absolute inset-0 animate-fade-in bg-[#0b0f18]/50 backdrop-blur-[3px]"
        onClick={onClose}
        aria-hidden="true"
      />

      <div
        ref={panelRef}
        className="relative flex max-h-[94vh] w-full max-w-[1120px] animate-fade-up flex-col overflow-hidden rounded-prompt border border-hairline bg-surface shadow-l4"
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-4 border-b border-hairline px-5 py-5 sm:px-7 sm:py-6">
          <div className="flex min-w-0 items-start gap-3.5">
            <span className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-[12px] bg-primary text-on-primary">
              <Network className="h-5 w-5" strokeWidth={1.8} />
            </span>
            <div className="min-w-0">
              <p className="text-[11px] font-medium uppercase leading-4 text-ink-soft">
                Blueprint · system design
              </p>
              <h2
                id="architecture-modal-title"
                className="mt-1.5 font-display text-download-title font-normal text-ink-strong sm:text-[28px] sm:leading-[36px] sm:tracking-[-0.02em]"
              >
                Target Production Architecture (Blueprint)
              </h2>
              <p id="architecture-modal-description" className="mt-1.5 text-micro leading-[18px] text-ink-muted">
                What runs entirely in your browser in this PoC today — and the production platform the design maps
                to.
              </p>
            </div>
          </div>
          <button
            ref={closeRef}
            type="button"
            onClick={onClose}
            aria-label="Close architecture blueprint"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-hairline bg-white text-ink-muted transition-colors hover:border-pill-border hover:text-ink-strong"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Body */}
        <div className="nice-scroll flex-1 overflow-y-auto px-5 py-5 sm:px-7 sm:py-6">
          {/* Two columns above the blueprint */}
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <section
              aria-labelledby="arch-live-title"
              className="rounded-panel border border-good-border bg-good-tint/60 p-5"
            >
              <div className="flex items-center gap-3">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-card bg-good text-white">
                  <MonitorSmartphone className="h-4 w-4" aria-hidden="true" />
                </span>
                <div className="min-w-0">
                  <h3
                    id="arch-live-title"
                    className="text-caption font-medium leading-[21px] text-ink-strong"
                  >
                    Live in This PoC (Client-Side)
                  </h3>
                  <p className="mt-0.5 text-[11px] leading-4 text-good">
                    Working now in this browser tab · no backend
                  </p>
                </div>
              </div>
              <ul className="mt-4 grid grid-cols-1 gap-2">
                {LIVE_IN_POC.map((item) => (
                  <li key={item} className="flex items-start gap-2.5 text-small leading-[19.5px] text-ink">
                    <span className="mt-[2px] flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-good/10 text-good">
                      <Check className="h-3 w-3" strokeWidth={2.4} aria-hidden="true" />
                    </span>
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </section>

            <section
              aria-labelledby="arch-planned-title"
              className="rounded-panel border border-hairline bg-canvas p-5"
            >
              <div className="flex items-center gap-3">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-card bg-pill-fill text-ink-muted">
                  <Cloud className="h-4 w-4" aria-hidden="true" />
                </span>
                <div className="min-w-0">
                  <h3
                    id="arch-planned-title"
                    className="text-caption font-medium leading-[21px] text-ink-strong"
                  >
                    Planned Production Layer (Blueprint)
                  </h3>
                  <p className="mt-0.5 text-[11px] leading-4 text-ink-soft">
                    Target platform · not deployed in this PoC
                  </p>
                </div>
              </div>
              <ul className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-2 md:grid-cols-1">
                {PLANNED_PRODUCTION.map((item, index) => (
                  <li
                    key={item}
                    className={cx(
                      'flex items-start gap-2.5 text-small leading-[19.5px] text-ink-muted',
                      index === PLANNED_PRODUCTION.length - 1 && 'sm:col-span-2 md:col-span-1',
                    )}
                  >
                    <span className="mt-[3px] flex h-3.5 w-3.5 shrink-0 items-center justify-center text-ink-soft">
                      <Circle className="h-2.5 w-2.5 fill-current" aria-hidden="true" />
                    </span>
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </section>
          </div>

          {/* Blueprint diagram */}
          <figure className="mt-5 overflow-hidden rounded-panel border border-hairline bg-canvas">
            <figcaption className="flex flex-wrap items-center justify-between gap-2 border-b border-hairline bg-canvas px-4 py-3 sm:px-5">
              <span className="text-[11px] font-medium uppercase leading-4 text-ink-soft">
                architecture.png · target production blueprint
              </span>
              <a
                href="/architecture.png"
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 text-micro font-medium text-ink-strong underline decoration-hairline-strong underline-offset-[3px] transition-colors hover:decoration-ink-strong"
              >
                Open full-size image
                <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
              </a>
            </figcaption>
            <div className="bg-white p-2 sm:p-3">
              <img
                src="/architecture.png"
                alt="Incident-to-Fix target production architecture blueprint: enterprise data sources feed a forensic analysis backend (Python + LLM), change and risk classification, a regression test generator, a FastAPI workflow orchestration layer, a storage layer with PostgreSQL, ChromaDB and S3/Supabase, plus outputs and reporting."
                width={1536}
                height={1024}
                className="h-auto w-full rounded-card"
                decoding="async"
              />
            </div>
          </figure>
        </div>

        {/* Footer */}
        <div className="flex flex-col gap-3 border-t border-hairline bg-canvas/70 px-5 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-7">
          <p className="text-micro leading-[18px] text-ink-muted">
            <span className="font-medium text-ink-strong">This demo is the client-side PoC.</span> The
            blueprint is the planned production target — no backend, external API calls, or production writes
            run here.
          </p>
          <button type="button" onClick={onClose} className="btn-dark shrink-0 self-start sm:self-auto">
            Close
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
