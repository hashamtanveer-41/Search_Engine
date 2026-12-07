// Link: words that go somewhere. `inline` (default) is underlined running text in the colour of the
// text around it, the underline darkening on hover; `plain` has no underline, for a link wrapping a
// card or a row. A link to another site says so with an arrow after it and opens in a new tab; a link
// is never coloured as a state.
//
//   Read the <Link href="/guide/runs">guide to runs</Link>.
//   <Link href="https://github.com/acme/web">acme/web</Link>
import * as React from 'react';
import { ArrowUpRight } from 'lucide-react';
import { cn } from '../lib/utils';

export interface LinkProps extends React.ComponentProps<'a'> {
  variant?: 'inline' | 'plain';
  /** The arrow after a link to another site (default: shown for one). */
  icon?: boolean;
  /** The current page. */
  current?: boolean;
}

/** Whether a link leaves this site. */
export const isExternal = (href: string | undefined) => !!href && /^(https?:)?\/\//i.test(href) && (typeof location === 'undefined' || new URL(href, location.href).origin !== location.origin);

function Link({ variant = 'inline', icon, current, href, className, children, target, rel, ...props }: LinkProps) {
  const away = isExternal(href);
  return (
    <a data-slot="link" data-variant={variant} href={href} aria-current={current ? 'page' : undefined}
      target={target ?? (away ? '_blank' : undefined)} rel={rel ?? (away ? 'noopener noreferrer' : undefined)}
      className={cn('rounded-[2px] outline-none ui-focus',
        variant === 'inline' && 'font-medium text-current underline decoration-mark decoration-1 underline-offset-[3px] hover:decoration-current',
        variant === 'plain' && 'text-current no-underline', className)} {...props}>
      {children}
      {(icon ?? away) && <ArrowUpRight aria-hidden className="ms-0.5 inline size-[0.9em] align-[-0.1em] opacity-60" />}
      {away && <span className="sr-only"> (opens in a new tab)</span>}
    </a>
  );
}

export { Link };
