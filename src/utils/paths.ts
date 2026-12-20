/**
 * Geometry helpers used by the canvas.
 *
 * The most important function here is `buildSmoothPath`, which turns the raw
 * (and therefore slightly jagged) list of touch points into a smooth SVG path.
 * This is the "secret sauce" that makes freehand lines look natural instead of
 * pixelated — a great thing to explain during the viva.
 */
import { Point, Stroke, SymmetryMode } from '../types';

export type ShapeTool = 'line' | 'arrow' | 'rect' | 'circle' | 'triangle';

const CIRCLE_SAMPLE_STEPS = 24;

/** Euclidean distance between two points. */
export function distance(a: Point, b: Point): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

/**
 * Build a smooth SVG path string from a list of raw points.
 *
 * Technique: for every three consecutive points we draw a **quadratic Bézier
 * curve** that uses the middle point as the control point and the *midpoint*
 * between the middle and next point as the end point.
 *
 *   for each i:  Q  points[i]  midpoint(points[i], points[i+1])
 *
 * Because consecutive curves always share their end point, the resulting line
 * is C1-continuous (has no sharp corners) and looks silky smooth.
 *
 * @param points Raw finger positions sampled while dragging.
 * @returns A valid SVG path "d" string.
 */
export function buildSmoothPath(points: Point[]): string {
  if (points.length === 0) {
    return '';
  }

  // A single tap: draw a tiny segment so a dot is rendered (with round caps).
  if (points.length === 1) {
    const p = points[0];
    return `M ${p.x} ${p.y} L ${p.x + 0.01} ${p.y}`;
  }

  let d = `M ${points[0].x} ${points[0].y}`;

  // Quadratic curve for every interior point.
  for (let i = 1; i < points.length - 1; i++) {
    const current = points[i];
    const next = points[i + 1];
    const midX = (current.x + next.x) / 2;
    const midY = (current.y + next.y) / 2;
    d += ` Q ${current.x} ${current.y} ${midX} ${midY}`;
  }

  // Finish exactly on the last sampled point.
  const last = points[points.length - 1];
  d += ` L ${last.x} ${last.y}`;

  return d;
}

/**
 * Shortest distance between a point `p` and the line segment `a → b`.
 * Used by the eraser to decide whether it is touching a stroke.
 */
export function distanceToSegment(p: Point, a: Point, b: Point): number {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const lengthSquared = dx * dx + dy * dy;

  // Degenerate segment (a === b): fall back to point distance.
  if (lengthSquared === 0) {
    return distance(p, a);
  }

  // Project p onto the infinite line, then clamp to the segment.
  let t = ((p.x - a.x) * dx + (p.y - a.y) * dy) / lengthSquared;
  t = Math.max(0, Math.min(1, t));

  const projX = a.x + t * dx;
  const projY = a.y + t * dy;
  return Math.hypot(p.x - projX, p.y - projY);
}

/**
 * Returns true when an eraser disc (centred at `point`, radius `radius`)
 * touches the given stroke. The stroke's own half-width is added to the radius
 * so thick lines are erased even when the finger is a little off-centre.
 */
export function isStrokeTouchedByEraser(stroke: Stroke, point: Point, radius: number): boolean {
  const pts = stroke.points;
  const tolerance = radius + stroke.width / 2;

  if (pts.length === 0) {
    return false;
  }
  // A dot stroke: simple point distance.
  if (pts.length === 1) {
    return distance(pts[0], point) <= tolerance;
  }
  // Check every segment of the stroke.
  for (let i = 0; i < pts.length - 1; i++) {
    if (distanceToSegment(point, pts[i], pts[i + 1]) <= tolerance) {
      return true;
    }
  }
  return false;
}

/**
 * Builds both the SVG path `d` string and perimeter hit-test points for
 * geometric shapes (`line`, `rect`, `circle`) defined by drag `start` and `end`.
 */
