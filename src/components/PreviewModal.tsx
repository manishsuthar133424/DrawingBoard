/**
 * PreviewModal — full-screen preview with chronological Time-Lapse Video Replay.
 *
 * Users can view the finished artwork OR play/scrub a step-by-step animation
 * showing the exact order in which every stroke and shape was drawn.
 */
import { Feather } from '@expo/vector-icons';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  GestureResponderEvent,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import Svg, { Circle } from 'react-native-svg';
import { colors, fontSize, radius, spacing } from '../theme';
import type { Point, Stroke } from '../types';
import { selectionFeedback } from '../utils/haptics';
import { buildPartialStroke } from '../utils/paths';
import { CanvasArtwork } from './CanvasArtwork';

interface PreviewModalProps {
  visible: boolean;
  strokes: Stroke[];
  /** Size of the canvas the drawing was made on (keeps the aspect ratio). */
  canvasWidth: number;
  canvasHeight: number;
  /** Canvas background colour, so the preview looks exactly like the canvas. */
  background: string;
  /** Optional drawing name shown in the header. */
  title?: string;
  /** When true, automatically starts replaying from stroke 1 on open. */
  initialReplay?: boolean;
  onShare?: () => void;
  onClose: () => void;
}

const SPEED_CYCLE = [1, 2, 4] as const;

function strokeDurationMs(stroke: Stroke): number {
  return Math.max(220, Math.min(1250, 180 + stroke.points.length * 14));
}

