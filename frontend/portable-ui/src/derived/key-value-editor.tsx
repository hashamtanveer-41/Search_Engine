// KeyValueEditor: a list of name and value pairs to edit (environment variables, headers, secrets):
// a row each, a remove button at its end, and Add under them, which puts the focus in the new row's
// name. Names said twice are marked, so the duplicate is seen before it is saved. With `secret` the
// values are hidden as they are typed and are never shown again.
//
//   <KeyValueEditor rows={vars} onRowsChange={setVars} />
import * as React from 'react';
import { Plus, X } from 'lucide-react';
import { cn } from '../lib/utils';
import { Button } from '../base/button';
import { Input } from '../base/input';

export interface KeyValueRow { key: string; value: string }

export interface KeyValueEditorProps extends Omit<React.ComponentProps<'div'>, 'children'> {
  rows: readonly KeyValueRow[];
  onRowsChange(rows: KeyValueRow[]): void;
  secret?: boolean;
  keyLabel?: string;
  valueLabel?: string;
  addLabel?: string;
  /** What a name must look like (an environment variable's: letters, digits, _). */
  keyPattern?: RegExp;
}

function KeyValueEditor({ rows, onRowsChange, secret = false, keyLabel, valueLabel, addLabel, keyPattern, className, ...props }: KeyValueEditorProps) {
  const names = { key: keyLabel ?? (secret ? 'Secret name' : 'Variable name'), value: valueLabel ?? (secret ? 'Secret value' : 'Variable value'), add: addLabel ?? (secret ? 'Add secret' : 'Add variable') };
  const focusNew = React.useRef(false);
  const list = React.useRef<HTMLDivElement>(null);
  React.useEffect(() => {
    if (!focusNew.current) return;
    focusNew.current = false;
    list.current?.querySelector<HTMLInputElement>('[data-slot=key-value-row]:last-child input')?.focus();
  }, [rows.length]);
  const set = (i: number, part: Partial<KeyValueRow>) => onRowsChange(rows.map((r, j) => (j === i ? { ...r, ...part } : r)));
  const counts = new Map<string, number>();
  for (const r of rows) if (r.key.trim()) counts.set(r.key.trim(), (counts.get(r.key.trim()) ?? 0) + 1);
  return (
    <div data-slot="key-value-editor" className={cn('grid gap-2', className)} {...props}>
      {rows.length > 0 && (
        <div ref={list} className="grid gap-1.5">
          {rows.map((r, i) => {
            const twice = (counts.get(r.key.trim()) ?? 0) > 1;
            const wrong = !!r.key && !!keyPattern && !keyPattern.test(r.key);
            return (
              <div key={i} data-slot="key-value-row" className="grid grid-cols-[minmax(0,2fr)_minmax(0,3fr)_auto] items-start gap-1.5">
                <div className="grid gap-0.5">
                  <Input aria-label={`${names.key} ${i + 1}`} value={r.key} spellCheck={false} className="font-mono text-[13px]" placeholder="NAME"
                    aria-invalid={twice || wrong || undefined} onChange={(e) => set(i, { key: e.target.value })} />
                  {(twice || wrong) && <span className="text-xs text-destructive">{twice ? 'Named twice' : 'Not a valid name'}</span>}
                </div>
                <Input aria-label={`${names.value} ${i + 1}`} value={r.value} type={secret ? 'password' : 'text'} autoComplete="off" spellCheck={false}
                  className="font-mono text-[13px]" placeholder="value" onChange={(e) => set(i, { value: e.target.value })} />
                <Button type="button" variant="ghost" size="icon" aria-label={`Remove ${r.key || `row ${i + 1}`}`} className="text-muted-foreground" onClick={() => onRowsChange(rows.filter((_, j) => j !== i))}><X /></Button>
              </div>
            );
          })}
        </div>
      )}
      <Button type="button" variant="outline" size="sm" className="justify-self-start" onClick={() => { focusNew.current = true; onRowsChange([...rows, { key: '', value: '' }]); }}>
        <Plus />{names.add}
      </Button>
    </div>
  );
}

export { KeyValueEditor };
