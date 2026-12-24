import type { ReactNode } from 'react';
import { ChompEmptySpeech } from '../../components/ui/Illustrations';

export function EmptyPanel({ title, text, action }: { title: string; text: string; action?: ReactNode }) {
  return (
    <article className="nb-shadow-lg nb-border-3 bg-light-surface rounded-lg p-xl flex flex-col items-center text-center gap-md">
      <ChompEmptySpeech />
      <div className="flex flex-col gap-xs">
        <h2 className="font-headline text-headline-md text-ink uppercase">{title}</h2>
        <p className="font-body text-body-md text-ink">{text}</p>
      </div>
      {action}
    </article>
  );
}
