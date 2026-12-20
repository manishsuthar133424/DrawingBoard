/**
 * Canvas — the interactive drawing surface.
 *
 * Supports:
 *  - Freehand Pen & translucent Highlighter (smooth quadratic Bézier curves)
 *  - Geometric Shapes (Line, Rectangle, Circle/Ellipse) with live drag preview
 *  - Real-time Horizontal (2x) and Quad (4x) Symmetry / Mirror drawing
 *  - Toggleable Dot / Square studio guide grids (hidden during PNG export)
 *  - Stroke-aware Eraser with live disc cursor
 */
import React, { useCallback, useMemo, useRef, useState } from 'react';
import { LayoutChangeEvent, StyleSheet, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Svg, { Circle, Defs, Line, Path, Pattern, Rect } from 'react-native-svg';
import { colors, MIN_POINT_DISTANCE } from '../theme';
import { GridMode, Point, Stroke, SymmetryMode, ToolType } from '../types';
import { createId } from '../utils/id';
import {
  buildShapeGeometry,
  buildSmoothPath,
  distance,
  isStrokeTouchedByEraser,
  mirrorPointList,
  ShapeTool,
} from '../utils/paths';
import { CanvasArtwork } from './CanvasArtwork';

const GUIDE_CELL = 24;

function isShapeTool(tool: ToolType): tool is ShapeTool {
  return tool === 'line' || tool === 'rect' || tool === 'circle';
}

interface CanvasProps {
  /** Already-committed strokes from the useDrawing hook. */
  strokes: Stroke[];
  /** Active tool. */
  tool: ToolType;
  /** Pen / shape / highlighter colour (hex). */
  penColor: string;
  /** Stroke thickness in px. */
  penWidth: number;
  /** Effective opacity (0..1) for the active drawing tool. */
  strokeOpacity: number;
  /** Eraser diameter in px. */
  eraserWidth: number;
  /** Canvas background colour. */
  background: string;
  /** Whether the canvas background is dark (used to tint guide grids). */
  isDarkBackground: boolean;
  /** Mirror drawing mode. */
  symmetry: SymmetryMode;
  /** Background guide overlay mode. */
  gridMode: GridMode;
  /** Set to false briefly while capturing PNG exports so guides aren't baked in. */
  showGuides?: boolean;
  /** Called once a stroke (or mirrored group of strokes) is finished. */
  onStrokesComplete: (strokes: Stroke[]) => void;
  /** Called with the ids of the strokes the eraser just touched. */
  onErase: (ids: string[]) => void;
  /** The eraser drag started / finished (used to group it into one undo step). */
  onEraseStart: () => void;
  onEraseEnd: () => void;
  /** Reports the measured canvas size so the parent can capture / preview it. */
  onSizeChange: (size: { width: number; height: number }) => void;
}

/**
 * Turns a collected point list into path/point geometry for either freehand
 * curves or geometric shapes, including mirrored symmetry copies.
 */
function buildGeometries(
  tool: ToolType,
  rawPoints: Point[],
  canvasWidth: number,
  canvasHeight: number,
  symmetry: SymmetryMode,
): Array<{ path: string; points: Point[] }> {
  if (rawPoints.length === 0) {
    return [];
  }

  const allPointLists = [
    rawPoints,
    ...mirrorPointList(rawPoints, canvasWidth, canvasHeight, symmetry),
  ];

  if (isShapeTool(tool)) {
    return allPointLists.map((pts) => {
      const start = pts[0];
      const end = pts[pts.length - 1];
      return buildShapeGeometry(tool, start, end);
    });
  }

  return allPointLists.map((pts) => ({
    path: buildSmoothPath(pts),
    points: pts,
  }));
}

export function Canvas({
  strokes,
  tool,
  penColor,
  penWidth,
  strokeOpacity,
  eraserWidth,
  background,
  isDarkBackground,
  symmetry,
  gridMode,
  showGuides = true,
  onStrokesComplete,
  onErase,
  onEraseStart,
  onEraseEnd,
  onSizeChange,
}: CanvasProps) {
  const [size, setSize] = useState({ width: 0, height: 0 });
  const [livePoints, setLivePoints] = useState<Point[]>([]);
  const [eraserCursor, setEraserCursor] = useState<Point | null>(null);

  const pointsRef = useRef<Point[]>([]);
  const strokesRef = useRef<Stroke[]>(strokes);
  strokesRef.current = strokes;
  const sizeRef = useRef(size);
  sizeRef.current = size;
  const erasingRef = useRef(false);

  const eraserRadius = eraserWidth / 2;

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

  const commitActiveStroke = useCallback(() => {
    const points = pointsRef.current;
    if (points.length === 0 || tool === 'eraser') {
      return;
    }

    const { width, height } = sizeRef.current;
    const geometries = buildGeometries(tool, points, width, height, symmetry);
    const created: Stroke[] = geometries.map((geom) => ({
      id: createId(),
      path: geom.path,
      color: penColor,
      width: penWidth,
      opacity: strokeOpacity,
      tool,
      points: geom.points,
    }));

    pointsRef.current = [];
    setLivePoints([]);
    if (created.length > 0) {
      onStrokesComplete(created);
    }
  }, [onStrokesComplete, penColor, penWidth, strokeOpacity, symmetry, tool]);

  const panGesture = useMemo(
    () =>
      Gesture.Pan()
        .minDistance(0)
        .runOnJS(true)
        .onStart((event) => {
          const point: Point = { x: event.x, y: event.y };

          if (tool === 'eraser') {
            erasingRef.current = true;
            setEraserCursor(point);
            onEraseStart();
            return;
          }

          if (isShapeTool(tool)) {
            pointsRef.current = [point, point];
          } else {
            pointsRef.current = [point];
          }
          setLivePoints(pointsRef.current);
        })
        .onUpdate((event) => {
          const point: Point = { x: event.x, y: event.y };

          if (tool === 'eraser') {
            setEraserCursor(point);
            const touched = strokesRef.current
              .filter((stroke) => isStrokeTouchedByEraser(stroke, point, eraserRadius))
              .map((stroke) => stroke.id);
            if (touched.length > 0) {
              onErase(touched);
            }
            return;
          }

          if (isShapeTool(tool)) {
            const start = pointsRef.current[0] ?? point;
            pointsRef.current = [start, point];
            setLivePoints(pointsRef.current);
            return;
          }

          const points = pointsRef.current;
          const last = points[points.length - 1];
          if (!last || distance(last, point) >= MIN_POINT_DISTANCE) {
            pointsRef.current = [...points, point];
            setLivePoints(pointsRef.current);
          }
        })
        .onEnd(() => {
          if (tool === 'eraser') {
            erasingRef.current = false;
            setEraserCursor(null);
            onEraseEnd();
            return;
          }
          commitActiveStroke();
        })
        .onFinalize(() => {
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
    [tool, eraserRadius, commitActiveStroke, onErase, onEraseStart, onEraseEnd],
  );

  const livePaths = useMemo(
    () =>
      tool === 'eraser'
        ? []
        : buildGeometries(tool, livePoints, size.width, size.height, symmetry).map((g) => g.path),
    [tool, livePoints, size.width, size.height, symmetry],
  );

  const guideColor = isDarkBackground
    ? 'rgba(148, 163, 184, 0.22)'
    : 'rgba(100, 116, 139, 0.20)';

  const safeW = Math.max(1, size.width);
  const safeH = Math.max(1, size.height);

  return (
    <GestureDetector gesture={panGesture}>
      <View style={[styles.root, { backgroundColor: background }]} onLayout={handleLayout}>
        {/* Optional background dot/square grid + symmetry axis guides */}
        {showGuides && (gridMode !== 'none' || symmetry !== 'off') ? (
          <Svg
            style={StyleSheet.absoluteFill}
            width={size.width}
            height={size.height}
            viewBox={`0 0 ${safeW} ${safeH}`}
            pointerEvents="none"
          >
            {gridMode !== 'none' ? (
              <>
                <Defs>
                  <Pattern
                    id="canvas-guide-pattern"
                    width={GUIDE_CELL}
                    height={GUIDE_CELL}
                    patternUnits="userSpaceOnUse"
                  >
                    {gridMode === 'dots' ? (
                      <Circle cx={GUIDE_CELL / 2} cy={GUIDE_CELL / 2} r={1.25} fill={guideColor} />
                    ) : (
                      <Path
                        d={`M ${GUIDE_CELL} 0 L 0 0 0 ${GUIDE_CELL}`}
                        fill="none"
                        stroke={guideColor}
                        strokeWidth={0.8}
                      />
                    )}
                  </Pattern>
                </Defs>
                <Rect width={safeW} height={safeH} fill="url(#canvas-guide-pattern)" />
              </>
            ) : null}

            {symmetry !== 'off' && size.width > 0 ? (
              <Line
                x1={size.width / 2}
                y1={0}
                x2={size.width / 2}
                y2={size.height}
                stroke="rgba(99, 102, 241, 0.36)"
                strokeWidth={1.2}
                strokeDasharray="6 6"
              />
            ) : null}

            {symmetry === 'quad' && size.height > 0 ? (
              <Line
                x1={0}
                y1={size.height / 2}
                x2={size.width}
                y2={size.height / 2}
                stroke="rgba(99, 102, 241, 0.36)"
                strokeWidth={1.2}
                strokeDasharray="6 6"
              />
            ) : null}
          </Svg>
        ) : null}

        {/* Committed strokes (memoised). */}
        <CanvasArtwork
          strokes={strokes}
          width={size.width}
          height={size.height}
          designWidth={size.width}
          designHeight={size.height}
        />

        {/* Live stroke / shape + mirrored previews + eraser cursor */}
        <Svg
          style={StyleSheet.absoluteFill}
          width={size.width}
          height={size.height}
          viewBox={`0 0 ${safeW} ${safeH}`}
          pointerEvents="none"
        >
          {livePaths.map((d, index) => (
            <Path
              key={index}
              d={d}
              stroke={penColor}
              strokeWidth={penWidth}
              strokeOpacity={strokeOpacity}
              strokeLinecap="round"
              strokeLinejoin="round"
              fill="none"
            />
          ))}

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
