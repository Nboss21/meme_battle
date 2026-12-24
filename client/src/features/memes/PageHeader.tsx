import type { ReactNode } from 'react';

export function PageHeader({ title, intro, action }: { title: string; intro: string; action?: ReactNode }) {
  return (
    <section className="flex flex-wrap items-center justify-between gap-md py-xs">
      <div className="flex flex-col gap-xs">
        <h1 className="font-display text-display-lg-mobile md:text-display-lg text-ink uppercase">{title}</h1>
        <p className="font-body text-body-lg text-ink">{intro}</p>
      </div>
      {action}
    </section>
  );
}
