/**
 * Canvas — the interactive drawing surface.
 *
 * RESPONSIBILITIES
 *  1. Turn finger drags into strokes (using react-native-gesture-handler).
 *  2. Show the finished strokes (delegated to <CanvasArtwork />) plus the
 *     stroke that is currently being drawn ("live" stroke).
 *  3. Switch between the pen and the eraser.
 *
 * PERFORMANCE NOTES (worth explaining in the viva)
 *  - Only *this* component re-renders while the finger moves; the parent screen
 *    (toolbars, colour picker, …) is untouched.
 *  - <CanvasArtwork /> is memoised, so the already-finished paths are not
 *    re-created 60 times per second. Only the single "live" path is rebuilt.
 *  - `minDistance(0)` makes the pan gesture activate on touch-down, so a stroke
 *    starts exactly where the finger lands (a plain tap still draws a dot).
 */
import React, { useCallback, useMemo, useRef, useState } from 'react';
import { LayoutChangeEvent, StyleSheet, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Svg, { Circle, Path } from 'react-native-svg';
import { colors, MIN_POINT_DISTANCE } from '../theme';
import { Point, Stroke, ToolType } from '../types';
import { createId } from '../utils/id';
import { buildSmoothPath, distance, isStrokeTouchedByEraser } from '../utils/paths';
import { CanvasArtwork } from './CanvasArtwork';

interface CanvasProps {
  /** Already-committed strokes from the useDrawing hook. */
  strokes: Stroke[];
  /** Active tool. */
  tool: ToolType;
  /** Pen colour (hex). */
  penColor: string;
  /** Pen thickness in px. */
  penWidth: number;
  /** Eraser diameter in px. */
  eraserWidth: number;
  /** Canvas background colour (white or dark). */
  background: string;
  /** Called once a pen stroke is finished. */
  onStrokeComplete: (stroke: Stroke) => void;
  /** Called with the ids of the strokes the eraser just touched. */
  onErase: (ids: string[]) => void;
  /** The eraser drag started / finished (used to group it into one undo step). */
  onEraseStart: () => void;
  onEraseEnd: () => void;
  /** Reports the measured canvas size so the parent can capture / preview it. */
  onSizeChange: (size: { width: number; height: number }) => void;
}

export function Canvas({
  strokes,
  tool,
  penColor,
  penWidth,
  eraserWidth,
  background,
  onStrokeComplete,
  onErase,
  onEraseStart,
  onEraseEnd,
  onSizeChange,
}: CanvasProps) {
  /** Measured size of the drawing area, in device pixels. */
  const [size, setSize] = useState({ width: 0, height: 0 });
  /** Points of the stroke currently under the finger. */
  const [livePoints, setLivePoints] = useState<Point[]>([]);
  /** Eraser cursor position (null when the eraser is not touching the canvas). */
  const [eraserCursor, setEraserCursor] = useState<Point | null>(null);

  /**
   * `pointsRef` mirrors `livePoints` but can be read synchronously inside the
   * gesture callbacks (state updates are asynchronous). Assigning a brand-new
   * array on every move keeps the finished stroke immutable — important, because
   * the same array is then stored in the undo history.
   */
  const pointsRef = useRef<Point[]>([]);
  /** id of the stroke being drawn (created on touch-down). */
  const strokeIdRef = useRef<string>('');
  /** `strokes` is read inside the gesture callback, so mirror it in a ref. */
  const strokesRef = useRef<Stroke[]>(strokes);
  strokesRef.current = strokes;
  /** True while an eraser drag is in progress (used for the finalize cleanup). */
  const erasingRef = useRef(false);

  const eraserRadius = eraserWidth / 2;

  /** Measured once the layout is known. */
  const handleLayout = useCallback(
    (event: LayoutChangeEvent) => {
      const { width, height } = event.nativeEvent.layout;
      setSize((previous) =>
        previous.width === width && previous.height === height ? previous : { width, height },
      );
      onSizeChange({ width, height });
    },
    [onSizeChange],
  );


  /** Turn the collected points into a Stroke and hand it to the parent. */
  const commitPenStroke = useCallback(() => {
    const points = pointsRef.current;
    if (points.length === 0) {
      return;
    }
    const stroke: Stroke = {
      id: strokeIdRef.current,
      // Pre-computing the SVG "d" string here means the renderer never has to
      // rebuild the geometry: it just prints the path.
      path: buildSmoothPath(points),
      color: penColor,
      width: penWidth,
      tool: 'pen',
      points,
    };
    pointsRef.current = [];
    setLivePoints([]);
    onStrokeComplete(stroke);
  }, [onStrokeComplete, penColor, penWidth]);

  /**
   * The gesture should be recreated whenever the tool/brush changes so the
   * callbacks always close over the current values.
   */
  const panGesture = useMemo(
    () =>
      Gesture.Pan()
        // Activate immediately on touch-down: a drawing gesture must not have a
        // "dead zone" at its beginning.
        .minDistance(0)
        // Run the callbacks on the JS thread. This avoids Reanimated worklet
        // complexity entirely and keeps the logic easy to explain.
        .runOnJS(true)
        .onStart((event) => {
          const point: Point = { x: event.x, y: event.y };

          if (tool === 'pen') {
            strokeIdRef.current = createId();
            pointsRef.current = [point];
            setLivePoints(pointsRef.current);
            return;
          }

          // ---- Eraser -------------------------------------------------
          erasingRef.current = true;
          setEraserCursor(point);
          onEraseStart();
        })
        .onUpdate((event) => {
          const point: Point = { x: event.x, y: event.y };

          if (tool === 'pen') {
            const points = pointsRef.current;
            const last = points[points.length - 1];
            // Sampling: ignore sub-pixel jitter, it only creates noise.
            if (!last || distance(last, point) >= MIN_POINT_DISTANCE) {
              pointsRef.current = [...points, point];
              setLivePoints(pointsRef.current);
            }
            return;
          }

          // ---- Eraser ---------------------------------------------------
          setEraserCursor(point);
          // Hit-test every stroke and remove the ones the eraser disc touches.
          const touched = strokesRef.current
            .filter((stroke) => isStrokeTouchedByEraser(stroke, point, eraserRadius))
            .map((stroke) => stroke.id);
          if (touched.length > 0) {
            onErase(touched);
          }
        })
        .onEnd(() => {
          if (tool === 'pen') {
            commitPenStroke();
            return;
          }
          erasingRef.current = false;
          setEraserCursor(null);
          onEraseEnd();
        })
        .onFinalize(() => {
          // Safety net: if the gesture is cancelled (e.g. the OS steals the
          // touch) `onEnd` never fires, so clean up any leftover state here.
          if (pointsRef.current.length > 0) {
            pointsRef.current = [];
            setLivePoints([]);
          }
          if (erasingRef.current) {
            erasingRef.current = false;
            setEraserCursor(null);
            onEraseEnd();
          }
        }),
    [tool, eraserRadius, commitPenStroke, onErase, onEraseStart, onEraseEnd],
  );

  // The live path is rebuilt on every frame — this is the only "expensive" work
  // left in the render pass, and it is O(number of points in this stroke).
  const livePath = useMemo(() => buildSmoothPath(livePoints), [livePoints]);

  return (
    <GestureDetector gesture={panGesture}>
      <View style={[styles.root, { backgroundColor: background }]} onLayout={handleLayout}>
        {/* Committed strokes (memoised). */}
        <CanvasArtwork
          strokes={strokes}
          width={size.width}
          height={size.height}
          designWidth={size.width}
          designHeight={size.height}
        />

        {/* Live stroke + eraser cursor, painted on a separate SVG layer so the
            memoised artwork above is never invalidated. */}
        <Svg
          style={StyleSheet.absoluteFill}
          width={size.width}
          height={size.height}
          viewBox={`0 0 ${Math.max(1, size.width)} ${Math.max(1, size.height)}`}
          pointerEvents="none"
        >
          {livePath ? (
            <Path
              d={livePath}
              stroke={penColor}
              strokeWidth={penWidth}
              strokeLinecap="round"
              strokeLinejoin="round"
              fill="none"
            />
          ) : null}

          {eraserCursor ? (
            <Circle
              cx={eraserCursor.x}
              cy={eraserCursor.y}
              r={eraserRadius}
              fill={colors.accentSoft}
              stroke={colors.accent}
              strokeWidth={1.5}
            />
          ) : null}
        </Svg>
      </View>
    </GestureDetector>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    overflow: 'hidden',
  },
});