export function buildShapeGeometry(
  shape: ShapeTool,
  start: Point,
  end: Point,
): { path: string; points: Point[] } {
  if (shape === 'line') {
    return {
      path: `M ${start.x} ${start.y} L ${end.x} ${end.y}`,
      points: [start, end],
    };
  }

  if (shape === 'arrow') {
    const len = distance(start, end);
    if (len < 1) {
      return {
        path: `M ${start.x} ${start.y} L ${end.x} ${end.y}`,
        points: [start, end],
      };
    }
    const angle = Math.atan2(end.y - start.y, end.x - start.x);
    const headLen = Math.min(28, Math.max(10, len * 0.28));
    const spread = Math.PI / 6.2;
    const wing1: Point = {
      x: end.x - headLen * Math.cos(angle - spread),
      y: end.y - headLen * Math.sin(angle - spread),
    };
    const wing2: Point = {
      x: end.x - headLen * Math.cos(angle + spread),
      y: end.y - headLen * Math.sin(angle + spread),
    };
    return {
      path:
        `M ${start.x} ${start.y} L ${end.x} ${end.y} ` +
        `M ${wing1.x} ${wing1.y} L ${end.x} ${end.y} L ${wing2.x} ${wing2.y}`,
      points: [start, end, wing1, end, wing2],
    };
  }

  const minX = Math.min(start.x, end.x);
  const maxX = Math.max(start.x, end.x);
  const minY = Math.min(start.y, end.y);
  const maxY = Math.max(start.y, end.y);

  if (shape === 'rect') {
    const tl: Point = { x: minX, y: minY };
    const tr: Point = { x: maxX, y: minY };
    const br: Point = { x: maxX, y: maxY };
    const bl: Point = { x: minX, y: maxY };
    return {
      path: `M ${minX} ${minY} L ${maxX} ${minY} L ${maxX} ${maxY} L ${minX} ${maxY} Z`,
      points: [tl, tr, br, bl, tl],
    };
  }

  if (shape === 'triangle') {
    const top: Point = { x: (minX + maxX) / 2, y: minY };
    const br: Point = { x: maxX, y: maxY };
    const bl: Point = { x: minX, y: maxY };
    return {
      path: `M ${top.x} ${top.y} L ${br.x} ${br.y} L ${bl.x} ${bl.y} Z`,
      points: [top, br, bl, top],
    };
  }

  // Inscribed ellipse / circle
  const cx = (minX + maxX) / 2;
  const cy = (minY + maxY) / 2;
  const rx = (maxX - minX) / 2;
  const ry = (maxY - minY) / 2;

  if (rx < 0.5 && ry < 0.5) {
    return {
      path: `M ${cx} ${cy} L ${cx + 0.01} ${cy}`,
      points: [{ x: cx, y: cy }],
    };
  }

  const safeRx = Math.max(0.5, rx);
  const safeRy = Math.max(0.5, ry);
  const path =
    `M ${cx - safeRx} ${cy} ` +
    `A ${safeRx} ${safeRy} 0 1 0 ${cx + safeRx} ${cy} ` +
    `A ${safeRx} ${safeRy} 0 1 0 ${cx - safeRx} ${cy} Z`;

  const points: Point[] = [];
  for (let i = 0; i <= CIRCLE_SAMPLE_STEPS; i++) {
    const angle = (i / CIRCLE_SAMPLE_STEPS) * Math.PI * 2;
    points.push({
      x: cx + safeRx * Math.cos(angle),
      y: cy + safeRy * Math.sin(angle),
    });
  }

  return { path, points };
}

/**
 * Returns an SVG `strokeDasharray` string scaled proportionally to stroke width,
 * or `undefined` when the stroke is solid.
 */
export function getStrokeDashArray(width: number, dashed?: boolean): string | undefined {
  if (!dashed) {
    return undefined;
  }
  const dash = Math.max(4, Math.round(width * 1.5));
  const gap = Math.max(6, Math.round(width * 1.9));
  return `${dash} ${gap}`;
}

/**
 * Returns mirrored copies of a point list according to the active symmetry mode.
 * Does NOT include the original point list.
 */
export function mirrorPointList(
  points: Point[],
  canvasWidth: number,
  canvasHeight: number,
  symmetry: SymmetryMode,
): Point[][] {
  if (symmetry === 'off' || points.length === 0 || canvasWidth <= 0) {
    return [];
  }

  const flipX = points.map((p) => ({ x: canvasWidth - p.x, y: p.y }));
  if (symmetry === 'horizontal' || canvasHeight <= 0) {
    return [flipX];
  }

  const flipY = points.map((p) => ({ x: p.x, y: canvasHeight - p.y }));
  const flipBoth = points.map((p) => ({
    x: canvasWidth - p.x,
    y: canvasHeight - p.y,
  }));
  return [flipX, flipY, flipBoth];
}

/**
 * Produces a partially drawn version of `stroke` at `progress` (0..1) for
 * chronological video replay, along with the current animated pen-tip point.
 */
export function buildPartialStroke(
  stroke: Stroke,
  progress: number,
): { stroke: Stroke; tip: Point | null } {
  const clamped = Math.max(0, Math.min(1, progress));
  const pts = stroke.points;

  if (clamped >= 1 || pts.length === 0) {
    return { stroke, tip: pts[pts.length - 1] ?? null };
  }

  if (stroke.tool === 'pen' || stroke.tool === 'highlighter') {
    if (pts.length === 1) {
      return { stroke, tip: pts[0] };
    }
    const count = Math.max(2, Math.ceil(clamped * pts.length));
    const slice = pts.slice(0, count);
    return {
      stroke: {
        ...stroke,
        path: buildSmoothPath(slice),
        points: slice,
      },
      tip: slice[slice.length - 1],
    };
  }

  if (stroke.tool === 'line' || stroke.tool === 'arrow') {
    const start = pts[0];
    const end = pts[1] ?? pts[0];
    const currEnd: Point = {
      x: start.x + (end.x - start.x) * clamped,
      y: start.y + (end.y - start.y) * clamped,
    };
    const geom = buildShapeGeometry(stroke.tool, start, currEnd);
    return {
      stroke: { ...stroke, path: geom.path, points: geom.points },
      tip: currEnd,
    };
  }

  if (stroke.tool === 'rect' || stroke.tool === 'circle' || stroke.tool === 'triangle') {
    let minX = pts[0].x;
    let maxX = pts[0].x;
    let minY = pts[0].y;
    let maxY = pts[0].y;
    for (const p of pts) {
      if (p.x < minX) minX = p.x;
      if (p.x > maxX) maxX = p.x;
      if (p.y < minY) minY = p.y;
      if (p.y > maxY) maxY = p.y;
    }
    const start: Point = { x: minX, y: minY };
    const currEnd: Point = {
      x: minX + (maxX - minX) * clamped,
      y: minY + (maxY - minY) * clamped,
    };
    const geom = buildShapeGeometry(stroke.tool, start, currEnd);
    return {
      stroke: { ...stroke, path: geom.path, points: geom.points },
      tip: currEnd,
    };
  }

  return { stroke, tip: pts[pts.length - 1] ?? null };
}
