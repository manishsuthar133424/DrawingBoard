/**
 * Geometry helpers used by the canvas.
 *
 * The most important function here is `buildSmoothPath`, which turns the raw
 * (and therefore slightly jagged) list of touch points into a smooth SVG path.
 * This is the "secret sauce" that makes freehand lines look natural instead of
 * pixelated — a great thing to explain during the viva.
 */
import { Point, Stroke } from '../types';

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
