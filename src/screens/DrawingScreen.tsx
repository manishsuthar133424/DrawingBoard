/**
 * DrawingScreen — the main screen of the app.
 *
 * It owns everything the user can change (tool, colour, brush size, canvas
 * background, favourite state) and delegates the heavy lifting:
 *
 *   useDrawing()  -> strokes + undo/redo history
 *   <Canvas />    -> gesture handling and rendering
 *   <Toolbar />   -> undo / redo / tools / preview / share
 *   <SizePicker />, <ColorPicker /> -> brush and colour rows
 *   <PreviewModal /> -> full-screen clean view
 */
import { Feather } from '@expo/vector-icons';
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
import { Canvas } from '../components/Canvas';
import { ColorPicker } from '../components/ColorPicker';
import { IconButton } from '../components/IconButton';
import { PreviewModal } from '../components/PreviewModal';
import { SizePicker } from '../components/SizePicker';
import { Toolbar } from '../components/Toolbar';
import { useDrawing } from '../hooks/useDrawing';
import { colors, ERASER_SIZES, fontSize, PEN_SIZES, radius, spacing } from '../theme';
import type { Drawing, RootStackParamList, Stroke, ToolType } from '../types';
import { createDrawingName } from '../utils/format';
import { selectionFeedback, successFeedback, warningFeedback } from '../utils/haptics';
import { createId } from '../utils/id';
import { loadDrawings, upsertDrawing } from '../utils/storage';

type Props = NativeStackScreenProps<RootStackParamList, 'Drawing'>;

/** Index of the default pen size (8 px) inside PEN_SIZES. */
const DEFAULT_PEN_SIZE_INDEX = 2;
/** Index of the default eraser size (28 px) inside ERASER_SIZES. */
const DEFAULT_ERASER_SIZE_INDEX = 2;

/**
 * react-native-view-shot returns a bare path on iOS and an already-prefixed
 * `file://` URI on Android. Normalise it so sharing and MediaLibrary both work.
 */
function toFileUri(path: string): string {
  return path.startsWith('file://') || path.startsWith('content://') ? path : `file://${path}`;
}

