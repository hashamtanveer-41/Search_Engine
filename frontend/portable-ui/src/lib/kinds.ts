// The kinds of thing a row can be (a commit, a task, a message…): each one its own colour and icon, the same everywhere the app shows that
// kind (2 Dec 2026: "each thing assigned a particular color that is persisted all across atlas"). The colours are tokens in
// styles.css (--commit, --commit-soft…), light and dark, listed in palette.ts; a tone (ok, warn, bad, info) says a state, a kind says what
// a thing is, and the two are never the same colour.
import { Bot, FileText, FlaskConical, Globe, GitCommitHorizontal, MessageSquare, Rocket, ShieldCheck, SquareCheck, Tag, type LucideIcon } from 'lucide-react';
import type { THING_TOKENS } from './palette';

export type ThingKind = (typeof THING_TOKENS)[number];

export interface KindLook {
  /** What it is, as a person reads it: "Commit". */
  label: string;
  /** Its name for a list of them: "Commits". */
  plural: string;
  /** Its ink: words and an icon. */
  ink: string;
  /** Its soft fill: a chip, a tile behind an icon. */
  soft: string;
  icon: LucideIcon;
}

export const KINDS: Record<ThingKind, KindLook> = {
  commit: { label: 'Commit', plural: 'Commits', ink: 'text-commit', soft: 'bg-commit-soft', icon: GitCommitHorizontal },
  task: { label: 'Task', plural: 'Tasks', ink: 'text-task', soft: 'bg-task-soft', icon: SquareCheck },
  message: { label: 'Message', plural: 'Messages', ink: 'text-message', soft: 'bg-message-soft', icon: MessageSquare },
  deploy: { label: 'Deploy', plural: 'Deploys', ink: 'text-deploy', soft: 'bg-deploy-soft', icon: Rocket },
  gatekeeper: { label: 'Gatekeeper', plural: 'Gatekeeper', ink: 'text-gatekeeper', soft: 'bg-gatekeeper-soft', icon: ShieldCheck },
  agent: { label: 'Agent', plural: 'Agents', ink: 'text-agent', soft: 'bg-agent-soft', icon: Bot },
  preview: { label: 'Preview', plural: 'Previews', ink: 'text-preview', soft: 'bg-preview-soft', icon: Globe },
  test: { label: 'Test', plural: 'Tests', ink: 'text-test', soft: 'bg-test-soft', icon: FlaskConical },
  doc: { label: 'Doc', plural: 'Docs', ink: 'text-doc', soft: 'bg-doc-soft', icon: FileText },
  release: { label: 'Release', plural: 'Releases', ink: 'text-release', soft: 'bg-release-soft', icon: Tag },
};
