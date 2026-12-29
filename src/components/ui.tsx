import type { HTMLAttributes, ReactNode } from 'react';

export type Tone = 'slate' | 'emerald' | 'amber' | 'red' | 'sky' | 'violet';

export function cx(...values: Array<string | false | null | undefined>): string {
  return values.filter(Boolean).join(' ');
}

export const badgeTones: Record<Tone, string> = {
  slate: 'border-pill-border/60 bg-pill-fill/60 text-ink-muted',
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
        'inline-flex items-center gap-1.5 whitespace-nowrap rounded-pill border px-2.5 py-1 text-micro font-medium leading-none',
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
    <p className={cx('text-xs font-medium uppercase tracking-wide text-ink-soft', className)}>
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
    <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between md:gap-8">
      <div className="max-w-3xl">
        <Eyebrow>{eyebrow}</Eyebrow>
        <h2 className="mt-2 font-display text-[26px] font-normal leading-[1.25] tracking-[-0.02em] text-ink-strong xs:text-[30px] xs:leading-[1.3] sm:text-[32px] sm:leading-[42px]">
          {title}
        </h2>
        <p className="mt-2.5 max-w-2xl text-announcement text-ink-muted">{description}</p>
      </div>
      {right && <div className="shrink-0 md:pb-1">{right}</div>}
    </div>
  );
}
