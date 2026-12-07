// ColorIcon: an icon that names a thing or a state (30 Nov 2026: colour back, then flat, then "drop the colors from all icons,
// just stays on some, brand always preserve their color"). A thing (a section, a page, a kind of file) is grey, as text is; a state that
// means something (passed, running, a warning, failed) is flat in its state's tone: its line in the tone and a light fill of it. Brand
// marks are BrandMark's, always in their own colours. Lucide stays plain for the small glyphs inside controls (chevrons, close, more); a ColorIcon names a thing or a
// state. Decorative unless it has a `label`, as the Modern Web Guidance icons guide asks: one that says something alone is an image
// with a name. Every tone reads at 3:1 or more on the page in both themes (tone-contrast.test.ts holds the inks to 4.5:1).
//
//   <ColorIcon name="chat" />                      16 px, hidden from screen readers
//   <ColorIcon name="warning" label="Delayed" className="size-5" />
import * as React from 'react';
import {
  AlarmClock, AppWindow, Bell, Bot, Calendar, ChartLine, CircleAlert, CircleCheck, CircleHelp, CircleX, Clock, Code, Cpu, Database, File, FileArchive,
  FileDiff, FileText, Film, FlaskConical, Flag, FolderKanban, Globe, History, House, Image, LayoutDashboard, Lightbulb, Link, ListChecks, Lock, Mail,
  MessageSquare, Monitor, Music, Pencil, Pin, RefreshCw, Rocket, ScrollText, Search, Send, Settings, ShieldCheck, SquareTerminal, Star, TriangleAlert,
  User, Users, Wrench, type LucideIcon,
} from 'lucide-react';
import { cn } from '../lib/utils';

/** The tones an icon takes: the four states, the identity tones (def blue, thm violet, ex teal, tip amber) and neutral grey. */
export type IconTone = 'ok' | 'info' | 'warn' | 'bad' | 'def' | 'thm' | 'ex' | 'tip' | 'neutral';

const ICONS = {
  // places and sections: grey (30 Nov 2026: "drop the colors from all icons, just stays on some"). The places are the real app's
  // own glyphs (PlacesNav PLACE_ICONS; 3 Dec 2026: Home and Apps were the same grid): workspaces are its projects
  home: [House, 'neutral'], workspaces: [FolderKanban, 'neutral'], calendar: [Calendar, 'neutral'], docs: [FileText, 'neutral'], apps: [AppWindow, 'neutral'],
  machines: [Cpu, 'neutral'], ship: [Rocket, 'neutral'], insights: [ChartLine, 'neutral'],
  overview: [LayoutDashboard, 'neutral'], terminal: [SquareTerminal, 'neutral'], chat: [MessageSquare, 'neutral'], changes: [FileDiff, 'neutral'],
  tasks: [ListChecks, 'neutral'], tests: [FlaskConical, 'neutral'], previews: [Globe, 'neutral'], media: [Image, 'neutral'], logs: [ScrollText, 'neutral'],
  gatekeeper: [ShieldCheck, 'neutral'], activity: [History, 'neutral'], screen: [Monitor, 'neutral'], settings: [Settings, 'neutral'],
  help: [CircleHelp, 'neutral'], notifications: [Bell, 'neutral'], search: [Search, 'neutral'], agent: [Bot, 'neutral'], 'finish-line': [Flag, 'neutral'],
  // states, in their state's tone: where colour says something
  ok: [CircleCheck, 'ok'], running: [Clock, 'info'], warning: [TriangleAlert, 'warn'], failed: [CircleX, 'bad'], error: [CircleAlert, 'bad'],
  question: [CircleHelp, 'neutral'], due: [AlarmClock, 'warn'],
  // kinds of file and of link
  document: [FileText, 'neutral'], code: [Code, 'neutral'], picture: [Image, 'neutral'], video: [Film, 'neutral'], audio: [Music, 'neutral'], archive: [FileArchive, 'neutral'],
  file: [File, 'neutral'], open: [Globe, 'neutral'], locked: [Lock, 'neutral'], once: [Send, 'neutral'], link: [Link, 'neutral'],
  // the rest named on the pages
  commit: [FileDiff, 'neutral'], deploy: [Globe, 'neutral'], message: [MessageSquare, 'neutral'], task: [ListChecks, 'neutral'], people: [Users, 'neutral'],
  person: [User, 'neutral'], mail: [Mail, 'neutral'], edit: [Pencil, 'neutral'], sync: [RefreshCw, 'neutral'], database: [Database, 'neutral'], tool: [Wrench, 'neutral'],
  idea: [Lightbulb, 'neutral'], pin: [Pin, 'neutral'], star: [Star, 'neutral'], window: [AppWindow, 'neutral'],
} satisfies Record<string, readonly [LucideIcon, IconTone]>;

export type ColorIconName = keyof typeof ICONS;
export const COLOR_ICON_NAMES = Object.keys(ICONS) as ColorIconName[];

const INK: Record<IconTone, string> = {
  ok: 'text-ok', info: 'text-info', warn: 'text-warn', bad: 'text-bad', def: 'text-def', thm: 'text-thm', ex: 'text-ex', tip: 'text-tip', neutral: 'text-muted-foreground',
};

/** An icon's shape and tone, for a caller that draws it its own way. */
export const colorIconOf = (name: ColorIconName): { icon: LucideIcon; tone: IconTone } => ({ icon: ICONS[name][0], tone: ICONS[name][1] });

export interface ColorIconProps extends Omit<React.ComponentProps<'svg'>, 'children'> {
  name: ColorIconName;
  /** Another tone than the icon's own (a section's icon red while it holds a failure). */
  tone?: IconTone;
  /** Says something on its own: drawn as an image with this name. Without it the icon is decoration. */
  label?: string;
}

function ColorIcon({ name, tone, label, className, ...props }: ColorIconProps) {
  const [Icon, own] = ICONS[name];
  const t = tone ?? own;
  return (
    <Icon data-slot="color-icon" data-icon={name} data-tone={t} {...(label ? { role: 'img', 'aria-label': label } : { 'aria-hidden': true })}
      // a coloured one is flat: the line in the tone, and the shapes it closes filled with the same tone, lightly; a grey one is a line
      fill={t === 'neutral' ? 'none' : 'currentColor'} fillOpacity={t === 'neutral' ? undefined : 0.16} className={cn('size-4 shrink-0', INK[t], className)} {...props} />
  );
}

export { ColorIcon };
