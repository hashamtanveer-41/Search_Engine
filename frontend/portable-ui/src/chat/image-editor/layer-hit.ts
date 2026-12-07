// Which mark is under the pointer, for the image editor's Select tool, and the box a mark takes up. Worked in
// the picture's pixels (a layer's points are fractions of its width and height), so a stroke is as easy to
// hit across a wide picture as down a tall one. A box or circle is hit on its line, not anywhere inside it,
// so one drawn round other marks does not hide them. Hidden layers are not hit. Pure: no DOM.
import { DEFAULT_LAYER_TEXT_SIZE, DEFAULT_LAYER_WIDTH, layerIsHidden, type ImageLayer, type LayerPoint } from './image-layers';

export interface Size { width: number; height: number }
/** x, y, width, height in the picture's pixels. */
export type Box = readonly [number, number, number, number];

/** How near a press must be to a line, in pixels at least this, or the stroke's own width when wider. */
const REACH = 8;

function segmentDistance(px: number, py: number, ax: number, ay: number, bx: number, by: number): number {
  const dx = bx - ax;
  const dy = by - ay;
  const len = dx * dx + dy * dy;
  const t = len === 0 ? 0 : Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / len));
  return Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
}

/** The box a mark takes up, in the picture's pixels, its stroke included. */
export function layerBox(layer: ImageLayer, size: Size): Box {
  if (layer.type === 'text') {
    if (layer.raster) {
      const [x, y, w, h] = layer.raster.box;
      return [x * size.width, y * size.height, w * size.width, h * size.height];
    }
    // Before it has its pixels: the width its letters would take at 0.6 em each.
    const font = (layer.size ?? DEFAULT_LAYER_TEXT_SIZE) * size.width;
    const [x, y] = layer.points[0];
    return [x * size.width, y * size.height, (layer.text ?? '').length * font * 0.6, font * 1.3];
  }
  const half = ((layer.width ?? DEFAULT_LAYER_WIDTH) * size.width) / 2;
  const xs = layer.points.map(([x]) => x * size.width);
  const ys = layer.points.map(([, y]) => y * size.height);
  const left = Math.min(...xs) - half;
  const top = Math.min(...ys) - half;
  return [left, top, Math.max(...xs) + half - left, Math.max(...ys) + half - top];
}

/** Whether a press at `p` (a point on the picture) lands on the mark. */
export function hitsLayer(layer: ImageLayer, p: LayerPoint, size: Size): boolean {
  if (layerIsHidden(layer)) return false;
  const x = p[0] * size.width;
  const y = p[1] * size.height;
  const reach = Math.max(REACH, ((layer.width ?? DEFAULT_LAYER_WIDTH) * size.width) / 2 + 3);
  const pts = layer.points.map(([a, b]) => [a * size.width, b * size.height] as const);
  switch (layer.type) {
    case 'text': {
      const [bx, by, bw, bh] = layerBox(layer, size);
      return x >= bx - REACH && x <= bx + bw + REACH && y >= by - REACH && y <= by + bh + REACH;
    }
    case 'pen':
      if (pts.length === 1) return Math.hypot(x - pts[0][0], y - pts[0][1]) <= reach;
      return pts.some((a, i) => i > 0 && segmentDistance(x, y, pts[i - 1][0], pts[i - 1][1], a[0], a[1]) <= reach);
    case 'arrow':
      return segmentDistance(x, y, pts[0][0], pts[0][1], pts[1][0], pts[1][1]) <= reach;
    case 'rect': {
      const [[x1, y1], [x2, y2]] = pts;
      const corners = [[x1, y1], [x2, y1], [x2, y2], [x1, y2]] as const;
      return corners.some((c, i) => { const n = corners[(i + 1) % 4]; return segmentDistance(x, y, c[0], c[1], n[0], n[1]) <= reach; });
    }
    case 'ellipse': {
      const [[x1, y1], [x2, y2]] = pts;
      const cx = (x1 + x2) / 2;
      const cy = (y1 + y2) / 2;
      const rx = Math.abs(x2 - x1) / 2;
      const ry = Math.abs(y2 - y1) / 2;
      if (rx < 1 || ry < 1) return Math.hypot(x - cx, y - cy) <= reach;
      // Distance to the line, near enough: how far off the unit circle the press is, scaled back by the radius in its direction.
      const angle = Math.atan2((y - cy) / ry, (x - cx) / rx);
      return Math.hypot(x - (cx + rx * Math.cos(angle)), y - (cy + ry * Math.sin(angle))) <= reach;
    }
  }
}

/** The topmost shown mark under a press, or null. */
export function layerAt(layers: readonly ImageLayer[], p: LayerPoint, size: Size): ImageLayer | null {
  for (let i = layers.length - 1; i >= 0; i--) if (hitsLayer(layers[i], p, size)) return layers[i];
  return null;
}