export function PreviewModal({
  visible,
  strokes,
  canvasWidth,
  canvasHeight,
  background,
  title,
  initialReplay = false,
  onShare,
  onClose,
}: PreviewModalProps) {
  const { width: screenWidth, height: screenHeight } = useWindowDimensions();

  const [cursor, setCursor] = useState<number>(strokes.length);
  const [playing, setPlaying] = useState(false);
  const [speedIndex, setSpeedIndex] = useState(0);

  const cursorRef = useRef(cursor);
  cursorRef.current = cursor;
  const speed = SPEED_CYCLE[speedIndex];

  const trackRef = useRef<React.ComponentRef<typeof View> | null>(null);
  const trackMetricsRef = useRef({ left: 0, width: 1 });

  // Reset playback state whenever modal opens/closes.
  useEffect(() => {
    if (!visible) {
      setPlaying(false);
      return;
    }
    if (initialReplay && strokes.length > 0) {
      cursorRef.current = 0;
      setCursor(0);
      setPlaying(true);
    } else {
      cursorRef.current = strokes.length;
      setCursor(strokes.length);
      setPlaying(false);
    }
  }, [visible, initialReplay, strokes.length]);

  // Frame-by-frame requestAnimationFrame loop for smooth stroke playback.
  useEffect(() => {
    if (!visible || !playing || strokes.length === 0) {
      return;
    }
    let rafId = 0;
    let lastTime = Date.now();

    const tick = () => {
      const now = Date.now();
      const dt = Math.min(64, Math.max(0, now - lastTime));
      lastTime = now;

      const current = cursorRef.current;
      const idx = Math.min(strokes.length - 1, Math.floor(current));
      const duration = strokeDurationMs(strokes[idx]);
      const next = Math.min(strokes.length, current + (dt / duration) * speed);

      cursorRef.current = next;
      setCursor(next);

      if (next >= strokes.length) {
        setPlaying(false);
        return;
      }
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [visible, playing, speed, strokes]);

  const handleTogglePlay = useCallback(() => {
    if (strokes.length === 0) {
      return;
    }
    selectionFeedback();
    if (playing) {
      setPlaying(false);
      return;
    }
    if (cursorRef.current >= strokes.length) {
      cursorRef.current = 0;
      setCursor(0);
    }
    setPlaying(true);
  }, [playing, strokes.length]);

  const handleRestart = useCallback(() => {
    if (strokes.length === 0) {
      return;
    }
    selectionFeedback();
    cursorRef.current = 0;
    setCursor(0);
    setPlaying(true);
  }, [strokes.length]);

  const handleCycleSpeed = useCallback(() => {
    selectionFeedback();
    setSpeedIndex((prev) => (prev + 1) % SPEED_CYCLE.length);
  }, []);

  const seekFromPageX = useCallback(
    (pageX: number) => {
      const { left, width } = trackMetricsRef.current;
      const ratio = Math.max(0, Math.min(1, (pageX - left) / Math.max(1, width)));
      const next = ratio * strokes.length;
      cursorRef.current = next;
      setCursor(next);
    },
    [strokes.length],
  );

  const handleScrubGrant = useCallback(
    (e: GestureResponderEvent) => {
      setPlaying(false);
      const pageX = e.nativeEvent.pageX;
      trackRef.current?.measureInWindow((x: number, _y: number, w: number) => {
        trackMetricsRef.current = { left: x, width: w };
        seekFromPageX(pageX);
      });
    },
    [seekFromPageX],
  );

  const handleScrubMove = useCallback(
    (e: GestureResponderEvent) => {
      seekFromPageX(e.nativeEvent.pageX);
    },
    [seekFromPageX],
  );

  // Build visible strokes + active animated tip.
  const { visibleStrokes, activeTip, activeColor, stepDisplay } = useMemo(() => {
    if (strokes.length === 0 || cursor >= strokes.length) {
      return {
        visibleStrokes: strokes,
        activeTip: null as Point | null,
        activeColor: colors.accent,
        stepDisplay: `${strokes.length} ${strokes.length === 1 ? 'stroke' : 'strokes'}`,
      };
    }

    const completedCount = Math.floor(cursor);
    const partialProgress = cursor - completedCount;
    const base = strokes.slice(0, completedCount);

    let tip: Point | null = null;
    let tipColor: string = colors.accent;
    if (partialProgress > 0 && completedCount < strokes.length) {
      const currentStroke = strokes[completedCount];
      const partial = buildPartialStroke(currentStroke, partialProgress);
      base.push(partial.stroke);
      tip = partial.tip;
      tipColor = currentStroke.color;
    }

    const shownStep = Math.min(strokes.length, Math.max(0, Math.ceil(cursor)));
    return {
      visibleStrokes: base,
      activeTip: tip,
      activeColor: tipColor,
      stepDisplay: `Step ${shownStep} / ${strokes.length}`,
    };
  }, [strokes, cursor]);

  const sidePadding = spacing.xl * 2;
  const verticalPadding = 220;
  const maxWidth = Math.max(1, screenWidth - sidePadding);
  const maxHeight = Math.max(1, screenHeight - verticalPadding);
  const ratio = canvasWidth > 0 && canvasHeight > 0 ? canvasWidth / canvasHeight : 3 / 4;

  let boxWidth = maxWidth;
  let boxHeight = boxWidth / ratio;
  if (boxHeight > maxHeight) {
    boxHeight = maxHeight;
    boxWidth = boxHeight * ratio;
  }

  const progressPercent = strokes.length > 0 ? (cursor / strokes.length) * 100 : 100;
  const isReplayingView = playing || cursor < strokes.length;

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      statusBarTranslucent
      onRequestClose={onClose}
    >
      <View style={styles.backdrop}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessibilityLabel="Close preview" />

        <View style={styles.topMeta} pointerEvents="none">
          <Text style={styles.hint}>{title || (isReplayingView ? 'Video Replay' : 'Preview')}</Text>
          <Text style={styles.count}>{stepDisplay}</Text>
        </View>

        <Pressable style={styles.closeButton} onPress={onClose} hitSlop={10}>
          <Feather name="x" size={22} color={colors.textPrimary} />
        </Pressable>

        {/* Artwork canvas */}
        <View
          style={[
            styles.card,
            { width: boxWidth, height: boxHeight, backgroundColor: background },
          ]}
        >
          <CanvasArtwork
            strokes={visibleStrokes}
            width={boxWidth}
            height={boxHeight}
            designWidth={canvasWidth}
            designHeight={canvasHeight}
            preserveAspectRatio="xMidYMid meet"
          />

          {/* Animated pen-tip indicator during playback */}
          {playing && activeTip && canvasWidth > 0 && canvasHeight > 0 ? (
            <Svg
              style={StyleSheet.absoluteFill}
              width={boxWidth}
              height={boxHeight}
              viewBox={`0 0 ${Math.max(1, canvasWidth)} ${Math.max(1, canvasHeight)}`}
              preserveAspectRatio="xMidYMid meet"
              pointerEvents="none"
            >
              <Circle
                cx={activeTip.x}
                cy={activeTip.y}
                r={10}
                fill={colors.accentSoft}
                stroke={activeColor}
                strokeWidth={2.5}
              />
            </Svg>
          ) : null}
        </View>

        {/* Video Replay Controls */}
        {strokes.length > 0 ? (
          <View style={styles.playerDock}>
            {/* Scrubbable timeline track */}
            <View
              ref={trackRef}
              style={styles.timelineTouch}
              onStartShouldSetResponder={() => true}
              onMoveShouldSetResponder={() => true}
              onResponderGrant={handleScrubGrant}
              onResponderMove={handleScrubMove}
            >
              <View style={styles.timelineTrack}>
                <View style={[styles.timelineFill, { width: `${progressPercent}%` }]} />
              </View>
              <View style={[styles.timelineThumb, { left: `${progressPercent}%` }]} />
            </View>

            <View style={styles.controlsRow}>
              <Pressable
                onPress={handleRestart}
                style={({ pressed }) => [styles.controlBtn, pressed && styles.pressed]}
                accessibilityLabel="Restart replay"
              >
                <Feather name="rotate-ccw" size={18} color={colors.textSecondary} />
              </Pressable>

              <Pressable
                onPress={handleTogglePlay}
                style={({ pressed }) => [styles.playBtn, pressed && styles.pressed]}
                accessibilityLabel={playing ? 'Pause replay' : 'Play drawing replay'}
              >
                <Feather name={playing ? 'pause' : 'play'} size={18} color={colors.textPrimary} />
                <Text style={styles.playText}>
                  {playing ? 'Pause' : cursor < strokes.length ? 'Resume' : 'Replay'}
                </Text>
              </Pressable>

              <Pressable
                onPress={handleCycleSpeed}
                style={({ pressed }) => [styles.speedPill, pressed && styles.pressed]}
                accessibilityLabel={`Replay speed ${speed}x`}
              >
                <Text style={styles.speedText}>{speed}x</Text>
              </Pressable>

              {onShare ? (
                <Pressable
                  onPress={() => {
                    onClose();
                    onShare();
                  }}
                  style={({ pressed }) => [styles.controlBtn, pressed && styles.pressed]}
                  accessibilityLabel="Share PNG"
                >
                  <Feather name="share-2" size={18} color={colors.textPrimary} />
                </Pressable>
              ) : null}
            </View>
          </View>
        ) : null}
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: colors.overlay,
    alignItems: 'center',
    justifyContent: 'center',
  },
  topMeta: {
    position: 'absolute',
    top: 50,
    left: 72,
    right: 72,
    alignItems: 'center',
    gap: 2,
  },
  hint: {
    color: colors.textSecondary,
    fontSize: fontSize.md,
    fontWeight: '700',
    letterSpacing: 1.2,
    textTransform: 'uppercase',
  },
  count: {
    color: colors.accentLight,
    fontSize: fontSize.xs,
    fontWeight: '600',
  },
  closeButton: {
    position: 'absolute',
    top: 46,
    right: spacing.lg,
    width: 42,
    height: 42,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.iconBg,
  },
  card: {
    borderRadius: radius.lg,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: colors.canvasBorder,
  },
  playerDock: {
    position: 'absolute',
    bottom: 32,
    left: spacing.lg,
    right: spacing.lg,
    backgroundColor: colors.surface,
    borderRadius: radius.xl,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm + 2,
    gap: spacing.sm,
  },
  timelineTouch: {
    height: 22,
    justifyContent: 'center',
  },
  timelineTrack: {
    height: 5,
    borderRadius: radius.pill,
    backgroundColor: colors.iconBg,
    overflow: 'hidden',
  },
  timelineFill: {
    height: '100%',
    backgroundColor: colors.accent,
    borderRadius: radius.pill,
  },
  timelineThumb: {
    position: 'absolute',
    marginLeft: -7,
    width: 14,
    height: 14,
    borderRadius: radius.pill,
    backgroundColor: colors.accentLight,
    borderWidth: 2,
    borderColor: colors.textPrimary,
  },
  controlsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
  },
  controlBtn: {
    width: 38,
    height: 38,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.iconBg,
  },
  playBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs + 2,
    paddingHorizontal: spacing.lg,
    height: 38,
    borderRadius: radius.pill,
    backgroundColor: colors.accent,
  },
  playText: {
    color: colors.textPrimary,
    fontSize: fontSize.sm,
    fontWeight: '700',
  },
  speedPill: {
    minWidth: 42,
    height: 38,
    paddingHorizontal: spacing.sm,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
  },
  speedText: {
    color: colors.accentLight,
    fontSize: fontSize.xs,
    fontWeight: '700',
  },
  pressed: {
    opacity: 0.78,
  },
});
