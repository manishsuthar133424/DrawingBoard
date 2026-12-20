/**
 * Canvas — the interactive drawing surface.
 *
 * Features:
 *  - Freehand Pen & translucent Highlighter (smooth quadratic Bézier curves)
 *  - Geometric Shapes (Line, Arrow, Rectangle, Circle/Ellipse, Triangle)
 *  - Filled closed shapes & Solid/Dashed stroke patterns
 *  - Real-time Horizontal (2x) and Quad (4x) Symmetry / Mirror drawing
 *  - Toggleable Dot / Square studio guide grids (hidden during PNG export)
 *  - Two-finger Pinch-to-Zoom & Pan (1x–4x) with floating Zoom HUD
 *  - Stroke-aware Eraser with live disc cursor
 */
import { Feather } from '@expo/vector-icons';
import React, { useCallback, useMemo, useRef, useState } from 'react';
import { LayoutChangeEvent, Pressable, StyleSheet, Text, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Svg, { Circle, Defs, Line, Path, Pattern, Rect } from 'react-native-svg';
import { colors, fontSize, MIN_POINT_DISTANCE, radius, spacing } from '../theme';
import { GridMode, Point, Stroke, SymmetryMode, ToolType } from '../types';
import { createId } from '../utils/id';
import {
  buildShapeGeometry,
  buildSmoothPath,
  distance,
  getStrokeDashArray,
  isStrokeTouchedByEraser,
  mirrorPointList,
  ShapeTool,
} from '../utils/paths';
import { CanvasArtwork } from './CanvasArtwork';

const GUIDE_CELL = 24;
const MIN_ZOOM = 1;
const MAX_ZOOM = 4;

function isShapeTool(tool: ToolType): tool is ShapeTool {
  return (
    tool === 'line' ||
    tool === 'arrow' ||
    tool === 'rect' ||
    tool === 'circle' ||
    tool === 'triangle'
  );
}

export function isFillableTool(tool: ToolType): boolean {
  return tool === 'rect' || tool === 'circle' || tool === 'triangle';
}

interface CanvasProps {
  strokes: Stroke[];
  tool: ToolType;
  penColor: string;
  penWidth: number;
  strokeOpacity: number;
  fillShape: boolean;
  dashed: boolean;
  eraserWidth: number;
  background: string;
  isDarkBackground: boolean;
  symmetry: SymmetryMode;
  gridMode: GridMode;
  /** Set to false briefly while capturing PNG exports so guides & zoom aren't baked in. */
  showGuides?: boolean;
  onStrokesComplete: (strokes: Stroke[]) => void;
  onErase: (ids: string[]) => void;
  onEraseStart: () => void;
  onEraseEnd: () => void;
  onSizeChange: (size: { width: number; height: number }) => void;
}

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

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

export function Canvas({
  strokes,
  tool,
  penColor,
  penWidth,
  strokeOpacity,
  fillShape,
  dashed,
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
  const [viewport, setViewport] = useState({ scale: 1, panX: 0, panY: 0 });

  const pointsRef = useRef<Point[]>([]);
  const strokesRef = useRef<Stroke[]>(strokes);
  strokesRef.current = strokes;
  const sizeRef = useRef(size);
  sizeRef.current = size;
  const viewportRef = useRef(viewport);
  viewportRef.current = viewport;
  const pinchBaseRef = useRef({ scale: 1, panX: 0, panY: 0 });
  const panBaseRef = useRef({ panX: 0, panY: 0 });
  const erasingRef = useRef(false);

  const eraserRadius = eraserWidth / 2;
  const effectiveFill = isFillableTool(tool) && fillShape;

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

  /** Converts a screen touch coordinate in the viewport into unzoomed canvas coordinates. */
  const toCanvasPoint = useCallback((screenX: number, screenY: number): Point => {
    const { width, height } = sizeRef.current;
    const { scale, panX, panY } = viewportRef.current;
    if (scale === 1 && panX === 0 && panY === 0) {
      return { x: screenX, y: screenY };
    }
    const cx = width / 2;
    const cy = height / 2;
    return {
      x: (screenX - panX - cx) / scale + cx,
      y: (screenY - panY - cy) / scale + cy,
    };
  }, []);

  const clearInProgressGesture = useCallback(() => {
    if (pointsRef.current.length > 0) {
      pointsRef.current = [];
      setLivePoints([]);
    }
    if (erasingRef.current) {
      erasingRef.current = false;
      setEraserCursor(null);
      onEraseEnd();
    }
  }, [onEraseEnd]);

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
      filled: effectiveFill || undefined,
      dashed: dashed || undefined,
      tool,
      points: geom.points,
    }));

    pointsRef.current = [];
    setLivePoints([]);
    if (created.length > 0) {
      onStrokesComplete(created);
    }
  }, [onStrokesComplete, penColor, penWidth, strokeOpacity, effectiveFill, dashed, symmetry, tool]);

  const drawGesture = useMemo(
    () =>
      Gesture.Pan()
        .maxPointers(1)
        .minDistance(0)
        .runOnJS(true)
        .onStart((event) => {
          if (event.numberOfPointers > 1) {
            return;
          }
          const point = toCanvasPoint(event.x, event.y);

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
          if (event.numberOfPointers > 1) {
            clearInProgressGesture();
            return;
          }
          const point = toCanvasPoint(event.x, event.y);

          if (tool === 'eraser') {
            setEraserCursor(point);
            const scaledRadius = eraserRadius / viewportRef.current.scale;
            const touched = strokesRef.current
              .filter((stroke) => isStrokeTouchedByEraser(stroke, point, scaledRadius))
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
          const minDist = MIN_POINT_DISTANCE / viewportRef.current.scale;
          if (!last || distance(last, point) >= minDist) {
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
          clearInProgressGesture();
        }),
    [
      tool,
      eraserRadius,
      toCanvasPoint,
      clearInProgressGesture,
      commitActiveStroke,
      onErase,
      onEraseStart,
      onEraseEnd,
    ],
  );

  const pinchGesture = useMemo(
    () =>
      Gesture.Pinch()
        .runOnJS(true)
        .onStart(() => {
          clearInProgressGesture();
          pinchBaseRef.current = { ...viewportRef.current };
        })
        .onUpdate((event) => {
          const nextScale = clamp(pinchBaseRef.current.scale * event.scale, MIN_ZOOM, MAX_ZOOM);
          setViewport((prev) => ({
            ...prev,
            scale: nextScale,
            panX: nextScale === 1 ? 0 : prev.panX,
            panY: nextScale === 1 ? 0 : prev.panY,
          }));
        }),
    [clearInProgressGesture],
  );

  const twoFingerPanGesture = useMemo(
    () =>
      Gesture.Pan()
        .minPointers(2)
        .maxPointers(2)
        .runOnJS(true)
        .onStart(() => {
          clearInProgressGesture();
          panBaseRef.current = {
            panX: viewportRef.current.panX,
            panY: viewportRef.current.panY,
          };
        })
        .onUpdate((event) => {
          const { width, height } = sizeRef.current;
          const currentScale = viewportRef.current.scale;
          if (currentScale <= 1) {
            return;
          }
          const maxPanX = (width * (currentScale - 1)) / 2;
          const maxPanY = (height * (currentScale - 1)) / 2;
          setViewport((prev) => ({
            ...prev,
            panX: clamp(panBaseRef.current.panX + event.translationX, -maxPanX, maxPanX),
            panY: clamp(panBaseRef.current.panY + event.translationY, -maxPanY, maxPanY),
          }));
        }),
    [clearInProgressGesture],
  );

  const composedGesture = useMemo(
    () => Gesture.Simultaneous(drawGesture, pinchGesture, twoFingerPanGesture),
    [drawGesture, pinchGesture, twoFingerPanGesture],
  );

  const handleResetZoom = useCallback(() => {
    setViewport({ scale: 1, panX: 0, panY: 0 });
  }, []);

  const handleStepZoom = useCallback((delta: number) => {
    setViewport((prev) => {
      const nextScale = clamp(Number((prev.scale + delta).toFixed(2)), MIN_ZOOM, MAX_ZOOM);
      return {
        scale: nextScale,
        panX: nextScale === 1 ? 0 : prev.panX,
        panY: nextScale === 1 ? 0 : prev.panY,
      };
    });
  }, []);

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
  const dashArray = getStrokeDashArray(penWidth, dashed);
  const isZoomed = viewport.scale > 1.01 || viewport.panX !== 0 || viewport.panY !== 0;

  return (
    <View style={[styles.root, { backgroundColor: background }]} onLayout={handleLayout}>
      <GestureDetector gesture={composedGesture}>
        <View style={styles.gestureLayer}>
          <View
            style={[
              styles.canvasContent,
              showGuides && isZoomed
                ? {
                    transform: [
                      { translateX: viewport.panX },
                      { translateY: viewport.panY },
                      { scale: viewport.scale },
                    ],
                  }
                : undefined,
            ]}
          >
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
                          <Circle
                            cx={GUIDE_CELL / 2}
                            cy={GUIDE_CELL / 2}
                            r={1.25}
                            fill={guideColor}
                          />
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
                  strokeDasharray={dashArray}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  fill={effectiveFill ? penColor : 'none'}
                  fillOpacity={effectiveFill ? strokeOpacity : 0}
                />
              ))}

              {eraserCursor ? (
                <Circle
                  cx={eraserCursor.x}
                  cy={eraserCursor.y}
                  r={eraserRadius / viewport.scale}
                  fill={colors.accentSoft}
                  stroke={colors.accent}
                  strokeWidth={1.5 / viewport.scale}
                />
              ) : null}
            </Svg>
          </View>
        </View>
      </GestureDetector>

      {/* Inviting empty canvas hint (never exported in PNGs) */}
      {showGuides && strokes.length === 0 && livePoints.length === 0 ? (
        <View style={styles.emptyHint} pointerEvents="none">
          <Feather
            name="edit-2"
            size={20}
            color={isDarkBackground ? 'rgba(248,250,252,0.22)' : 'rgba(15,23,42,0.20)'}
          />
          <Text
            style={[
              styles.emptyHintText,
              {
                color: isDarkBackground ? 'rgba(248,250,252,0.28)' : 'rgba(15,23,42,0.26)',
              },
            ]}
          >
            Touch &amp; drag to sketch • Pinch with 2 fingers to zoom
          </Text>
        </View>
      ) : null}

      {/* Floating zoom HUD */}
      {showGuides ? (
        <View style={styles.zoomHud}>
          <Pressable
            onPress={() => handleStepZoom(-0.5)}
            disabled={viewport.scale <= MIN_ZOOM}
            style={[styles.zoomBtn, viewport.scale <= MIN_ZOOM && styles.zoomBtnDisabled]}
            hitSlop={6}
            accessibilityLabel="Zoom out"
          >
            <Feather name="minus" size={13} color={colors.textPrimary} />
          </Pressable>

          <Pressable
            onPress={handleResetZoom}
            disabled={!isZoomed}
            style={styles.zoomLabelBtn}
            hitSlop={6}
            accessibilityLabel="Reset zoom"
          >
            <Text style={styles.zoomLabelText}>{Math.round(viewport.scale * 100)}%</Text>
          </Pressable>

          <Pressable
            onPress={() => handleStepZoom(0.5)}
            disabled={viewport.scale >= MAX_ZOOM}
            style={[styles.zoomBtn, viewport.scale >= MAX_ZOOM && styles.zoomBtnDisabled]}
            hitSlop={6}
            accessibilityLabel="Zoom in"
          >
            <Feather name="plus" size={13} color={colors.textPrimary} />
          </Pressable>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    overflow: 'hidden',
  },
  gestureLayer: {
    flex: 1,
  },
  canvasContent: {
    flex: 1,
  },
  emptyHint: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs,
    paddingHorizontal: spacing.xl,
  },
  emptyHintText: {
    fontSize: fontSize.xs,
    fontWeight: '600',
    textAlign: 'center',
  },
  zoomHud: {
    position: 'absolute',
    top: spacing.sm,
    right: spacing.sm,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(11, 16, 32, 0.72)',
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: 'rgba(148, 163, 184, 0.24)',
    paddingHorizontal: 4,
    paddingVertical: 3,
    gap: 2,
  },
  zoomBtn: {
    width: 24,
    height: 24,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  zoomBtnDisabled: {
    opacity: 0.35,
  },
  zoomLabelBtn: {
    paddingHorizontal: 6,
    height: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  zoomLabelText: {
    color: colors.textPrimary,
    fontSize: 10,
    fontWeight: '700',
  },
});
