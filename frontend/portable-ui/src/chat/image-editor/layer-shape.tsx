// The marks over a picture, drawn as SVG in the picture's own pixels, as the app draws them (ImageLayers): they stay layers over the
// untouched picture, sharp at every size.
//
//   <div className="relative"><img src={url} /><ImageLayers layers={layers} width={w} height={h} /></div>
import type * as React from 'react';
import { DEFAULT_LAYER_TEXT_SIZE, DEFAULT_LAYER_WIDTH, arrowHead, type ImageLayer } from './image-layers';

const polyline = (points: readonly (readonly [number, number])[]) => points.map(([x, y]) => `${x},${y}`).join(' ');

/** One layer as SVG, in the picture's own pixels. The editor draws the stroke in progress with it. */
export function LayerShape({ layer, width, height }: { layer: ImageLayer; width: number; height: number }): React.ReactElement | null {
  if (layer.opacity === 0) return null;
  if (layer.opacity !== undefined && layer.opacity < 1) {
    return <g opacity={layer.opacity}><LayerShape layer={{ ...layer, opacity: undefined }} width={width} height={height} /></g>;
  }
  const px = layer.points.map(([x, y]) => [x * width, y * height] as const);
  const strokeWidth = (layer.width ?? DEFAULT_LAYER_WIDTH) * width;
  const stroke = { fill: 'none', stroke: layer.color, strokeWidth, strokeLinecap: 'round', strokeLinejoin: 'round' } as const;
  const [[x1, y1], [x2, y2] = px[0]] = px;
  switch (layer.type) {
    case 'pen':
      return px.length === 1 ? <circle cx={x1} cy={y1} r={strokeWidth / 2} fill={layer.color} /> : <polyline points={polyline(px)} {...stroke} />;
    case 'arrow': {
      const [a, b] = arrowHead(x1, y1, x2, y2, strokeWidth);
      return <g><line x1={x1} y1={y1} x2={x2} y2={y2} {...stroke} /><polyline points={polyline([a, [x2, y2], b])} {...stroke} /></g>;
    }
    case 'rect':
      return <rect x={Math.min(x1, x2)} y={Math.min(y1, y2)} width={Math.abs(x2 - x1)} height={Math.abs(y2 - y1)} {...stroke} strokeLinecap="butt" />;
    case 'ellipse':
      return <ellipse cx={(x1 + x2) / 2} cy={(y1 + y2) / 2} rx={Math.abs(x2 - x1) / 2} ry={Math.abs(y2 - y1) / 2} {...stroke} />;
    case 'text': {
      if (layer.raster) {
        const [x, y, w, h] = layer.raster.box;
        return <image href={`data:image/png;base64,${layer.raster.png}`} x={x * width} y={y * height} width={w * width} height={h * height} />;
      }
      const fontSize = (layer.size ?? DEFAULT_LAYER_TEXT_SIZE) * width;
      return (
        <text x={x1} y={y1} fontSize={fontSize} fontWeight={600} fontFamily="sans-serif" dominantBaseline="hanging" fill={layer.color}
          stroke="#000000" strokeWidth={fontSize / 6} strokeLinejoin="round" paintOrder="stroke">{layer.text}</text>
      );
    }
  }
}

export interface ImageLayersProps {
  layers: readonly ImageLayer[];
  /** The picture's natural size, which the layers are placed against. */
  width: number;
  height: number;
  /** As the picture is fitted: `cover` for a cropped thumbnail. */
  fit?: 'contain' | 'cover';
  className?: string;
}

/** Every layer over a picture, filling the box the picture fills. */
export function ImageLayers({ layers, width, height, fit = 'contain', className }: ImageLayersProps) {
  if (layers.length === 0 || !(width > 0) || !(height > 0)) return null;
  return (
    <svg viewBox={`0 0 ${width} ${height}`} preserveAspectRatio={`xMidYMid ${fit === 'cover' ? 'slice' : 'meet'}`} aria-hidden data-image-layers={layers.length}
      className={className} style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', pointerEvents: 'none' }}>
      {layers.map((layer) => <LayerShape key={layer.id} layer={layer} width={width} height={height} />)}
    </svg>
  );
}
