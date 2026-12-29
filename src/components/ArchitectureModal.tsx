import { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import {
  ArrowUpRight,
  Check,
  Circle,
  Cloud,
  MonitorSmartphone,
  X,
} from 'lucide-react';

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
        className="absolute inset-0 animate-fade-in bg-[#0b0f18]/45 backdrop-blur-[3px]"
        onClick={onClose}
        aria-hidden="true"
      />

      <div
        ref={panelRef}
        className="relative flex max-h-[92vh] w-full max-w-[1040px] animate-fade-up flex-col overflow-hidden rounded-panel border border-hairline bg-surface shadow-l4"
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-4 border-b border-hairline px-5 py-4 sm:px-6">
          <h2
            id="architecture-modal-title"
            className="min-w-0 font-display text-[19px] font-normal leading-[1.3] tracking-[-0.015em] text-ink-strong sm:text-[22px]"
          >
            Target Production Architecture (Blueprint)
          </h2>
          <button
            ref={closeRef}
            type="button"
            onClick={onClose}
            aria-label="Close architecture blueprint"
            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-card text-ink-soft transition-colors hover:bg-canvas hover:text-ink-strong"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {/* Body */}
        <div className="nice-scroll flex-1 overflow-y-auto px-5 py-5 sm:px-6 sm:py-6">
          {/* Two-column comparison separated by a single vertical divider */}
          <div className="grid grid-cols-1 gap-6 md:grid-cols-2 md:gap-0 md:divide-x md:divide-hairline">
            <section aria-labelledby="arch-live-title" className="min-w-0 md:pr-6">
              <div className="flex items-center gap-2">
                <MonitorSmartphone className="h-4 w-4 shrink-0 text-good" aria-hidden="true" />
                <h3
                  id="arch-live-title"
                  className="text-caption font-medium leading-[21px] text-ink-strong"
                >
                  Live in This PoC (Client-Side)
                </h3>
              </div>
              <p className="mt-1 text-xs leading-[18px] text-ink-soft">
                Working now in this browser tab · no backend
              </p>
              <ul className="mt-3.5 space-y-2">
                {LIVE_IN_POC.map((item) => (
                  <li key={item} className="flex items-start gap-2.5 text-small leading-[19.5px] text-ink">
                    <Check
                      className="mt-[3px] h-3.5 w-3.5 shrink-0 text-good"
                      strokeWidth={2.2}
                      aria-hidden="true"
                    />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </section>

            <section aria-labelledby="arch-planned-title" className="min-w-0 md:pl-6">
              <div className="flex items-center gap-2">
                <Cloud className="h-4 w-4 shrink-0 text-ink-soft" aria-hidden="true" />
                <h3
                  id="arch-planned-title"
                  className="text-caption font-medium leading-[21px] text-ink-strong"
                >
                  Planned Production Layer (Blueprint)
                </h3>
              </div>
              <p className="mt-1 text-xs leading-[18px] text-ink-soft">
                Target platform · not deployed in this PoC
              </p>
              <ul className="mt-3.5 space-y-2">
                {PLANNED_PRODUCTION.map((item) => (
                  <li
                    key={item}
                    className="flex items-start gap-2.5 text-small leading-[19.5px] text-ink-muted"
                  >
                    <Circle
                      className="mt-[6px] h-1.5 w-1.5 shrink-0 fill-current text-ink-soft"
                      aria-hidden="true"
                    />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </section>
          </div>

          {/* Blueprint diagram */}
          <figure className="mt-5 border-t border-hairline pt-5">
            <div className="overflow-hidden rounded-card border border-hairline bg-white">
              <img
                src="/architecture.png"
                alt="Incident-to-Fix target production architecture blueprint: enterprise data sources feed a forensic analysis backend (Python + LLM), change and risk classification, a regression test generator, a FastAPI workflow orchestration layer, a storage layer with PostgreSQL, ChromaDB and S3/Supabase, plus outputs and reporting."
                width={1536}
                height={1024}
                className="mx-auto h-auto max-h-[60vh] w-full object-contain"
                decoding="async"
              />
            </div>
            <div className="mt-3 flex justify-center">
              <a
                href="/architecture.png"
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 whitespace-nowrap text-small font-medium text-ink-muted underline decoration-hairline-strong underline-offset-[3px] transition-colors hover:text-ink-strong hover:decoration-ink-strong"
              >
                Open full-size image
                <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
              </a>
            </div>
            <p
              id="architecture-modal-description"
              className="mx-auto mt-3 max-w-xl text-center text-xs leading-[18px] text-ink-soft"
            >
              This demo is the client-side PoC. The blueprint is the planned production target — no
              backend, external API calls, or production writes run here.
            </p>
          </figure>
        </div>
      </div>
    </div>,
    document.body,
  );
}
