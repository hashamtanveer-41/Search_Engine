// StateWord: a state in its own colour (30 Nov 2026: semantic colours back, "the page looks devoid of color"): its colour icon and
// its word, green when it went well, blue while it is under way, amber for a warning, red when it failed, grey when it is neither. Never by
// colour alone: the icon's shape and the word say it too (Modern Web Guidance, color: "Don't use color alone to indicate … its state").
//
//   <StateWord tone="ok">Passed</StateWord>
import * as React from 'react';
import { cn } from '../lib/utils';
import { ColorIcon, type ColorIconName } from '../base/color-icon';

export type StateTone = 'ok' | 'info' | 'warn' | 'bad' | 'neutral';

const ICON: Record<StateTone, ColorIconName | null> = { ok: 'ok', info: 'running', warn: 'warning', bad: 'failed', neutral: null };
const INK: Record<StateTone, string> = { ok: 'text-ok', info: 'text-info', warn: 'text-warn', bad: 'text-bad', neutral: 'text-muted-foreground' };

function StateWord({ tone, className, children, ...props }: React.ComponentProps<'span'> & { tone: StateTone }) {
  const icon = ICON[tone];
  return (
    <span data-slot="state-word" data-tone={tone} className={cn('inline-flex shrink-0 items-center gap-1.5 text-[13px] font-medium', INK[tone], className)} {...props}>
      {icon && <ColorIcon name={icon} className="size-3.5" />}{children}
    </span>
  );
}

export { StateWord };
