/**
 * GalleryScreen — "My Drawings".
 *
 * Shows every drawing the user has saved (heart icon / Save button) as a
 * 2-column grid.
 *
 *   tap        -> open the drawing on the canvas and keep editing it
 *   long-press -> Add/remove favourite, or delete the drawing
 *
 * The grid tiles are painted with the SAME <CanvasArtwork /> component the
 * canvas uses, so a saved drawing is always shown from its vector data — it
 * stays crisp at any size and never depends on a cached image file.
 */
import { Feather } from '@expo/vector-icons';
import { useFocusEffect } from '@react-navigation/native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import React, { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Image,
  Pressable,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { CanvasArtwork } from '../components/CanvasArtwork';
import { IconButton } from '../components/IconButton';
import { colors, fontSize, radius, spacing } from '../theme';
import type { Drawing, RootStackParamList } from '../types';
import { formatDateTime } from '../utils/format';
import { selectionFeedback, warningFeedback } from '../utils/haptics';
import { deleteDrawing, loadDrawings, toggleFavorite } from '../utils/storage';

type Props = NativeStackScreenProps<RootStackParamList, 'Gallery'>;

/** Number of tiles per row. */
const COLUMNS = 2;

export function GalleryScreen({ navigation }: Props) {
  const insets = useSafeAreaInsets();
  const { width: screenWidth } = useWindowDimensions();

  const [drawings, setDrawings] = useState<Drawing[]>([]);
  const [loading, setLoading] = useState(true);

  // ---- Tile geometry -----------------------------------------------------
  // Work out the tile size from the screen width so the grid looks right on
  // every Android screen instead of using a hard-coded pixel value.
  const itemWidth = (screenWidth - spacing.lg * 2 - spacing.md * (COLUMNS - 1)) / COLUMNS;
  const thumbHeight = Math.round(itemWidth * 1.15);

  // ---- Load the drawings -------------------------------------------------
  const refresh = useCallback(async () => {
    const list = await loadDrawings();
    setDrawings(list);
    setLoading(false);
  }, []);

  // `useFocusEffect` re-runs whenever the screen becomes visible again, so a
  // drawing saved on the canvas screen instantly appears in the grid.
  useFocusEffect(
    useCallback(() => {
      refresh();
    }, [refresh]),
  );

  // ---- Actions -----------------------------------------------------------
  const handleOpen = useCallback(
    (id: string) => {
      // Passing the id makes the Drawing screen load and continue editing it.
      navigation.navigate('Drawing', { drawingId: id });
    },
    [navigation],
  );

  /**
   * Start a brand-new drawing. Pushing "Drawing" WITHOUT a `drawingId` gives a
   * completely blank canvas (and a brand-new screen instance, so the previous
   * drawing's undo history and tool state are thrown away).
   */
  const handleNew = useCallback(() => {
    selectionFeedback();
    navigation.navigate('Drawing');
  }, [navigation]);

  const handleAbout = useCallback(() => {
    selectionFeedback();
    navigation.navigate('About');
  }, [navigation]);

  const confirmDelete = useCallback((drawing: Drawing) => {
    Alert.alert('Delete drawing?', `"${drawing.name}" will be removed permanently.`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          setDrawings(await deleteDrawing(drawing.id));
          warningFeedback();
        },
      },
    ]);
  }, []);

  const handleLongPress = useCallback(
    (drawing: Drawing) => {
      selectionFeedback();
      Alert.alert(drawing.name, formatDateTime(drawing.updatedAt), [
        { text: 'Cancel', style: 'cancel' },
        {
          text: drawing.favorite ? 'Remove favourite' : 'Add to favourites',
          onPress: async () => {
            setDrawings(await toggleFavorite(drawing.id));
          },
        },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: () => confirmDelete(drawing),
        },
      ]);
    },
    [confirmDelete],
  );

  // ---- Rendering ---------------------------------------------------------
  const renderItem = useCallback(
    ({ item }: { item: Drawing }) => (
      <Pressable
        style={[styles.card, { width: itemWidth }]}
        onPress={() => handleOpen(item.id)}
        onLongPress={() => handleLongPress(item)}
        // Slightly longer than default so a quick tap never triggers a delete.
        delayLongPress={350}
        accessibilityRole="button"
        accessibilityLabel={`Open ${item.name}`}
      >
        <View
          style={[
            styles.thumb,
            { height: thumbHeight, backgroundColor: item.background ?? colors.canvasLight },
          ]}
        >
          <CanvasArtwork
            strokes={item.strokes}
            width={itemWidth}
            height={thumbHeight}
            designWidth={item.canvasWidth}
            designHeight={item.canvasHeight}
            // "meet" scales the drawing down without distorting it.
            preserveAspectRatio="xMidYMid meet"
          />
          {item.favorite ? (
            <View style={styles.favoriteBadge}>
              <Feather name="heart" size={12} color={colors.textPrimary} />
            </View>
          ) : null}
        </View>

        <Text style={styles.name} numberOfLines={1}>
          {item.name}
        </Text>
        <Text style={styles.date} numberOfLines={1}>
          {formatDateTime(item.updatedAt)}
        </Text>
      </Pressable>
    ),
    [itemWidth, thumbHeight, handleOpen, handleLongPress],
  );

  return (
    <View style={styles.screen}>
      {/* ---- App bar -------------------------------------------------- */}
      <View style={[styles.appBar, { paddingTop: insets.top + spacing.sm }]}>
        {/* App logo on the left; width matches the right side so the title stays centred. */}
        <View style={styles.appBarSide}>
          <View style={styles.logoFrame}>
            <Image
              source={require('../../assets/logo.png')}
              style={styles.logoImage}
              resizeMode="cover"
              accessibilityLabel="Drawing Board logo"
            />
          </View>
        </View>
        <Text style={styles.title} numberOfLines={1}>
          My Drawings
        </Text>
        <View style={[styles.appBarSide, styles.appBarSideRight]}>
          <View style={styles.countBadge}>
            <Text style={styles.countText}>{drawings.length}</Text>
          </View>
          <IconButton
            name="info"
            onPress={handleAbout}
            accessibilityLabel="About this app"
          />
        </View>
      </View>

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator color={colors.accent} size="large" />
        </View>
      ) : (
        <FlatList
          data={drawings}
          keyExtractor={(item) => item.id}
          numColumns={COLUMNS}
          renderItem={renderItem}
          columnWrapperStyle={styles.column}
          contentContainerStyle={[
            styles.listContent,
            // Extra bottom room so the last row is never hidden behind the FAB.
            { paddingBottom: insets.bottom + spacing.xxl * 3 },
          ]}
          showsVerticalScrollIndicator={false}
          ListEmptyComponent={
            <View style={styles.empty}>
              <Feather name="image" size={44} color={colors.textMuted} />
              <Text style={styles.emptyTitle}>No drawings yet</Text>
              <Text style={styles.emptyText}>
                Tap the + button to start your first drawing.
              </Text>
            </View>
          }
        />
      )}

      {/* ---- New drawing -------------------------------------------------- */}
      {/* A floating action button so "start something new" is always one tap
          away, whether the list is empty or has hundreds of drawings. */}
      <Pressable
        onPress={handleNew}
        accessibilityRole="button"
        accessibilityLabel="New drawing"
        style={({ pressed }) => [
          styles.fab,
          { bottom: insets.bottom + spacing.lg },
          pressed && styles.fabPressed,
        ]}
      >
        <Feather name="plus" size={26} color={colors.textPrimary} />
      </Pressable>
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
  appBarSide: {
    width: 96,
    flexDirection: 'row',
    alignItems: 'center',
  },
  appBarSideRight: {
    justifyContent: 'flex-end',
    gap: spacing.xs,
  },
  logoFrame: {
    width: 34,
    height: 34,
    borderRadius: radius.sm,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: colors.border,
  },
  logoImage: {
    width: '100%',
    height: '100%',
    // Crop the thin outer black border of logo.png so the squircle fills the badge cleanly.
    transform: [{ scale: 1.07 }],
  },
  title: {
    flex: 1,
    textAlign: 'center',
    color: colors.textPrimary,
    fontSize: fontSize.lg,
    fontWeight: '700',
    letterSpacing: 0.3,
  },
  countBadge: {
    minWidth: 30,
    height: 30,
    paddingHorizontal: spacing.sm,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.iconBg,
  },
  countText: {
    color: colors.textSecondary,
    fontSize: fontSize.sm,
    fontWeight: '700',
  },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  listContent: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.sm,
    gap: spacing.lg,
    flexGrow: 1,
  },
  column: {
    gap: spacing.md,
  },
  card: {
    // Keeps the tap target a comfortable size even for a small drawing.
    minHeight: 80,
  },
  thumb: {
    width: '100%',
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.canvasBorder,
    // Rounded corners must clip the artwork.
    overflow: 'hidden',
  },
  favoriteBadge: {
    position: 'absolute',
    top: spacing.sm,
    right: spacing.sm,
    width: 26,
    height: 26,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(15, 23, 42, 0.55)',
    borderWidth: 1,
    borderColor: 'rgba(248, 250, 252, 0.25)',
  },
  name: {
    marginTop: spacing.sm,
    color: colors.textPrimary,
    fontSize: fontSize.sm,
    fontWeight: '700',
  },
  date: {
    marginTop: 2,
    color: colors.textMuted,
    fontSize: fontSize.xs,
  },
  empty: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.xxl * 2,
    gap: spacing.sm,
  },
  emptyTitle: {
    marginTop: spacing.md,
    color: colors.textPrimary,
    fontSize: fontSize.md,
    fontWeight: '700',
  },
  emptyText: {
    textAlign: 'center',
    color: colors.textSecondary,
    fontSize: fontSize.sm,
    lineHeight: 20,
  },
  fab: {
    position: 'absolute',
    right: spacing.lg,
    width: 58,
    height: 58,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.accent,
    // Soft drop shadow so the button visibly floats above the grid.
    shadowColor: '#000000',
    shadowOpacity: 0.4,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 6 },
    elevation: 8,
  },
  fabPressed: {
    opacity: 0.85,
  },
});
