/**
 * DrawingScreen — the main studio canvas screen.
 *
 * Features:
 *  - Tools: Pen, Marker (Highlighter), Line, Rectangle, Circle, Eraser
 *  - Brush thickness + opacity controls with live preview
 *  - Horizontal (2x) and Quad (4x) Symmetry / Mirror drawing
 *  - Dot & Square studio guide grids (hidden automatically on PNG export)
 *  - Curated Canvas Paper backgrounds
 *  - Rename, Save locally, Favourite, Preview, Share PNG, and Export to Photos
 */
import { usePreventRemove } from '@react-navigation/native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import * as MediaLibrary from 'expo-media-library';
import * as Sharing from 'expo-sharing';
import { StatusBar } from 'expo-status-bar';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import ViewShot from 'react-native-view-shot';
import type { ViewShotRef } from 'react-native-view-shot';
import { BackgroundPickerModal } from '../components/BackgroundPickerModal';
import { Canvas, isFillableTool } from '../components/Canvas';
import { ColorPicker } from '../components/ColorPicker';
import { ColorPickerModal } from '../components/ColorPickerModal';
import { IconButton } from '../components/IconButton';
import { PreviewModal } from '../components/PreviewModal';
import { RenameModal } from '../components/RenameModal';
import { SizePicker } from '../components/SizePicker';
import { Toolbar } from '../components/Toolbar';
import { ToolRail } from '../components/ToolRail';
import { useDrawing } from '../hooks/useDrawing';
import {
  colors,
  ERASER_SIZES,
  fontSize,
  HIGHLIGHTER_DEFAULT_OPACITY,
  PEN_SIZES,
  radius,
  spacing,
} from '../theme';
import type { Drawing, GridMode, RootStackParamList, Stroke, SymmetryMode, ToolType } from '../types';
import { createDrawingName } from '../utils/format';
import { selectionFeedback, successFeedback, warningFeedback } from '../utils/haptics';
import { createId } from '../utils/id';
import { loadDrawings, upsertDrawing } from '../utils/storage';

type Props = NativeStackScreenProps<RootStackParamList, 'Drawing'>;

const DEFAULT_PEN_SIZE_INDEX = 2;
const DEFAULT_ERASER_SIZE_INDEX = 2;

const SYMMETRY_CYCLE: SymmetryMode[] = ['off', 'horizontal', 'quad'];
const GRID_CYCLE: GridMode[] = ['none', 'dots', 'grid'];

function toFileUri(path: string): string {
  return path.startsWith('file://') || path.startsWith('content://') ? path : `file://${path}`;
}

function nextInCycle<T>(items: readonly T[], current: T): T {
  const index = items.indexOf(current);
  return items[(index + 1) % items.length];
}

function isDarkHex(hex: string): boolean {
  const preset = colors.canvasPresets.find(
    (p) => p.color.toLowerCase() === hex.toLowerCase(),
  );
  if (preset) {
    return preset.dark;
  }
  return hex.toLowerCase() === colors.canvasDark.toLowerCase();
}

function waitNextFrames(): Promise<void> {
  return new Promise((resolve) => {
    requestAnimationFrame(() => requestAnimationFrame(() => resolve()));
  });
}

