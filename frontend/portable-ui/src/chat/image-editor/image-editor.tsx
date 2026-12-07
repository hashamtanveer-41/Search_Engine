// ImageEditor: marks drawn on a picture before it is sent: pen, arrow, box, circle, text, and annotations
// (text that starts hidden: a note about the picture rather than a mark on it). The app's editor rebuilt
// in portable-ui's design, laid out as Murillo chose (29 Nov 2026, "B"): the tools down a rail on the left
// (tools, colour, stroke), the picture on its own stage, and the layers in a panel on the right.
//
// Select (V) picks a mark on the picture or in the list, to recolour, restroke, hide, rename or delete it;
// it never moves one. Every change is one step of undo (Ctrl+Z) and redo (Ctrl+Shift+Z), named in the top
// bar. In the list a layer can also be renamed (double-click), raised or lowered, and every layer shown,
// hidden or cleared at once.
//
// Nothing touches the picture: Done hands back the layers and the picture's natural size (The app, 8 Nov
// 2026: "nothing burned onto images"), which is why there is no crop. It is only ever opened on a picture
// still in the composer: "images cannot be edited once uploaded to keep chat history intact".
//
//   <ImageEditor open={open} src={url} name="board.png" layers={layers} onSave={(l, size) => …} onClose={() => setOpen(false)} />
import * as React from 'react';
import {
  ArrowDown, ArrowUp, ArrowUpRight, Circle, Eye, EyeOff, Layers, MousePointer2, Pencil, Redo2, Square, StickyNote, Trash2, Type, Undo2, type LucideIcon,
} from 'lucide-react';
import { cn } from '../../lib/utils';
import { Button } from '../../base/button';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '../../base/dialog';
import { Tooltip, TooltipContent, TooltipTrigger } from '../../base/tooltip';
import { Keys, keyName, type Combo } from '../../keys';
import {
  DEFAULT_LAYER_TEXT_SIZE, DEFAULT_LAYER_WIDTH, LAYER_COLORS, MAX_LAYER_TEXT, addLayer, addPenPoint, describeLayer, layerHistory, layerIsHidden, layerPointIn, redoLayer,
  removeLayer, setLayerHidden, shapeIsDrawn, undoLayer, type ImageLayer, type ImageLayerType, type LayerHistory, type LayerPoint,
} from './image-layers';
import { layerAt, layerBox } from './layer-hit';
import { LayerShape } from './layer-shape';

/** A tool is a kind of mark, "note" (a text layer that starts hidden), or "select". */
type Tool = ImageLayerType | 'note' | 'select';

const TOOLS: readonly { tool: Tool; label: string; key: string; icon: LucideIcon }[] = [
  { tool: 'select', label: 'Select', key: 'v', icon: MousePointer2 },
  { tool: 'pen', label: 'Pen', key: 'p', icon: Pencil },
  { tool: 'arrow', label: 'Arrow', key: 'a', icon: ArrowUpRight },
  { tool: 'rect', label: 'Box', key: 'b', icon: Square },
  { tool: 'ellipse', label: 'Circle', key: 'c', icon: Circle },
  { tool: 'text', label: 'Text', key: 't', icon: Type },
  { tool: 'note', label: 'Annotation', key: 'n', icon: StickyNote },
];

const TYPE_ICON: Record<ImageLayerType, LucideIcon> = { pen: Pencil, arrow: ArrowUpRight, rect: Square, ellipse: Circle, text: Type };

/** Stroke widths, as fractions of the picture's width: the middle one is the app's. */
const STROKES = [
  { width: DEFAULT_LAYER_WIDTH / 2, label: 'Thin stroke', dot: 4 },
  { width: DEFAULT_LAYER_WIDTH, label: 'Medium stroke', dot: 7 },
  { width: DEFAULT_LAYER_WIDTH * 2, label: 'Thick stroke', dot: 10 },
] as const;

/** A hidden layer is still drawn in the editor, faintly, so you can see what you are working with. */
const HIDDEN_IN_EDITOR = 0.4;