export function DrawingScreen({ navigation, route }: Props) {
  const insets = useSafeAreaInsets();

  // ---- Drawing state (strokes + history) --------------------------------
  const {
    strokes,
    canUndo,
    canRedo,
    addStroke,
    removeStrokes,
    beginErase,
    endErase,
    undo,
    redo,
    clear,
    reset,
  } = useDrawing();

  // ---- Tool + brush settings --------------------------------------------
  const [tool, setTool] = useState<ToolType>('pen');
  const [penColor, setPenColor] = useState<string>(colors.palette[0]);
  const [penSizeIndex, setPenSizeIndex] = useState(DEFAULT_PEN_SIZE_INDEX);
  const [eraserSizeIndex, setEraserSizeIndex] = useState(DEFAULT_ERASER_SIZE_INDEX);
  const [isDarkCanvas, setIsDarkCanvas] = useState(false);

  // ---- Screen state ------------------------------------------------------
  const [canvasSize, setCanvasSize] = useState({ width: 0, height: 0 });
  const [previewVisible, setPreviewVisible] = useState(false);
  const [favorite, setFavorite] = useState(false);
  const [currentDrawingId, setCurrentDrawingId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  /**
   * The exact array of strokes that is currently stored on disk (or `null`
   * while the drawing has never been saved). Because the reducer always
   * creates a NEW array when something changes, a simple reference comparison
   * tells us whether there are unsaved changes.
   */
  const [savedStrokes, setSavedStrokes] = useState<Stroke[] | null>(null);

  /** Wraps the canvas so react-native-view-shot can turn it into a PNG. */
  const canvasRef = useRef<ViewShotRef | null>(null);

  // ---- Derived values ----------------------------------------------------
  const canvasBackground = isDarkCanvas ? colors.canvasDark : colors.canvasLight;
  const penWidth = PEN_SIZES[penSizeIndex];
  const eraserWidth = ERASER_SIZES[eraserSizeIndex];
  const sizes = tool === 'pen' ? PEN_SIZES : ERASER_SIZES;
  const selectedSizeIndex = tool === 'pen' ? penSizeIndex : eraserSizeIndex;
  const hasContent = strokes.length > 0;
  /** True when there is something on the canvas that has not been saved yet. */
  const hasUnsavedChanges = hasContent && strokes !== savedStrokes;

  // ---- Ask before throwing away unsaved work -----------------------------
  // `usePreventRemove` is React Navigation's official way of intercepting the
  // back button, the header back arrow and the Android hardware back key.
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

  // ---- Load a drawing opened from the gallery ----------------------------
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
      // Replace the canvas content and reset the undo history.
      reset(found.strokes);
      setSavedStrokes(found.strokes);
      setFavorite(found.favorite);
      setCurrentDrawingId(found.id);
      setIsDarkCanvas(found.background === colors.canvasDark);
    })();

    return () => {
      cancelled = true;
    };
  }, [drawingIdToOpen, reset]);

  // ---- Canvas size (used by the preview and when saving) -----------------
  const handleCanvasSize = useCallback((size: { width: number; height: number }) => {
    setCanvasSize(size);
  }, []);

  // ---- Tool / brush selection -------------------------------------------
  const handleChangeTool = useCallback((next: ToolType) => {
    setTool(next);
    selectionFeedback();
  }, []);

  const handleSelectSize = useCallback(
    (index: number) => {
      if (tool === 'pen') {
        setPenSizeIndex(index);
      } else {
        setEraserSizeIndex(index);
      }
      selectionFeedback();
    },
    [tool],
  );

  const handleSelectColor = useCallback((color: string) => {
    setPenColor(color);
    selectionFeedback();
  }, []);

  const handleToggleCanvas = useCallback(() => {
    setIsDarkCanvas((previous) => !previous);
    selectionFeedback();
  }, []);

  // ---- History -----------------------------------------------------------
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

  // ---- Capturing the canvas as a PNG ------------------------------------
  const captureCanvas = useCallback(async (): Promise<string | null> => {
    try {
      if (!canvasRef.current) {
        return null;
      }
      // The ViewShot component waits for the first onLayout, so the view is
      // guaranteed to have a real size by the time the user taps a button.
      const uri = await canvasRef.current.capture();
      return toFileUri(uri);
    } catch (error) {
      console.warn('[drawing] Failed to capture the canvas', error);
      return null;
    }
  }, []);

  // ---- Saving the drawing (vector strokes) into local storage -----------
  /**
   * Writes the current drawing to AsyncStorage, creating a new record the first
   * time. Also refreshes the thumbnail, which is what the gallery grid shows.
   *
   * @returns The saved record, or `null` when there is nothing to save.
   */
  const persistDrawing = useCallback(
    async (options: { favorite?: boolean } = {}): Promise<Drawing | null> => {
      const strokesAtSave = strokes;
      if (strokesAtSave.length === 0) {
        return null;
      }

      const id = currentDrawingId ?? createId();
      const existing = (await loadDrawings()).find((item) => item.id === id);
      const thumbnailUri = await captureCanvas();
      const now = Date.now();

      const record: Drawing = {
        id,
        name: existing?.name ?? createDrawingName(now),
        createdAt: existing?.createdAt ?? now,
        updatedAt: now,
        strokes: strokesAtSave,
        thumbnailUri: thumbnailUri ?? existing?.thumbnailUri ?? null,
        favorite: options.favorite ?? existing?.favorite ?? favorite,
        background: canvasBackground,
        // Remember the coordinate space so the gallery can scale the artwork.
        canvasWidth: canvasSize.width,
        canvasHeight: canvasSize.height,
      };

      await upsertDrawing(record);

      setCurrentDrawingId(id);
      setFavorite(record.favorite);
      // Marking this exact array as "on disk" makes hasUnsavedChanges false.
      setSavedStrokes(strokesAtSave);
      return record;
    },
    [strokes, currentDrawingId, favorite, canvasBackground, canvasSize, captureCanvas],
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

  // ---- Save as PNG into the device gallery (expo-media-library) ---------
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

      // Permission notes (important on Android):
      //
      //  • Adding a *new* image to the gallery needs NO runtime permission on
      //    Android 11 (API 30) and newer — the app owns the asset it inserts
      //    into MediaStore, so the save below just works.
      //  • Expo Go *cannot* grant the granular "photo"/"video" permission at
      //    all: requestPermissionsAsync() with those rejects with
      //    "Expo Go can no longer provide full access to the media library".
      //    That is why we no longer request read access just to save.
      //  • Android 10 and older need WRITE_EXTERNAL_STORAGE, so only there do
      //    we make a best-effort request. It never blocks the save.
      if (Platform.OS === 'android' && typeof Platform.Version === 'number' && Platform.Version < 30) {
        try {
          await MediaLibrary.requestPermissionsAsync(true);
        } catch {
          // Ignore (e.g. restricted environments) and try the save anyway.
        }
      }

      // The v58 media-library API creates the asset straight from a file URI.
      await MediaLibrary.Asset.create(uri);
      // Keep a local (vector) copy too, so it shows up under "My Drawings".
      await persistDrawing();
      successFeedback();
      Alert.alert('Saved', 'Your drawing has been saved to the device gallery.');
    } catch (error) {
      console.warn('[drawing] Save to gallery failed', error);
      Alert.alert('Save failed', 'Something went wrong while saving the drawing.');
    } finally {
      setBusy(false);
    }
  }, [hasContent, busy, captureCanvas, persistDrawing]);

  // ---- Favourite (heart) -------------------------------------------------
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
      // Tapping the heart marks the drawing as favourite AND saves it locally.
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

  // ---- Navigation --------------------------------------------------------
  // "My Drawings" is always underneath in the stack, so the arrow simply pops
  // back to it (the "Discard drawing?" guard above runs first if needed).
  const handleBack = useCallback(() => navigation.goBack(), [navigation]);
  const handleOpenPreview = useCallback(() => setPreviewVisible(true), []);
  const handleClosePreview = useCallback(() => setPreviewVisible(false), []);

  const palette = useMemo(() => colors.palette, []);

  return (
    <View style={styles.screen}>
      <StatusBar style="light" />

      {/* ---- App bar -------------------------------------------------- */}
      <View style={[styles.appBar, { paddingTop: insets.top + spacing.sm }]}>
        <View style={styles.appBarSide}>
          <IconButton
            name="arrow-left"
            onPress={handleBack}
            accessibilityLabel="Go back"
          />
        </View>
        <Text style={styles.title} numberOfLines={1}>
          Drawing Board
        </Text>
        <View style={[styles.appBarSide, styles.appBarSideRight]}>
          <IconButton
            name="heart"
            active={favorite}
            onPress={handleToggleFavorite}
            disabled={busy}
            accessibilityLabel={favorite ? 'Remove from favourites' : 'Save as favourite'}
          />
        </View>
      </View>

      {/* ---- Toolbar + brush controls --------------------------------- */}
      <View style={styles.controls}>
        <Toolbar
          canUndo={canUndo}
          canRedo={canRedo}
          onUndo={handleUndo}
          onRedo={handleRedo}
          tool={tool}
          onChangeTool={handleChangeTool}
          onPreview={handleOpenPreview}
          onShare={handleShare}
          hasContent={hasContent}
        />
        <SizePicker
          sizes={sizes}
          selectedIndex={selectedSizeIndex}
          onSelect={handleSelectSize}
        />
        {/* The eraser has no colour, so the colour row is disabled while it is
            the active tool. */}
        <View style={tool === 'eraser' ? styles.disabled : undefined} pointerEvents={tool === 'eraser' ? 'none' : 'auto'}>
          <ColorPicker palette={palette} selected={penColor} onSelect={handleSelectColor} />
        </View>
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
          eraserWidth={eraserWidth}
          background={canvasBackground}
          onStrokeComplete={addStroke}
          onErase={removeStrokes}
          onEraseStart={beginErase}
          onEraseEnd={endErase}
          onSizeChange={handleCanvasSize}
        />
        {/* A small spinner while a PNG is being produced / uploaded. */}
        {busy ? (
          <View style={styles.busyOverlay} pointerEvents="none">
            <ActivityIndicator color={colors.accent} size="large" />
          </View>
        ) : null}
      </ViewShot>

      {/* ---- Secondary actions ---------------------------------------- */}
      <View style={styles.bottomBar}>
        <IconButton
          name="trash-2"
          label="Clear"
          onPress={handleClear}
          disabled={!hasContent}
          accessibilityLabel="Clear canvas"
        />
        <IconButton
          name="download"
          label="Save"
          onPress={handleSaveToGallery}
          disabled={!hasContent || busy}
          accessibilityLabel="Save to device gallery"
        />
        <IconButton
          name={isDarkCanvas ? 'sun' : 'moon'}
          label={isDarkCanvas ? 'Light' : 'Dark'}
          onPress={handleToggleCanvas}
          accessibilityLabel="Toggle canvas background"
        />
      </View>
      <View style={{ height: insets.bottom + spacing.sm }} />

      {/* ---- Full-screen preview -------------------------------------- */}
      <PreviewModal
        visible={previewVisible}
        strokes={strokes}
        canvasWidth={canvasSize.width}
        canvasHeight={canvasSize.height}
        background={canvasBackground}
        onClose={handleClosePreview}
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
    paddingBottom: spacing.sm,
  },
  // Both sides get the same fixed width so the title stays perfectly centred.
  appBarSide: {
    width: 96,
    flexDirection: 'row',
    alignItems: 'center',
  },
  appBarSideRight: {
    justifyContent: 'flex-end',
  },
  title: {
    flex: 1,
    textAlign: 'center',
    color: colors.textPrimary,
    fontSize: fontSize.lg,
    fontWeight: '700',
    letterSpacing: 0.3,
  },
  controls: {
    paddingHorizontal: spacing.md,
    paddingBottom: spacing.sm,
  },
  disabled: {
    opacity: 0.4,
  },
  canvasCard: {
    flex: 1,
    minHeight: 200,
    marginHorizontal: spacing.lg,
    marginVertical: spacing.sm,
    borderRadius: radius.xl,
    borderWidth: 1,
    borderColor: colors.canvasBorder,
    // The rounded corners must clip the drawing.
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
  bottomBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    paddingTop: spacing.sm,
    paddingHorizontal: spacing.lg,
  },
});
