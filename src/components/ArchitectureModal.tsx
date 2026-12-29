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
        className="absolute inset-0 animate-fade-in bg-slate-950/50 backdrop-blur-[2px]"
        onClick={onClose}
        aria-hidden="true"
      />

      <div
        ref={panelRef}
        className="relative flex max-h-[94vh] w-full max-w-[1120px] animate-fade-up flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl"
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-4 border-b border-slate-200 px-5 py-4 sm:px-6 sm:py-5">
          <div className="flex min-w-0 items-start gap-3">
            <span className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-slate-900 text-emerald-400 shadow-sm ring-1 ring-inset ring-white/10">
              <Network className="h-5 w-5" strokeWidth={2} />
            </span>
            <div className="min-w-0">
              <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-slate-400">
                Blueprint · system design
              </p>
              <h2
                id="architecture-modal-title"
                className="mt-1 text-[20px] font-semibold leading-tight tracking-[-0.02em] text-slate-900 sm:text-[22px]"
              >
                Target Production Architecture (Blueprint)
              </h2>
              <p id="architecture-modal-description" className="mt-1 text-xs leading-relaxed text-slate-500">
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
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-slate-200 text-slate-500 transition-colors hover:bg-slate-50 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900 focus-visible:ring-offset-2"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Body */}
        <div className="nice-scroll flex-1 overflow-y-auto px-5 py-5 sm:px-6">
          {/* Two columns above the blueprint */}
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <section
              aria-labelledby="arch-live-title"
              className="rounded-xl border border-emerald-200 bg-emerald-50/50 p-4"
            >
              <div className="flex items-center gap-2.5">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-emerald-600 text-white shadow-sm">
                  <MonitorSmartphone className="h-4 w-4" aria-hidden="true" />
                </span>
                <div className="min-w-0">
                  <h3
                    id="arch-live-title"
                    className="text-[13.5px] font-semibold leading-tight tracking-[-0.01em] text-slate-900"
                  >
                    Live in This PoC (Client-Side)
                  </h3>
                  <p className="mt-0.5 text-[11px] text-emerald-800">
                    Working now in this browser tab · no backend
                  </p>
                </div>
              </div>
              <ul className="mt-3.5 grid grid-cols-1 gap-1.5">
                {LIVE_IN_POC.map((item) => (
                  <li key={item} className="flex items-start gap-2 text-[12.5px] leading-snug text-slate-700">
                    <span className="mt-[1px] flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-emerald-600/10 text-emerald-700">
                      <Check className="h-3 w-3" strokeWidth={2.6} aria-hidden="true" />
                    </span>
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </section>

            <section
              aria-labelledby="arch-planned-title"
              className="rounded-xl border border-slate-200 bg-slate-50/80 p-4"
            >
              <div className="flex items-center gap-2.5">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-slate-200 text-slate-600">
                  <Cloud className="h-4 w-4" aria-hidden="true" />
                </span>
                <div className="min-w-0">
                  <h3
                    id="arch-planned-title"
                    className="text-[13.5px] font-semibold leading-tight tracking-[-0.01em] text-slate-900"
                  >
                    Planned Production Layer (Blueprint)
                  </h3>
                  <p className="mt-0.5 text-[11px] text-slate-500">
                    Target platform · not deployed in this PoC
                  </p>
                </div>
              </div>
              <ul className="mt-3.5 grid grid-cols-1 gap-1.5 sm:grid-cols-2 md:grid-cols-1">
                {PLANNED_PRODUCTION.map((item, index) => (
                  <li
                    key={item}
                    className={cx(
                      'flex items-start gap-2 text-[12.5px] leading-snug text-slate-600',
                      index === PLANNED_PRODUCTION.length - 1 && 'sm:col-span-2 md:col-span-1',
                    )}
                  >
                    <span className="mt-[3px] flex h-3.5 w-3.5 shrink-0 items-center justify-center text-slate-400">
                      <Circle className="h-2.5 w-2.5 fill-current" aria-hidden="true" />
                    </span>
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </section>
          </div>

          {/* Blueprint diagram */}
          <figure className="mt-4 overflow-hidden rounded-xl border border-slate-200 bg-slate-50">
            <figcaption className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-white px-4 py-2.5">
              <span className="text-[11px] font-semibold uppercase tracking-[0.14em] text-slate-400">
                architecture.png · target production blueprint
              </span>
              <a
                href="/architecture.png"
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 text-[11.5px] font-semibold text-slate-600 underline decoration-slate-300 underline-offset-2 transition-colors hover:text-slate-900 hover:decoration-slate-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900 focus-visible:ring-offset-2"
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
                className="h-auto w-full rounded-lg"
                decoding="async"
              />
            </div>
          </figure>
        </div>

        {/* Footer */}
        <div className="flex flex-col gap-3 border-t border-slate-200 bg-slate-50/70 px-5 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <p className="text-[11px] leading-relaxed text-slate-500">
            <span className="font-semibold text-slate-600">This demo is the client-side PoC.</span> The
            blueprint is the planned production target — no backend, external API calls, or production writes
            run here.
          </p>
          <button
            type="button"
            onClick={onClose}
            className="shrink-0 self-start rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900 focus-visible:ring-offset-2 sm:self-auto"
          >
            Close
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