export interface ImageEditorProps {
  open: boolean;
  /** The picture: a local preview or its URL. It is shown, never changed. */
  src: string;
  name: string;
  /** The marks it has so far: opening it again brings them all back. */
  layers: readonly ImageLayer[];
  /** Done: every mark, and the picture's natural size, which they are placed against. */
  onSave(layers: readonly ImageLayer[], natural: { width: number; height: number }): void;
  onClose(): void;
}

/** A change to the layers as one undo step (image-layers' own helpers cover adding, removing and hiding). */
const replaced = (h: LayerHistory, present: readonly ImageLayer[]): LayerHistory => ({ past: [...h.past, h.present], present, future: [] });
const changeLayer = (h: LayerHistory, id: string, patch: Partial<ImageLayer>) => replaced(h, h.present.map((l) => (l.id === id ? { ...l, ...patch } : l)));
/** One place up (`by` 1, drawn later, over more) or down (-1). */
export function moveLayer(h: LayerHistory, id: string, by: 1 | -1): LayerHistory {
  const i = h.present.findIndex((l) => l.id === id);
  const j = i + by;
  if (i < 0 || j < 0 || j >= h.present.length) return h;
  const next = [...h.present];
  [next[i], next[j]] = [next[j], next[i]];
  return replaced(h, next);
}
const nameOf = (layer: ImageLayer) => layer.name?.trim() || describeLayer(layer);

/** A text layer with its pixels, drawn as the editor shows it: from here on it looks the same whatever fonts a reader has. Left as it is where there is no canvas. */
function withRasterText(layer: ImageLayer, natural: { width: number; height: number }): ImageLayer {
  if (layer.type !== 'text' || layer.raster || !layer.text) return layer;
  const canvas = document.createElement('canvas');
  let context: CanvasRenderingContext2D | null = null;
  try { context = canvas.getContext('2d'); } catch { /* no canvas (a test): the text stays text */ }
  if (!context) return layer;
  const fontSize = (layer.size ?? DEFAULT_LAYER_TEXT_SIZE) * natural.width;
  const font = `600 ${fontSize}px sans-serif`;
  const pad = Math.ceil(fontSize / 6);
  context.font = font;
  canvas.width = Math.ceil(context.measureText(layer.text).width) + pad * 2;
  canvas.height = Math.ceil(fontSize * 1.3) + pad * 2;
  // Setting the size cleared the context.
  context.font = font;
  context.textBaseline = 'hanging';
  context.lineJoin = 'round';
  context.lineWidth = fontSize / 6;
  context.strokeStyle = '#000000';
  context.fillStyle = layer.color;
  context.strokeText(layer.text, pad, pad);
  context.fillText(layer.text, pad, pad);
  const [x, y] = layer.points[0];
  return { ...layer, raster: { png: canvas.toDataURL('image/png').split(',')[1], box: [x - pad / natural.width, y - pad / natural.height, canvas.width / natural.width, canvas.height / natural.height] } };
}

function ImageEditor(props: ImageEditorProps) {
  const [asking, setAsking] = React.useState(false);
  // Opened again (it can stay mounted between pictures), it does not start on the last one's Close and lose these marks?
  const [wasOpen, setWasOpen] = React.useState(props.open);
  if (props.open !== wasOpen) { setWasOpen(props.open); if (props.open) setAsking(false); }
  const changed = React.useRef(false);
  // Escape lets go of a selection or ends a text before it closes anything: the editor says whether it took it.
  const escape = React.useRef<() => boolean>(() => false);
  // The editor's keys are heard on the dialog itself: a press on the picture leaves the focus there, outside the editor's own box.
  const keys = React.useRef<(e: React.KeyboardEvent) => void>(() => undefined);
  const requestClose = () => (changed.current && !asking ? setAsking(true) : props.onClose());
  return (
    <Dialog open={props.open} onOpenChange={(o) => { if (!o) requestClose(); }}>
      <DialogContent showCloseButton={false} fullOnPhone data-slot="image-editor"
        onEscapeKeyDown={(e) => { if (document.activeElement instanceof HTMLInputElement || escape.current()) e.preventDefault(); }}
        onKeyDown={(e) => keys.current(e)}
        className="flex h-[min(92dvh,60rem)] w-[min(96vw,84rem)] max-w-none flex-col gap-0 overflow-hidden p-0 sm:max-w-none">
        {/* Remounted per picture, so one picture's marks and undo steps never reach the next. */}
        {props.open && <Editor key={props.src} {...props} asking={asking} setAsking={setAsking} changed={changed} escape={escape} keys={keys} requestClose={requestClose} />}
      </DialogContent>
    </Dialog>
  );
}

