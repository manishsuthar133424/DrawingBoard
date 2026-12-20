/**
 * CanvasArtwork — renders a list of strokes as an SVG picture.
 *
 * WHY A SEPARATE COMPONENT?
 * Three different places need to *show* a drawing but only one of them needs to
 * be able to *draw*:
 *   - the interactive canvas         (Canvas.tsx)
 *   - the full-screen preview modal  (PreviewModal.tsx)
 *   - anything that needs a still copy
 *
 * By pulling the pure "paint the strokes" part out we avoid duplicating the SVG
 * markup, and because the component is wrapped in `React.memo` it only
 * re-renders when the stroke list itself changes — the live stroke being drawn
 * under the finger does NOT force every old path to repaint. That is the key to
 * keeping the canvas at 60 fps.
 */
import React from 'react';
import Svg, { Path } from 'react-native-svg';
import { Stroke } from '../types';
import { getStrokeDashArray } from '../utils/paths';

interface CanvasArtworkProps {
  /** Strokes to paint, oldest first (later strokes are drawn on top). */
  strokes: Stroke[];
  /** Pixel width the SVG should occupy on screen. */
  width: number;
  /** Pixel height the SVG should occupy on screen. */
  height: number;
  /**
   * Coordinate space the strokes were recorded in. Strokes store raw pixel
   * coordinates, so the viewBox must match the canvas size they were drawn on
   * or the picture would be cropped / shifted when shown at another size.
   */
  designWidth: number;
  designHeight: number;
  /**
   * How the picture should be fitted inside the box.
   * Use "none" when the box is already exactly the design size (the canvas),
   * and "xMidYMid meet" when scaling down (the preview), so the aspect ratio
   * is preserved.
   */
  preserveAspectRatio?: 'none' | 'xMidYMid meet';
}

function CanvasArtworkComponent({
  strokes,
  width,
  height,
  designWidth,
  designHeight,
  preserveAspectRatio = 'none',
}: CanvasArtworkProps) {
  // A zero-sized viewBox would make react-native-svg throw, so guard it.
  const safeDesignWidth = Math.max(1, designWidth);
  const safeDesignHeight = Math.max(1, designHeight);

  return (
    <Svg
      width={width}
      height={height}
      viewBox={`0 0 ${safeDesignWidth} ${safeDesignHeight}`}
      preserveAspectRatio={preserveAspectRatio}
      // The SVG is purely decorative; it must never swallow the pan gesture.
      pointerEvents="none"
    >
      {strokes.map((stroke) => {
        const opacity = stroke.opacity ?? 1;
        return (
          <Path
            key={stroke.id}
            d={stroke.path}
            stroke={stroke.color}
            strokeWidth={stroke.width}
            strokeOpacity={opacity}
            strokeDasharray={getStrokeDashArray(stroke.width, stroke.dashed)}
            strokeLinecap="round"
            strokeLinejoin="round"
            fill={stroke.filled ? stroke.color : 'none'}
            fillOpacity={stroke.filled ? opacity : 0}
          />
        );
      })}
    </Svg>
  );
}

export const CanvasArtwork = React.memo(CanvasArtworkComponent);
