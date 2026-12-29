import type { HTMLAttributes, ReactNode } from 'react';

export type Tone = 'slate' | 'emerald' | 'amber' | 'red' | 'sky' | 'violet';

export function cx(...values: Array<string | false | null | undefined>): string {
  return values.filter(Boolean).join(' ');
}

export const badgeTones: Record<Tone, string> = {
  slate: 'border-pill-border/70 bg-pill-fill/70 text-ink-muted',
  emerald: 'border-good-border bg-good-tint text-good',
  amber: 'border-warn-border bg-warn-tint text-warn',
  red: 'border-bad-border bg-bad-tint text-bad',
  sky: 'border-primary-tint bg-glass text-headline-navy',
  violet: 'border-[#d8cfec] bg-[#f2eef9] text-[#5a4791]',
};

export const dotTones: Record<Tone, string> = {
  slate: 'bg-ink-soft',
  emerald: 'bg-good',
  amber: 'bg-warn',
  red: 'bg-bad',
  sky: 'bg-primary',
  violet: 'bg-[#7059a8]',
};

export function Badge({
  tone = 'slate',
  children,
  className,
  dot = false,
  title,
}: {
  tone?: Tone;
  children: ReactNode;
  className?: string;
  dot?: boolean;
  title?: string;
}) {
  return (
    <span
      title={title}
      className={cx(
        'inline-flex min-h-[24px] items-center gap-1.5 whitespace-nowrap rounded-pill border px-2.5 py-0.5 text-micro font-medium',
        badgeTones[tone],
        className,
      )}
    >
      {dot && <span className={cx('h-1.5 w-1.5 shrink-0 rounded-full', dotTones[tone])} aria-hidden="true" />}
      {children}
    </span>
  );
}

export function Card({ className, children, ...rest }: HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cx('rounded-panel border border-hairline bg-surface', className)}
      {...rest}
    >
      {children}
    </div>
  );
}

export function Eyebrow({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <p className={cx('text-[11px] font-medium uppercase leading-4 tracking-normal text-ink-soft', className)}>
      {children}
    </p>
  );
}

export function SectionHeading({
  eyebrow,
  title,
  description,
  right,
}: {
  eyebrow: string;
  title: string;
  description: string;
  right?: ReactNode;
}) {
  return (
    <div className="flex flex-col gap-5 md:flex-row md:items-end md:justify-between md:gap-8">
      <div className="max-w-[780px]">
        <div className="flex flex-wrap items-center gap-2">
          <p className="eyebrow-chip">{eyebrow}</p>
        </div>
        <h2 className="mt-4 font-display text-[28px] font-normal leading-[1.4] tracking-[-0.02em] text-ink-strong xs:text-[32px] xs:leading-[1.4] sm:text-heading-harness sm:leading-[54px] md:text-display-harness md:leading-[60px]">
          {title}
        </h2>
        <p className="mt-3 max-w-[680px] text-announcement text-ink-muted sm:text-body">
          {description}
        </p>
      </div>
      {right && <div className="shrink-0">{right}</div>}
    </div>
  );
}
