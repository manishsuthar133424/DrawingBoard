/**
 * Global type definitions for the Drawing Board app.
 *
 * Keeping every shared type in one place makes the code easier to read,
 * to explain in a viva, and to refactor later.
 */

/** The drawing tools available in the studio toolbar. */
export type ToolType =
  | 'pen'
  | 'highlighter'
  | 'line'
  | 'arrow'
  | 'rect'
  | 'circle'
  | 'triangle'
  | 'eraser';

/** Symmetry modes for mirrored / mandala drawing. */
export type SymmetryMode = 'off' | 'horizontal' | 'quad';

/** Optional visual guide grid rendered behind strokes on the canvas. */
export type GridMode = 'none' | 'dots' | 'grid';

/** Sort order options on the Gallery screen. */
export type GallerySortOrder = 'newest' | 'oldest' | 'name';

/** A single 2D point on the canvas, in canvas-local coordinates. */
export interface Point {
  x: number;
  y: number;
}

/**
 * One continuous stroke drawn by the user (a pen or eraser drag).
 *
 * A stroke stores BOTH:
 *  - `points` : the raw finger positions, used for smoothing and for
 *               hit-testing when the eraser removes strokes.
 *  - `path`   : a pre-computed SVG path string ("d" attribute) so that the
 *               renderer does not have to rebuild the geometry every frame.
 */
export interface Stroke {
  /** Unique id (used as the React `key` and for eraser removal). */
  id: string;
  /** SVG path data, e.g. "M 10 10 Q 20 20 30 30". */
  path: string;
  /** Stroke colour as a hex string. */
  color: string;
  /** Stroke thickness in device-independent pixels. */
  width: number;
  /** Stroke opacity from 0..1 (defaults to 1 when omitted). */
  opacity?: number;
  /** Whether closed shapes (rect, circle, triangle) are filled with colour. */
  filled?: boolean;
  /** Whether the stroke path uses a dashed pattern. */
  dashed?: boolean;
  /** Which tool created this stroke. */
  tool: ToolType;
  /** Raw sampled points that make up the stroke (used for eraser hit-testing). */
  points: Point[];
}

/**
 * A drawing saved into the local "My Drawings" gallery.
 *
 * We persist the vector `strokes` (not just a bitmap) so a saved drawing can
 * be re-opened on the canvas and edited again, which is a nice feature to
 * highlight in the project report.
 */
export interface Drawing {
  id: string;
  name: string;
  /** Unix timestamp (ms) of creation. */
  createdAt: number;
  /** Unix timestamp (ms) of the last update. */
  updatedAt: number;
  strokes: Stroke[];
  /** PNG file URI used as the grid thumbnail; null until captured. */
  thumbnailUri: string | null;
  /** Whether the user tapped the heart icon. */
  favorite: boolean;
  /**
   * Canvas background colour the drawing was made on. Stored so a drawing made
   * on the dark canvas re-opens with exactly the same look.
   */
  background?: string;
  /**
   * Size (in px) of the canvas the drawing was made on.
   *
   * Strokes store raw pixel coordinates, so to show a saved drawing at any
   * other size (the gallery grid, a preview, …) we must know the coordinate
   * space it was recorded in — this is the SVG `viewBox`. Without it the
   * artwork would be cropped or shifted.
   */
  canvasWidth: number;
  canvasHeight: number;
}

/**
 * A team member / contributor entry shown on the About screen.
 */
export interface TeamMember {
  id: string;
  name: string;
  rollNumber: string;
  role?: string;
  email?: string;
  linkedinUrl?: string;
}

/**
 * Routes registered on the root native stack.
 *
 * `Drawing` accepts an optional `drawingId`; when it is present the screen
 * loads that drawing from storage and lets the user keep editing it.
 */
export type RootStackParamList = {
  Drawing: { drawingId?: string } | undefined;
  Gallery: undefined;
  About: undefined;
};
