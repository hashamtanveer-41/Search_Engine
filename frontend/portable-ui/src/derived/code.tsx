// Code: a bit of code in running text (a branch, a command, a file): monospace on a raised chip that
// can be selected and copied. Without the chip, monospace alone (in a table cell full of them).
//
//   Push to <Code>feature/docs</Code>, not to <Code>main</Code>.
import * as React from 'react';
import { cn } from '../lib/utils';

export interface CodeProps extends React.ComponentProps<'code'> {
  chip?: boolean;
}

function Code({ chip = true, className, ...props }: CodeProps) {
  return (
    <code data-slot="code" className={cn('font-mono text-[0.88em] break-words select-text', chip && 'rounded-[4px] border bg-muted px-1 py-px', className)} {...props} />
  );
}

export { Code };