export function DrawingScreen({ navigation, route }: Props) {
  const insets = useSafeAreaInsets();

  // ---- Drawing state (strokes + history) --------------------------------
  const {
    strokes,
    canUndo,
    canRedo,
    addStrokes,
    removeStrokes,
    beginErase,
    endErase,
    undo,
    redo,
    clear,
    reset,
  } = useDrawing();

  // ---- Tool + studio settings -------------------------------------------
  const [tool, setTool] = useState<ToolType>('pen');
  const [penColor, setPenColor] = useState<string>(colors.palette[0]);
  const [recentColors, setRecentColors] = useState<string[]>([]);
  const [penSizeIndex, setPenSizeIndex] = useState(DEFAULT_PEN_SIZE_INDEX);
  const [eraserSizeIndex, setEraserSizeIndex] = useState(DEFAULT_ERASER_SIZE_INDEX);
  const [penOpacity, setPenOpacity] = useState<number>(1);
  const [fillShape, setFillShape] = useState(false);
  const [dashed, setDashed] = useState(false);
  const [canvasBackground, setCanvasBackground] = useState<string>(colors.canvasLight);
  const [symmetry, setSymmetry] = useState<SymmetryMode>('off');
  const [gridMode, setGridMode] = useState<GridMode>('none');

  // ---- Screen & persistence state ---------------------------------------
  const [canvasSize, setCanvasSize] = useState({ width: 0, height: 0 });
  const [previewVisible, setPreviewVisible] = useState(false);
  const [previewReplay, setPreviewReplay] = useState(false);
  const [paperModalVisible, setPaperModalVisible] = useState(false);
  const [colorModalVisible, setColorModalVisible] = useState(false);
  const [renameModalVisible, setRenameModalVisible] = useState(false);
  const [drawingName, setDrawingName] = useState<string>('Untitled Sketch');
  const [favorite, setFavorite] = useState(false);
  const [currentDrawingId, setCurrentDrawingId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [savedStrokes, setSavedStrokes] = useState<Stroke[] | null>(null);

  const canvasRef = useRef<ViewShotRef | null>(null);

  // ---- Derived values ---------------------------------------------------
  const isDarkCanvas = isDarkHex(canvasBackground);
  const penWidth = PEN_SIZES[penSizeIndex];
  const eraserWidth = ERASER_SIZES[eraserSizeIndex];
  const sizes = tool === 'eraser' ? ERASER_SIZES : PEN_SIZES;
  const selectedSizeIndex = tool === 'eraser' ? eraserSizeIndex : penSizeIndex;
  const strokeOpacity = tool === 'highlighter' ? HIGHLIGHTER_DEFAULT_OPACITY : penOpacity;
  const hasContent = strokes.length > 0;
  const hasUnsavedChanges = hasContent && strokes !== savedStrokes;

  // ---- Ask before discarding unsaved work -------------------------------
  usePreventRemove(hasUnsavedChanges, ({ data }) => {
    Alert.alert('Discard drawing?', 'You have unsaved changes on the canvas.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Discard',
        style: 'destructive',
        onPress: () => navigation.dispatch(data.action),
      },
    ]);
  });

  // ---- Load existing drawing when opened from Gallery -------------------
  const drawingIdToOpen = route.params?.drawingId;
  useEffect(() => {
    if (!drawingIdToOpen) {
      return;
    }
    let cancelled = false;

    (async () => {
      const all = await loadDrawings();
      const found = all.find((item) => item.id === drawingIdToOpen);
      if (!found || cancelled) {
        return;
      }
      reset(found.strokes);
      setSavedStrokes(found.strokes);
      setFavorite(found.favorite);
      setCurrentDrawingId(found.id);
      setDrawingName(found.name);
      setCanvasBackground(found.background ?? colors.canvasLight);
    })();

    return () => {
      cancelled = true;
    };
  }, [drawingIdToOpen, reset]);

  // ---- Canvas & brush callbacks -----------------------------------------
  const handleCanvasSize = useCallback((size: { width: number; height: number }) => {
    setCanvasSize(size);
  }, []);

  const handleChangeTool = useCallback((next: ToolType) => {
    setTool(next);
    selectionFeedback();
  }, []);

  const handleSelectSize = useCallback(
    (index: number) => {
      if (tool === 'eraser') {
        setEraserSizeIndex(index);
      } else {
        setPenSizeIndex(index);
      }
      selectionFeedback();
    },
    [tool],
  );

  const handleSelectColor = useCallback((color: string) => {
    setPenColor(color);
    const inDefaultPalette = colors.palette.some(
      (c) => c.toLowerCase() === color.toLowerCase(),
    );
    if (!inDefaultPalette) {
      setRecentColors((prev) => [
        color,
        ...prev.filter((c) => c.toLowerCase() !== color.toLowerCase()),
      ].slice(0, 6));
    }
    selectionFeedback();
  }, []);

  const handleSelectOpacity = useCallback((opacity: number) => {
    setPenOpacity(opacity);
    selectionFeedback();
  }, []);

  const handleToggleFill = useCallback(() => {
    setFillShape((prev) => !prev);
    selectionFeedback();
  }, []);

  const handleToggleDashed = useCallback(() => {
    setDashed((prev) => !prev);
    selectionFeedback();
  }, []);

  const handleCycleSymmetry = useCallback(() => {
    setSymmetry((prev) => nextInCycle(SYMMETRY_CYCLE, prev));
    selectionFeedback();
  }, []);

  const handleCycleGrid = useCallback(() => {
    setGridMode((prev) => nextInCycle(GRID_CYCLE, prev));
    selectionFeedback();
  }, []);

  const handleSelectBackground = useCallback((color: string) => {
    setCanvasBackground(color);
    selectionFeedback();
  }, []);

  // ---- History ----------------------------------------------------------
  const handleUndo = useCallback(() => {
    undo();
    selectionFeedback();
  }, [undo]);

  const handleRedo = useCallback(() => {
    redo();
    selectionFeedback();
  }, [redo]);

  const handleClear = useCallback(() => {
    Alert.alert('Clear canvas', 'This will remove every stroke. Are you sure?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Clear',
        style: 'destructive',
        onPress: () => {
          clear();
          warningFeedback();
        },
      },
    ]);
  }, [clear]);

  // ---- Capturing the canvas cleanly (hiding guides & zoom for export) ---
  const captureCanvas = useCallback(async (): Promise<string | null> => {
    try {
      if (!canvasRef.current) {
        return null;
      }
      setExporting(true);
      await waitNextFrames();
      const uri = await canvasRef.current.capture();
      return toFileUri(uri);
    } catch (error) {
      console.warn('[drawing] Failed to capture the canvas', error);
      return null;
    } finally {
      setExporting(false);
    }
  }, []);

  // ---- Saving locally ---------------------------------------------------
  const persistDrawing = useCallback(
    async (options: { favorite?: boolean; name?: string } = {}): Promise<Drawing | null> => {
      const strokesAtSave = strokes;
      if (strokesAtSave.length === 0) {
        return null;
      }

      const id = currentDrawingId ?? createId();
      const existing = (await loadDrawings()).find((item) => item.id === id);
      const thumbnailUri = await captureCanvas();
      const now = Date.now();
      const resolvedName =
        options.name ??
        existing?.name ??
        (drawingName !== 'Untitled Sketch' ? drawingName : createDrawingName(now));

      const record: Drawing = {
        id,
        name: resolvedName,
        createdAt: existing?.createdAt ?? now,
        updatedAt: now,
        strokes: strokesAtSave,
        thumbnailUri: thumbnailUri ?? existing?.thumbnailUri ?? null,
        favorite: options.favorite ?? existing?.favorite ?? favorite,
        background: canvasBackground,
        canvasWidth: canvasSize.width,
        canvasHeight: canvasSize.height,
      };

      await upsertDrawing(record);

      setCurrentDrawingId(id);
      setDrawingName(record.name);
      setFavorite(record.favorite);
      setSavedStrokes(strokesAtSave);
      return record;
    },
    [strokes, currentDrawingId, drawingName, favorite, canvasBackground, canvasSize, captureCanvas],
  );

  const handleSaveLocal = useCallback(async () => {
    if (busy) {
      return;
    }
    if (!hasContent) {
      Alert.alert('Nothing to save', 'Draw something on the canvas first.');
      return;
    }
    setBusy(true);
    try {
      const saved = await persistDrawing();
      if (saved) {
        successFeedback();
      }
    } catch (error) {
      console.warn('[drawing] Save failed', error);
      Alert.alert('Could not save', 'Something went wrong while saving the drawing.');
    } finally {
      setBusy(false);
    }
  }, [busy, hasContent, persistDrawing]);

  const handleRenameSubmit = useCallback(
    async (nextName: string) => {
      setRenameModalVisible(false);
      setDrawingName(nextName);
      selectionFeedback();
      if (hasContent) {
        setBusy(true);
        try {
          await persistDrawing({ name: nextName });
        } finally {
          setBusy(false);
        }
      }
    },
    [hasContent, persistDrawing],
  );

  // ---- Share (expo-sharing) ---------------------------------------------
  const handleShare = useCallback(async () => {
    if (!hasContent || busy) {
      return;
    }
    setBusy(true);
    try {
      const uri = await captureCanvas();
      if (!uri) {
        Alert.alert('Share failed', 'The drawing could not be captured.');
        return;
      }
      const available = await Sharing.isAvailableAsync();
      if (!available) {
        Alert.alert('Sharing unavailable', 'This device cannot share files.');
        return;
      }
      await Sharing.shareAsync(uri, {
        mimeType: 'image/png',
        dialogTitle: 'Share drawing',
        UTI: 'public.png',
      });
    } catch (error) {
      console.warn('[drawing] Share failed', error);
      Alert.alert('Share failed', 'Something went wrong while sharing the drawing.');
    } finally {
      setBusy(false);
    }
  }, [hasContent, busy, captureCanvas]);

  // ---- Export PNG to device Photos --------------------------------------
  const handleSaveToGallery = useCallback(async () => {
    if (!hasContent || busy) {
      return;
    }
    setBusy(true);
    try {
      const uri = await captureCanvas();
      if (!uri) {
        Alert.alert('Save failed', 'The drawing could not be captured.');
        return;
      }

      if (Platform.OS === 'android' && typeof Platform.Version === 'number' && Platform.Version < 30) {
        try {
          await MediaLibrary.requestPermissionsAsync(true);
        } catch {
          // Best-effort fallback on Android 10 and older.
        }
      }

      await MediaLibrary.Asset.create(uri);
      await persistDrawing();
      successFeedback();
      Alert.alert('Exported', 'Saved to your device photos and My Drawings.');
    } catch (error) {
      console.warn('[drawing] Save to gallery failed', error);
      Alert.alert('Export failed', 'Something went wrong while saving the drawing.');
    } finally {
      setBusy(false);
    }
  }, [hasContent, busy, captureCanvas, persistDrawing]);

  // ---- Favourite (heart) ------------------------------------------------
  const handleToggleFavorite = useCallback(async () => {
    if (busy) {
      return;
    }
    if (!hasContent) {
      Alert.alert('Nothing to save', 'Draw something first, then tap the heart.');
      return;
    }
    setBusy(true);
    try {
      const saved = await persistDrawing({ favorite: !favorite });
      if (saved) {
        successFeedback();
      }
    } catch (error) {
      console.warn('[drawing] Favourite failed', error);
      Alert.alert('Could not save', 'Something went wrong while saving the drawing.');
    } finally {
      setBusy(false);
    }
  }, [busy, hasContent, persistDrawing, favorite]);

  const handleBack = useCallback(() => navigation.goBack(), [navigation]);
  const handleOpenPreview = useCallback(() => {
    setPreviewReplay(false);
    setPreviewVisible(true);
  }, []);
  const handleOpenReplay = useCallback(() => {
    selectionFeedback();
    setPreviewReplay(true);
    setPreviewVisible(true);
  }, []);
  const handleClosePreview = useCallback(() => setPreviewVisible(false), []);

  const palette = useMemo(() => colors.palette, []);

  return (
    <View style={styles.screen}>
      <StatusBar style="light" />

      {/* ---- App bar -------------------------------------------------- */}
      <View style={[styles.appBar, { paddingTop: insets.top + spacing.xs }]}>
        <View style={styles.appBarSide}>
          <IconButton
            name="arrow-left"
            onPress={handleBack}
            accessibilityLabel="Go back"
          />
        </View>

        <Pressable
          style={styles.titleContainer}
          onPress={() => setRenameModalVisible(true)}
          accessibilityRole="button"
          accessibilityLabel={`Drawing title: ${drawingName}. Tap to rename`}
        >
          <View style={styles.titleRow}>
            <Text style={styles.title} numberOfLines={1}>
              {drawingName}
            </Text>
            {hasUnsavedChanges ? <View style={styles.unsavedDot} /> : null}
          </View>
          <Text style={styles.subtitle}>
            {strokes.length} {strokes.length === 1 ? 'stroke' : 'strokes'} • Tap to rename
          </Text>
        </Pressable>

        <View style={[styles.appBarSide, styles.appBarSideRight]}>
          <IconButton
            name="save"
            active={hasContent && !hasUnsavedChanges}
            onPress={handleSaveLocal}
            disabled={!hasContent || busy}
            accessibilityLabel="Save drawing"
          />
          <IconButton
            name="heart"
            active={favorite}
            onPress={handleToggleFavorite}
            disabled={busy}
            accessibilityLabel={favorite ? 'Remove from favourites' : 'Save as favourite'}
          />
        </View>
      </View>

      {/* ---- Top action strip ----------------------------------------- */}
      <View style={styles.topStrip}>
        <Toolbar
          canUndo={canUndo}
          canRedo={canRedo}
          onUndo={handleUndo}
          onRedo={handleRedo}
          symmetry={symmetry}
          onCycleSymmetry={handleCycleSymmetry}
          gridMode={gridMode}
          onCycleGrid={handleCycleGrid}
          onPreview={handleOpenPreview}
          onReplay={handleOpenReplay}
          onShare={handleShare}
          hasContent={hasContent}
        />
      </View>

      {/* ---- Canvas --------------------------------------------------- */}
      <ViewShot
        ref={canvasRef}
        style={[styles.canvasCard, { backgroundColor: canvasBackground }]}
        options={{ format: 'png', quality: 1, result: 'tmpfile', fileName: 'drawing-board' }}
      >
        <Canvas
          strokes={strokes}
          tool={tool}
          penColor={penColor}
          penWidth={penWidth}
          strokeOpacity={strokeOpacity}
          fillShape={fillShape}
          dashed={dashed}
          eraserWidth={eraserWidth}
          background={canvasBackground}
          isDarkBackground={isDarkCanvas}
          symmetry={symmetry}
          gridMode={gridMode}
          showGuides={!exporting}
          onStrokesComplete={addStrokes}
          onErase={removeStrokes}
          onEraseStart={beginErase}
          onEraseEnd={endErase}
          onSizeChange={handleCanvasSize}
        />
        {busy ? (
          <View style={styles.busyOverlay} pointerEvents="none">
            <ActivityIndicator color={colors.accent} size="large" />
          </View>
        ) : null}
      </ViewShot>

      {/* ---- Bottom studio dock --------------------------------------- */}
      <View style={[styles.studioDock, { paddingBottom: Math.max(insets.bottom, spacing.sm) }]}>
        <ToolRail tool={tool} onChangeTool={handleChangeTool} />

        <SizePicker
          sizes={sizes}
          selectedIndex={selectedSizeIndex}
          onSelect={handleSelectSize}
          previewColor={penColor}
          opacity={strokeOpacity}
          onSelectOpacity={tool === 'highlighter' ? undefined : handleSelectOpacity}
          dashed={dashed}
          onToggleDashed={handleToggleDashed}
          showFillToggle={isFillableTool(tool)}
          fillShape={fillShape}
          onToggleFill={handleToggleFill}
          isEraser={tool === 'eraser'}
        />

        <View
          style={tool === 'eraser' ? styles.disabled : undefined}
          pointerEvents={tool === 'eraser' ? 'none' : 'auto'}
        >
          <ColorPicker
            palette={palette}
            recentColors={recentColors}
            selected={penColor}
            onSelect={handleSelectColor}
            onOpenStudio={() => {
              selectionFeedback();
              setColorModalVisible(true);
            }}
          />
        </View>

        <View style={styles.bottomBar}>
          <IconButton
            name="trash-2"
            label="Clear"
            size={17}
            style={styles.bottomBtn}
            onPress={handleClear}
            disabled={!hasContent}
            accessibilityLabel="Clear canvas"
          />
          <IconButton
            name="layers"
            label="Paper"
            size={17}
            style={styles.bottomBtn}
            onPress={() => {
              selectionFeedback();
              setPaperModalVisible(true);
            }}
            accessibilityLabel="Choose canvas paper colour"
          />
          <IconButton
            name="download"
            label="Export"
            size={17}
            style={styles.bottomBtn}
            onPress={handleSaveToGallery}
            disabled={!hasContent || busy}
            accessibilityLabel="Export PNG to device photos"
          />
        </View>
      </View>

      {/* ---- Modals --------------------------------------------------- */}
      <PreviewModal
        visible={previewVisible}
        strokes={strokes}
        canvasWidth={canvasSize.width}
        canvasHeight={canvasSize.height}
        background={canvasBackground}
        title={drawingName}
        initialReplay={previewReplay}
        onShare={handleShare}
        onClose={handleClosePreview}
      />

      <BackgroundPickerModal
        visible={paperModalVisible}
        selectedColor={canvasBackground}
        onSelect={handleSelectBackground}
        onClose={() => setPaperModalVisible(false)}
      />

      <ColorPickerModal
        visible={colorModalVisible}
        initialColor={penColor}
        recentColors={recentColors}
        onSelect={handleSelectColor}
        onClose={() => setColorModalVisible(false)}
      />

      <RenameModal
        visible={renameModalVisible}
        initialName={drawingName}
        onCancel={() => setRenameModalVisible(false)}
        onSave={handleRenameSubmit}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.background,
  },
  appBar: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.md,
    paddingBottom: spacing.xs,
  },
  appBarSide: {
    width: 88,
    flexDirection: 'row',
    alignItems: 'center',
  },
  appBarSideRight: {
    justifyContent: 'flex-end',
    gap: 2,
  },
  titleContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.xs,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  title: {
    color: colors.textPrimary,
    fontSize: fontSize.md,
    fontWeight: '700',
    letterSpacing: 0.2,
  },
  unsavedDot: {
    width: 7,
    height: 7,
    borderRadius: radius.pill,
    backgroundColor: colors.accentLight,
  },
  subtitle: {
    color: colors.textMuted,
    fontSize: 10,
    fontWeight: '500',
    marginTop: 1,
  },
  topStrip: {
    paddingHorizontal: spacing.sm,
    paddingBottom: spacing.xs,
  },
  canvasCard: {
    flex: 1,
    minHeight: 200,
    marginHorizontal: spacing.md,
    marginBottom: spacing.sm,
    borderRadius: radius.xl,
    borderWidth: 1,
    borderColor: colors.canvasBorder,
    overflow: 'hidden',
  },
  busyOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(3, 7, 18, 0.35)',
  },
  studioDock: {
    backgroundColor: colors.surface,
    borderTopLeftRadius: radius.xl,
    borderTopRightRadius: radius.xl,
    borderTopWidth: 1,
    borderColor: colors.border,
    paddingTop: spacing.sm,
    paddingHorizontal: spacing.sm,
    gap: 2,
  },
  disabled: {
    opacity: 0.35,
  },
  bottomBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    paddingTop: spacing.xs,
    paddingBottom: spacing.xs,
  },
  bottomBtn: {
    height: 36,
    paddingHorizontal: spacing.md,
  },
});
