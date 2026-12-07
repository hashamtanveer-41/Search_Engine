// CopyButton: a button that puts some text on the clipboard (a commit id, a command, an error's
// details) and says it did, with a tick, for a moment; if the clipboard refuses, it says so in the bad
// tone for longer. The text can be made when pressed (a function, sync or not). CopyField is the
// same with the value shown beside it; this is the button alone.
//
//   <CopyButton text="git checkout 7e5905b" />
//   <CopyButton text={commit} label="Copy commit id" iconOnly variant="ghost" size="icon-sm" />
import * as React from 'react';
import { Check, Copy, X } from 'lucide-react';
import { Button } from '../base/button';
import { COPIED_MS } from './copy-field';

export interface CopyButtonProps extends Omit<React.ComponentProps<typeof Button>, 'onClick' | 'children' | 'onError'> {
  /** The text, or what makes it when pressed. */
  text: string | (() => string | Promise<string>);
  /** What it does, and its name while idle. */
  label?: string;
  /** An icon alone; `label` still names it. */
  iconOnly?: boolean;
  /** The idle icon (a link for "Copy link"). */
  icon?: React.ReactNode;
  onCopy?(): void;
  onError?(): void;
}

function CopyButton({ text, label = 'Copy', iconOnly = false, icon, variant = 'outline', size, onCopy, onError, ...props }: CopyButtonProps) {
  const [state, setState] = React.useState<'idle' | 'copied' | 'failed'>('idle');
  const timer = React.useRef<ReturnType<typeof setTimeout>>(undefined);
  React.useEffect(() => () => clearTimeout(timer.current), []);
  const press = async () => {
    let ok = false;
    try {
      await navigator.clipboard.writeText(typeof text === 'function' ? await text() : text);
      ok = true;
    } catch { /* refused: said below */ }
    setState(ok ? 'copied' : 'failed');
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setState('idle'), ok ? COPIED_MS : COPIED_MS * 3);
    if (ok) onCopy?.(); else onError?.();
  };
  const said = state === 'copied' ? 'Copied' : state === 'failed' ? 'Copy failed' : label;
  const glyph = state === 'copied' ? <Check aria-hidden className="text-ok" /> : state === 'failed' ? <X aria-hidden className="text-bad" /> : (icon ?? <Copy aria-hidden />);
  return (
    <>
      <Button type="button" variant={variant} size={size ?? (iconOnly ? 'icon-sm' : 'sm')} onClick={press}
        aria-label={iconOnly ? said : undefined} data-copied={state === 'copied' || undefined} data-failed={state === 'failed' || undefined} {...props}>
        {glyph}
        {!iconOnly && <span>{said}</span>}
      </Button>
      {/* Beside it, so the button's name is not said twice. */}
      <span role="status" className="sr-only">{state === 'idle' ? '' : said}</span>
    </>
  );
}

export { CopyButton };
