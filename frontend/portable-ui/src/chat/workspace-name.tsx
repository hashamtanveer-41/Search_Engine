// WorkspaceName: a workspace's name written the one way everywhere: its agent's mark, then the name, which truncates. The mark is
// decoration (the name is what a screen reader hears): the app passes its own (`mark`), else a neutral agent icon is drawn.
//
//   <WorkspaceName name="Planner" agent="codex" />
//   <WorkspaceName name={w.name} agent={w.provider} mark={<MyAgentLogo id={w.provider} />} className="text-sm font-semibold" />
import * as React from 'react';
import { Bot } from 'lucide-react';
import { cn } from '../lib/utils';

export interface WorkspaceNameProps extends Omit<React.ComponentProps<'span'>, 'children'> {
  /** The workspace's name. */
  name: string;
  /** Its agent's key (kept on the row as `data-agent`, for the app's own styles and tests). */
  agent?: string | null;
  /** The agent's mark, drawn before the name; none draws the neutral agent icon. */
  mark?: React.ReactNode;
  /** The neutral mark's size, in px. */
  markSize?: number;
}

function WorkspaceName({ name, agent, mark, markSize = 14, className, ...props }: WorkspaceNameProps) {
  return (
    <span data-slot="workspace-name" data-agent={agent || undefined} className={cn('flex min-w-0 items-center gap-2', className)} {...props}>
      <span data-slot="workspace-name-mark" aria-hidden="true" className="flex shrink-0 items-center">
        {mark ?? <Bot size={markSize} strokeWidth={2} className="text-muted-foreground" />}
      </span>
      <span className="min-w-0 truncate">{name}</span>
    </span>
  );
}

export { WorkspaceName };