interface EditorProps extends ImageEditorProps {
  asking: boolean;
  setAsking(a: boolean): void;
  changed: React.RefObject<boolean>;
  escape: React.RefObject<() => boolean>;
  keys: React.RefObject<(e: React.KeyboardEvent) => void>;
  requestClose(): void;
}

function Editor({ src, name, layers, onSave, onClose, asking, setAsking, changed, escape, keys, requestClose }: EditorProps) {
  const [history, setHistory] = React.useState(() => layerHistory(layers));
  const [tool, setTool] = React.useState<Tool>('pen');
  const [color, setColor] = React.useState<string>(LAYER_COLORS[0].hex);
  const [stroke, setStroke] = React.useState<number>(STROKES[1].width);
  const [natural, setNatural] = React.useState<{ width: number; height: number } | null>(null);
  const [failed, setFailed] = React.useState(false);
  const [panel, setPanel] = React.useState(true);
  const [pointed, setPointed] = React.useState<string | null>(null);
  const [selected, setSelected] = React.useState<string | null>(null);
  const [renaming, setRenaming] = React.useState<string | null>(null);
  /** The mark being drawn: drawn as a layer, added to the history when the pointer lifts. */
  const [draft, setDraft] = React.useState<ImageLayer | null>(null);
  const [typing, setTyping] = React.useState<{ at: LayerPoint; value: string; note: boolean } | null>(null);
  const svg = React.useRef<SVGSVGElement>(null);
  const made = React.useRef(0);
  const newId = () => `${Date.now().toString(36)}-${(made.current += 1)}`;
  changed.current = history.present !== layers;
  const chosen = selected ? history.present.find((l) => l.id === selected) : undefined;
  // A selection whose layer went (undo, delete) is let go.
  React.useEffect(() => { if (selected && !chosen) setSelected(null); }, [selected, chosen]);
  escape.current = () => {
    if (typing) { setTyping(null); return true; }
    if (selected) { setSelected(null); return true; }
    return false;
  };
  const save = () => { if (natural) onSave(history.present.map((l) => withRasterText(l, natural)), natural); };
  const pickTool = (t: Tool) => { setTool(t); if (t !== 'select') setSelected(null); };
  const pickColor = (hex: string) => { setColor(hex); if (chosen && chosen.color !== hex) setHistory((h) => changeLayer(h, chosen.id, { color: hex })); };
  const pickStroke = (w: number) => { setStroke(w); if (chosen && chosen.type !== 'text' && chosen.width !== w) setHistory((h) => changeLayer(h, chosen.id, { width: w })); };
  const remove = (id: string) => { setHistory((h) => removeLayer(h, id)); if (selected === id) setSelected(null); };
  const select = (id: string | null) => {
    setSelected(id);
    const l = id ? history.present.find((x) => x.id === id) : undefined;
    // The rail shows the chosen mark's colour and stroke, so a press there changes it.
    if (l) { setColor(l.color); if (l.width) setStroke(l.width); }
  };

  const pointOf = (e: React.PointerEvent) => layerPointIn(e.clientX, e.clientY, svg.current!.getBoundingClientRect());
  const commitText = () => {
    const text = typing?.value.trim();
    if (typing && text) {
      const { at, note } = typing;
      setHistory((h) => addLayer(h, { id: newId(), type: 'text', color, points: [at], text, size: DEFAULT_LAYER_TEXT_SIZE, ...(note ? { annotation: true, opacity: 0 } : {}) }));
    }
    setTyping(null);
  };
  const onDown = (e: React.PointerEvent) => {
    if (e.button !== 0) return;
    if (typing) { commitText(); return; }
    const at = pointOf(e);
    if (tool === 'select') { select(natural ? layerAt(history.present, at, natural)?.id ?? null : null); return; }
    if (tool === 'text' || tool === 'note') {
      // Not from this press: the field takes the focus when the press has finished.
      e.preventDefault();
      setTyping({ at, value: '', note: tool === 'note' });
      return;
    }
    svg.current!.setPointerCapture?.(e.pointerId);
    setDraft({ id: newId(), type: tool, color, width: stroke, points: tool === 'pen' ? [at] : [at, at] });
  };
  const onMove = (e: React.PointerEvent) => {
    if (tool === 'select' && natural && !draft) { setPointed(layerAt(history.present, pointOf(e), natural)?.id ?? null); return; }
    if (!draft) return;
    const at = pointOf(e);
    setDraft((d) => (d ? { ...d, points: d.type === 'pen' ? addPenPoint(d.points, at) : [d.points[0], at] } : d));
  };
  const onUp = () => {
    if (!draft) return;
    if (draft.type === 'pen' || shapeIsDrawn(draft.points[0], draft.points[1])) setHistory((h) => addLayer(h, draft));
    setDraft(null);
  };
  const onKeyDown = (e: React.KeyboardEvent) => {
    if (typing || e.target instanceof HTMLInputElement) return;
    const mod = e.ctrlKey || e.metaKey;
    if (mod && e.key.toLowerCase() === 'z') { e.preventDefault(); setHistory((h) => (e.shiftKey ? redoLayer(h) : undoLayer(h))); return; }
    if (mod && e.key.toLowerCase() === 'y') { e.preventDefault(); setHistory(redoLayer); return; }
    if (mod || e.altKey) return;
    if (chosen && (e.key === 'Delete' || e.key === 'Backspace')) { e.preventDefault(); remove(chosen.id); return; }
    const t = TOOLS.find((x) => x.key === e.key.toLowerCase());
    if (t) { e.preventDefault(); pickTool(t.tool); return; }
    const c = LAYER_COLORS[Number(e.key) - 1];
    if (c) { e.preventDefault(); pickColor(c.hex); }
  };
  keys.current = onKeyDown;
  const shown = React.useMemo(() => (draft ? [...history.present, draft] : history.present), [history.present, draft]);
  const strokeless = tool === 'text' || tool === 'note' || (tool === 'select' && (!chosen || chosen.type === 'text'));
  const lit = selected ?? pointed;
  const allHidden = history.present.length > 0 && history.present.every(layerIsHidden);
  const steps = (n: number) => (n === 1 ? '1 step' : `${n} steps`);

  const rail = (
    <div role="toolbar" aria-label="Drawing tools" aria-orientation="vertical" data-slot="image-editor-rail"
      className="flex shrink-0 items-center gap-1 overflow-auto border-b bg-card px-2 py-1.5 sm:flex-col sm:border-e sm:border-b-0 sm:px-2 sm:py-3">
      {TOOLS.map((t, i) => (
        <React.Fragment key={t.tool}>
          {i === 1 && <span aria-hidden className="mx-0.5 h-5 w-px shrink-0 bg-border sm:mx-0 sm:my-0.5 sm:h-px sm:w-5" />}
          <Tooltip>
            <TooltipTrigger asChild>
              <Button variant={tool === t.tool ? 'secondary' : 'ghost'} size="icon-sm" aria-label={t.label} aria-pressed={tool === t.tool} onClick={() => pickTool(t.tool)}
                className={cn('relative shrink-0', tool === t.tool && 'ring-1 ring-foreground/15')}><t.icon />
                {/* Its key, on the tool itself: seen at once, not only in the tooltip. */}
                <kbd aria-hidden className="pointer-events-none absolute -right-0.5 -bottom-0.5 rounded-[3px] border bg-card px-[3px] font-sans text-[9px] leading-[11px] font-medium text-muted-foreground">{t.key.toUpperCase()}</kbd></Button>
            </TooltipTrigger>
            <TooltipContent side="right">{t.label}<span className="ms-2 text-muted-foreground">{keyName(t.key.toUpperCase() as Combo)}</span></TooltipContent>
          </Tooltip>
        </React.Fragment>
      ))}
      <span aria-hidden className="mx-0.5 h-5 w-px shrink-0 bg-border sm:mx-0 sm:my-1 sm:h-px sm:w-5" />
      <div role="radiogroup" aria-label="Colour" className="flex items-center gap-0.5 sm:flex-col">
        {LAYER_COLORS.map((c, i) => (
          <Tooltip key={c.hex}>
            <TooltipTrigger asChild>
              <button type="button" role="radio" aria-checked={color === c.hex} aria-label={c.name} onClick={() => pickColor(c.hex)}
                className="relative grid size-7 shrink-0 place-items-center rounded-full outline-none focus-visible:ring-2 focus-visible:ring-ring/50">
                <span className={cn('block size-4.5 rounded-full border border-border transition-transform', color === c.hex && 'scale-110 ring-2 ring-foreground ring-offset-2 ring-offset-card')} style={{ background: c.hex }} />
                <kbd aria-hidden className="pointer-events-none absolute -right-1 -bottom-1 rounded-[3px] border bg-card px-[3px] font-sans text-[9px] leading-[11px] font-medium text-muted-foreground">{i + 1}</kbd>
              </button>
            </TooltipTrigger>
            <TooltipContent side="right">{chosen ? `Make it ${c.name.toLowerCase()}` : c.name}<span className="ms-2 text-muted-foreground">{keyName(String(i + 1) as Combo)}</span></TooltipContent>
          </Tooltip>
        ))}
      </div>
      <span aria-hidden className="mx-0.5 h-5 w-px shrink-0 bg-border sm:mx-0 sm:my-1 sm:h-px sm:w-5" />
      <div role="radiogroup" aria-label="Stroke" aria-disabled={strokeless || undefined} className={cn('flex items-center gap-0.5 sm:flex-col', strokeless && 'opacity-40')}>
        {STROKES.map((s) => (
          <button key={s.label} type="button" role="radio" aria-checked={stroke === s.width} aria-label={s.label} title={s.label} disabled={strokeless} onClick={() => pickStroke(s.width)}
            className={cn('grid size-7 shrink-0 place-items-center rounded-md outline-none hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring/50 disabled:hover:bg-transparent', stroke === s.width && 'bg-secondary')}>
            <span className="block rounded-full" style={{ width: s.dot, height: s.dot, background: color === '#ffffff' ? 'var(--foreground)' : color }} />
          </button>
        ))}
      </div>
    </div>
  );

  const layerList = (
    <aside aria-label="Layers" data-slot="image-editor-layers" className="flex max-h-56 min-h-0 w-full shrink-0 flex-col border-t bg-card sm:max-h-none sm:w-72 sm:border-t-0 sm:border-s">
      <div className="flex items-center gap-1 px-4 pt-3 pb-2">
        <h3 className="text-sm font-medium">Layers</h3>
        <span className="text-xs text-muted-foreground tabular-nums">{history.present.length}</span>
        {history.present.length > 0 && (
          <div className="ms-auto flex items-center">
            <Button variant="ghost" size="xs" onClick={() => setHistory((h) => replaced(h, h.present.map((l) => ({ ...l, opacity: allHidden ? 1 : 0 }))))}>
              {allHidden ? <Eye /> : <EyeOff />}{allHidden ? 'Show all' : 'Hide all'}
            </Button>
            <Button variant="ghost" size="xs" className="text-muted-foreground hover:text-destructive" onClick={() => { setHistory((h) => replaced(h, [])); setSelected(null); }}>Clear</Button>
          </div>
        )}
      </div>
      {history.present.length === 0 ? (
        <p className="px-4 pb-4 text-sm text-muted-foreground">Each mark you draw is a layer of its own, kept beside the picture. Hide one to send it unseen.</p>
      ) : (
        <ul role="listbox" aria-label="Layers, top first" className="grid min-h-0 content-start gap-px overflow-y-auto px-2 pb-2">
          {[...history.present].reverse().map((layer, k) => {
            const hidden = layerIsHidden(layer);
            const label = nameOf(layer);
            const Icon = layer.annotation ? StickyNote : TYPE_ICON[layer.type];
            const isSelected = selected === layer.id;
            return (
              <li key={layer.id} role="option" aria-selected={isSelected} aria-label={label} data-layer={layer.id}
                onPointerEnter={() => setPointed(layer.id)} onPointerLeave={() => setPointed((p) => (p === layer.id ? null : p))}
                onClick={() => { if (renaming !== layer.id) select(isSelected ? null : layer.id); }}
                className={cn('group/layer flex cursor-default items-center gap-1.5 rounded-md py-0.5 ps-1 pe-1 hover:bg-accent', isSelected && 'bg-accent ring-1 ring-foreground/15')}>
                <Button variant="ghost" size="icon-xs" aria-label={`${hidden ? 'Show' : 'Hide'} ${label}`} aria-pressed={!hidden}
                  onClick={(e) => { e.stopPropagation(); setHistory((h) => setLayerHidden(h, layer.id, !hidden)); }} className={cn(hidden && 'text-muted-foreground')}>{hidden ? <EyeOff /> : <Eye />}</Button>
                <span aria-hidden className="relative grid size-5 shrink-0 place-items-center rounded-sm bg-muted">
                  <Icon className="size-3" />
                  <span className="absolute -right-0.5 -bottom-0.5 size-2 rounded-full border border-card" style={{ background: layer.color }} />
                </span>
                {renaming === layer.id ? (
                  <input autoFocus aria-label={`Name of ${describeLayer(layer)}`} defaultValue={layer.name ?? ''} placeholder={describeLayer(layer)} maxLength={80}
                    onClick={(e) => e.stopPropagation()}
                    onBlur={(e) => { const v = e.target.value.trim(); if (v !== (layer.name ?? '')) setHistory((h) => changeLayer(h, layer.id, { name: v || undefined })); setRenaming(null); }}
                    onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur(); else if (e.key === 'Escape') { e.preventDefault(); setRenaming(null); } }}
                    className="h-6 min-w-0 flex-1 rounded-sm border bg-background px-1.5 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring/50" />
                ) : (
                  <span title="Double-click to rename" onDoubleClick={(e) => { e.stopPropagation(); setRenaming(layer.id); }}
                    className={cn('min-w-0 flex-1 truncate text-sm', hidden && 'text-muted-foreground')}>{label}</span>
                )}
                <span className={cn('flex items-center opacity-0 group-hover/layer:opacity-100 group-focus-within/layer:opacity-100 pointer-coarse:opacity-100', isSelected && 'opacity-100')}>
                  <Button variant="ghost" size="icon-xs" aria-label={`Raise ${label}`} title="Raise" disabled={k === 0} onClick={(e) => { e.stopPropagation(); setHistory((h) => moveLayer(h, layer.id, 1)); }}><ArrowUp /></Button>
                  <Button variant="ghost" size="icon-xs" aria-label={`Lower ${label}`} title="Lower" disabled={k === history.present.length - 1} onClick={(e) => { e.stopPropagation(); setHistory((h) => moveLayer(h, layer.id, -1)); }}><ArrowDown /></Button>
                  <Button variant="ghost" size="icon-xs" aria-label={`Rename ${label}`} title="Rename" onClick={(e) => { e.stopPropagation(); setRenaming(layer.id); }}><Pencil /></Button>
                  <Button variant="ghost" size="icon-xs" aria-label={`Delete ${label}`} title="Delete" className="hover:text-destructive" onClick={(e) => { e.stopPropagation(); remove(layer.id); }}><Trash2 /></Button>
                </span>
              </li>
            );
          })}
        </ul>
      )}
    </aside>
  );

  const box = chosen && natural ? layerBox(chosen, natural) : null;

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <header className="flex min-h-13 shrink-0 items-center gap-x-2 border-b py-2 ps-4 pe-2 max-sm:gap-x-1 max-sm:ps-3">
        <div className="grid min-w-0 flex-1">
          <DialogTitle className="truncate text-sm font-medium">Mark up</DialogTitle>
          <DialogDescription className="truncate text-xs">{name}</DialogDescription>
        </div>
        {asking ? (
          <div role="alert" className="flex items-center gap-2">
            <span className="text-sm">Close and lose these marks?</span>
            <Button size="sm" variant="ghost" onClick={() => setAsking(false)}>Keep editing</Button>
            <Button size="sm" variant="destructive" onClick={onClose}>Discard</Button>
          </div>
        ) : (
          <>
            <div className="flex items-center rounded-md border">
              <Tooltip>
                <TooltipTrigger asChild>
                  <Button variant="ghost" size="sm" className="rounded-e-none" disabled={history.past.length === 0} onClick={() => setHistory(undoLayer)}><Undo2 /><span className="max-sm:sr-only">Undo</span><Keys combo="Mod+Z" className="max-md:hidden" /></Button>
                </TooltipTrigger>
                <TooltipContent>{history.past.length ? `Undo (${steps(history.past.length)})` : 'Nothing to undo'}<span className="ms-2 text-muted-foreground">{keyName('Mod+Z')}</span></TooltipContent>
              </Tooltip>
              <span aria-hidden className="h-5 w-px bg-border" />
              <Tooltip>
                <TooltipTrigger asChild>
                  <Button variant="ghost" size="sm" className="rounded-s-none" disabled={history.future.length === 0} onClick={() => setHistory(redoLayer)}><Redo2 /><span className="max-sm:sr-only">Redo</span><Keys combo="Mod+Shift+Z" className="max-md:hidden" /></Button>
                </TooltipTrigger>
                <TooltipContent>{history.future.length ? `Redo (${steps(history.future.length)})` : 'Nothing to redo'}<span className="ms-2 text-muted-foreground">{keyName('Mod+Shift+Z')} or {keyName('Mod+Y')}</span></TooltipContent>
              </Tooltip>
            </div>
            <Button variant={panel ? 'secondary' : 'ghost'} size="sm" aria-pressed={panel} onClick={() => setPanel(!panel)}>
              <Layers /><span className="max-sm:sr-only">Layers</span>{history.present.length > 0 && <span className="text-muted-foreground tabular-nums">{history.present.length}</span>}
            </Button>
            <span aria-hidden className="mx-1 h-5 w-px bg-border max-sm:hidden" />
            <Button size="sm" variant="ghost" onClick={requestClose}>Cancel</Button>
            <Button size="sm" disabled={!natural} onClick={save}>Done</Button>
          </>
        )}
      </header>
      <div className="flex min-h-0 flex-1 flex-col sm:flex-row">
        {rail}
        <div className="relative grid min-h-0 min-w-0 flex-1 place-items-center overflow-hidden bg-muted bg-[radial-gradient(var(--border)_1px,transparent_1px)] bg-size-[16px_16px] p-6">
          {failed && <p role="alert" className="text-sm text-destructive">This picture could not be loaded.</p>}
          <div className={cn('relative max-h-full max-w-full leading-none shadow-sm ring-1 ring-foreground/10', failed && 'hidden')}>
            <img src={src} alt={name} draggable={false} data-image-editor-picture=""
              className="block max-h-[calc(min(92dvh,60rem)-8rem)] max-w-full select-none phone:max-h-[45dvh]"
              onLoad={(e) => setNatural({ width: e.currentTarget.naturalWidth, height: e.currentTarget.naturalHeight })}
              onError={() => { setFailed(true); console.warn('[image-editor] the picture to draw on failed to load', { name }); }} />
            {natural && (
              <svg ref={svg} viewBox={`0 0 ${natural.width} ${natural.height}`} data-image-editor-stage="" aria-label={`Drawing on ${name}`} role="img"
                className={cn('absolute inset-0 size-full touch-none', tool === 'select' ? (pointed ? 'cursor-pointer' : 'cursor-default') : tool === 'text' || tool === 'note' ? 'cursor-text' : 'cursor-crosshair')}
                onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerLeave={() => { if (tool === 'select') setPointed(null); }} onPointerCancel={() => setDraft(null)}>
                {shown.map((layer) => (
                  <g key={layer.id} data-layer={layer.id} className={cn('transition-opacity', lit && lit !== layer.id && 'opacity-30')}>
                    <LayerShape layer={layerIsHidden(layer) ? { ...layer, opacity: HIDDEN_IN_EDITOR } : layer} width={natural.width} height={natural.height} />
                  </g>
                ))}
                {box && natural && (
                  <rect data-selection="" x={box[0] - natural.width / 160} y={box[1] - natural.width / 160} width={box[2] + natural.width / 80} height={box[3] + natural.width / 80}
                    rx={natural.width / 160} fill="none" stroke="var(--info)" strokeWidth={1.5} strokeDasharray="5 4" vectorEffect="non-scaling-stroke" pointerEvents="none" />
                )}
              </svg>
            )}
            {chosen && box && natural && (
              <div data-slot="image-editor-selection" className="absolute flex -translate-y-full items-center gap-0.5 rounded-md border bg-popover p-0.5 leading-normal shadow-sm"
                style={{ left: `${Math.max(0, (box[0] / natural.width) * 100)}%`, top: `calc(${Math.max(0, (box[1] / natural.height) * 100)}% - 8px)` }}>
                <span className="max-w-40 truncate px-1.5 text-xs">{nameOf(chosen)}</span>
                <Button variant="ghost" size="icon-xs" aria-label={`${layerIsHidden(chosen) ? 'Show' : 'Hide'} the selected mark`} onClick={() => setHistory((h) => setLayerHidden(h, chosen.id, !layerIsHidden(chosen)))}>{layerIsHidden(chosen) ? <EyeOff /> : <Eye />}</Button>
                <Button variant="ghost" size="icon-xs" aria-label="Delete the selected mark" title="Delete (Del)" className="hover:text-destructive" onClick={() => remove(chosen.id)}><Trash2 /></Button>
              </div>
            )}
            {typing && (
              <div className="absolute w-56 max-w-[60%] leading-normal" style={{ left: `${typing.at[0] * 100}%`, top: `${typing.at[1] * 100}%` }}>
                <input autoFocus aria-label={typing.note ? 'Annotation' : 'Text to add'} placeholder={typing.note ? 'A note, hidden on the picture' : 'Type, then Enter'}
                  value={typing.value} maxLength={MAX_LAYER_TEXT}
                  onChange={(e) => setTyping((t) => (t ? { ...t, value: e.target.value } : t))} onBlur={commitText}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') { e.preventDefault(); commitText(); }
                    else if (e.key === 'Escape') { e.preventDefault(); setTyping(null); }
                  }}
                  className="h-8 w-full rounded-md border bg-popover px-2 text-sm shadow-sm outline-none focus-visible:ring-2 focus-visible:ring-ring/50" />
              </div>
            )}
          </div>
        </div>
        {panel && layerList}
      </div>
    </div>
  );
}

export { ImageEditor };
