// Marks drawn over an attached picture, copied as they are from the app (packages/ui/src/logic/chat/imageLayers.ts): each one a layer of its own, stored on the attachment
// and never written into the file. Positions are fractions of the picture's width and height, and a stroke's width and a text's size are fractions of its width, so a
// layer means the same at every size. Pure: no DOM.

/** A mark drawn over a picture, kept apart from the file. */
export type ImageLayerType = 'pen' | 'arrow' | 'rect' | 'ellipse' | 'text';
export type LayerPoint = readonly [number, number];

export interface ImageLayer {
  id: string;
  type: ImageLayerType;
  color: string;
  /** pen: the stroke; arrow, rect, ellipse: two corners or ends; text: its top left. */
  points: readonly LayerPoint[];
  /** The stroke's width, as a fraction of the picture's width. Not on text. */
  width?: number;
  /** text only. */
  text?: string;
  /** text only: its size, as a fraction of the picture's width. */
  size?: number;
  /** text only: its pixels, made when it was drawn, so it looks the same whatever fonts are installed; `text` is the transcript beside them. */
  raster?: { png: string; box: readonly [number, number, number, number] };
  /** How solid it is drawn, 0 to 1. Absent is 1. 0 is hidden: an annotation starts there. */
  opacity?: number;
  /** text only: a note about the picture rather than a mark on it. */
  annotation?: boolean;
  /** portable-ui: the name given to it in the editor's layers list; absent, it is named by what it is (describeLayer). */
  name?: string;
}

export const LAYER_COLORS = [
  { hex: "#ef4444", name: "Red" },
  { hex: "#f59e0b", name: "Amber" },
  { hex: "#22c55e", name: "Green" },
  { hex: "#3b82f6", name: "Blue" },
  { hex: "#ffffff", name: "White" },
  { hex: "#000000", name: "Black" },
] as const;

export const DEFAULT_LAYER_WIDTH = 0.006;
export const DEFAULT_LAYER_TEXT_SIZE = 0.04;
/** The same limit as the server's, so what is typed is what is kept. */
export const MAX_LAYER_TEXT = 300;
const ARROW_HEAD_WIDTHS = 5;
const ARROW_HEAD_ANGLE = 0.5;
/** A pen point closer than this to the last one adds nothing but weight. */
const MIN_PEN_STEP = 0.002;
/** A shape dragged less than this was a slip. */
const MIN_SHAPE_SPAN = 0.005;

const round = (v: number) => Math.round(v * 10000) / 10000;
const clamp = (v: number) => Math.max(0, Math.min(1, v));

/** A pointer at (`x`, `y`) in a picture drawn in `box`, as a point on the picture. */
export function layerPointIn(x: number, y: number, box: { left: number; top: number; width: number; height: number }): LayerPoint {
  if (!(box.width > 0) || !(box.height > 0)) return [0, 0];
  return [round(clamp((x - box.left) / box.width)), round(clamp((y - box.top) / box.height))];
}

/** The stroke with `p` added, or the same array when `p` is too close to the last point to matter. */
export function addPenPoint(points: readonly LayerPoint[], p: LayerPoint): readonly LayerPoint[] {
  const last = points.at(-1);
  if (last && Math.hypot(p[0] - last[0], p[1] - last[1]) < MIN_PEN_STEP) return points;
  return [...points, p];
}

/** Whether a two-point shape was really dragged out. */
export function shapeIsDrawn(a: LayerPoint, b: LayerPoint): boolean {
  return Math.hypot(a[0] - b[0], a[1] - b[1]) >= MIN_SHAPE_SPAN;
}

/** The two ends of an arrowhead on the line from (x1, y1) to (x2, y2), in px, with a stroke `strokeWidth` px wide. */
export function arrowHead(x1: number, y1: number, x2: number, y2: number, strokeWidth: number): [LayerPoint, LayerPoint] {
  const angle = Math.atan2(y2 - y1, x2 - x1);
  const length = strokeWidth * ARROW_HEAD_WIDTHS;
  const end = (side: number): LayerPoint => {
    const edge = angle + Math.PI + side * ARROW_HEAD_ANGLE;
    return [x2 + Math.cos(edge) * length, y2 + Math.sin(edge) * length];
  };
  return [end(-1), end(1)];
}

/** Undo and redo over the list of layers: every change is one step, a whole layer at a time. */
export interface LayerHistory {
  past: readonly (readonly ImageLayer[])[];
  present: readonly ImageLayer[];
  future: readonly (readonly ImageLayer[])[];
}

export const layerHistory = (layers: readonly ImageLayer[] = []): LayerHistory => ({ past: [], present: layers, future: [] });

export function addLayer(h: LayerHistory, layer: ImageLayer): LayerHistory {
  return { past: [...h.past, h.present], present: [...h.present, layer], future: [] };
}

export function undoLayer(h: LayerHistory): LayerHistory {
  const before = h.past.at(-1);
  return before === undefined ? h : { past: h.past.slice(0, -1), present: before, future: [h.present, ...h.future] };
}

export function redoLayer(h: LayerHistory): LayerHistory {
  const next = h.future[0];
  return next === undefined ? h : { past: [...h.past, h.present], present: next, future: h.future.slice(1) };
}

/** The formats a picture can carry layers in (apps/backend/workspaces/layerfile.py), by file name: the pencil is offered only on these. */
export function canHoldLayers(name: string): boolean {
  return /\.(png|jpe?g|webp|gif|avif)$/i.test(name);
}

/** A layer as the Download dialog names it. */
export function describeLayer(layer: ImageLayer): string {
  if (layer.type === "text") return `${layer.annotation ? "Annotation" : "Text"}: ${layer.text ?? ""}`;
  return { pen: "Pen stroke", arrow: "Arrow", rect: "Box", ellipse: "Circle" }[layer.type];
}

/** Where a shared picture is flattened with the layers numbered in `only` (from 1), for the Download dialog. None ticked is the picture alone. */
export function flattenedUrl(url: string, only: readonly number[]): string {
  const base = url.replace(/\/?$/, "/");
  return `${base}rendered/?${only.length ? `only=${only.join(",")}` : "none=1"}`;
}

/** Whether a layer is drawn at all. */
export function layerIsHidden(layer: ImageLayer): boolean {
  return layer.opacity === 0;
}

/** A change to one layer is one undo step. */
function replaceLayers(h: LayerHistory, present: readonly ImageLayer[]): LayerHistory {
  return { past: [...h.past, h.present], present, future: [] };
}

export function removeLayer(h: LayerHistory, id: string): LayerHistory {
  return replaceLayers(h, h.present.filter((l) => l.id !== id));
}

export function setLayerHidden(h: LayerHistory, id: string, hidden: boolean): LayerHistory {
  return replaceLayers(h, h.present.map((l) => (l.id === id ? { ...l, opacity: hidden ? 0 : 1 } : l)));
}

/** The layers as a viewer has chosen to see them: those in `shown` at their own opacity, or solid if they start hidden, and the rest hidden. */
export function withShownLayers(layers: readonly ImageLayer[], shown: ReadonlySet<string>): ImageLayer[] {
  return layers.map((l) => (shown.has(l.id) ? (layerIsHidden(l) ? { ...l, opacity: 1 } : l) : { ...l, opacity: 0 }));
}
