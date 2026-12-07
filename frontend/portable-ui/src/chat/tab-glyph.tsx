// TabGlyph: what a tab, a project or a space is known by at a glance in a strip of them: its icon in
// its colour, or the colour alone as a dot when it has no icon, or what the caller draws in its place
// (a project's agent mark) tinted the same. Eight tints, told apart by hue in both themes; no tint
// draws in the text's own colour.
//
//   <TabGlyph tint="teal" icon="rocket" />
import * as React from 'react';
import { BookOpen, Briefcase, Bug, Calendar, ChartLine, Code, Coffee, Eye, Flag, FlaskConical, GitBranch, Globe, Heart, House, MessageSquare, Palette, Rocket, Server, Shield, Star, Terminal, Users, Wrench, Zap, type LucideIcon } from 'lucide-react';
import { cn } from '../lib/utils';

export const TINTS = ['', 'slate', 'red', 'amber', 'green', 'teal', 'blue', 'violet', 'pink'] as const;
export type Tint = (typeof TINTS)[number];

export const TAB_ICONS: Readonly<Record<string, LucideIcon>> = {
  home: House, code: Code, rocket: Rocket, bug: Bug, flask: FlaskConical, git: GitBranch, terminal: Terminal, server: Server, shield: Shield,
  zap: Zap, chart: ChartLine, book: BookOpen, chat: MessageSquare, users: Users, calendar: Calendar, briefcase: Briefcase, palette: Palette,
  globe: Globe, eye: Eye, wrench: Wrench, flag: Flag, star: Star, heart: Heart, coffee: Coffee,
};

const INK: Record<Tint, string> = {
  // the standard's labels (lib/palette.ts), in both themes
  '': 'text-muted-foreground', slate: 'text-neutral', red: 'text-label-7', amber: 'text-label-5',
  green: 'text-label-2', teal: 'text-label-6', blue: 'text-label-0',
  violet: 'text-label-4', pink: 'text-label-3',
};

export interface TabGlyphProps extends React.ComponentProps<'span'> {
  tint?: Tint;
  /** A name from TAB_ICONS; "" or unknown: the fallback, else the colour's dot. */
  icon?: string;
  fallback?: React.ReactNode;
  size?: number;
}

function TabGlyph({ tint = '', icon, fallback, size = 16, className, ...props }: TabGlyphProps) {
  const Icon = icon ? TAB_ICONS[icon] : undefined;
  return (
    <span data-slot="tab-glyph" data-tint={tint || undefined} aria-hidden className={cn('inline-grid shrink-0 place-items-center', INK[tint], className)} style={{ width: size, height: size }} {...props}>
      {Icon ? <Icon style={{ width: size, height: size }} /> : fallback ?? <span className={cn('rounded-full bg-current', !tint && 'opacity-60')} style={{ width: size * 0.5, height: size * 0.5 }} />}
    </span>
  );
}

export { TabGlyph };
