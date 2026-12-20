/**
 * GalleryScreen — "My Drawings" home screen.
 *
 * Features:
 *  - Live search by drawing name
 *  - Filter tabs: All / Favourites
 *  - One-tap Favourite heart toggle right on each card
 *  - Quick menu (Rename, Duplicate, Favourite, Delete) via card menu button or long-press
 *  - Crisp vector thumbnails rendered with <CanvasArtwork />
 */
import { Feather } from '@expo/vector-icons';
import { useFocusEffect } from '@react-navigation/native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import React, { useCallback, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Image,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  useWindowDimensions,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { CanvasArtwork } from '../components/CanvasArtwork';
import { IconButton } from '../components/IconButton';
import { PreviewModal } from '../components/PreviewModal';
import { RenameModal } from '../components/RenameModal';
import { colors, fontSize, radius, spacing } from '../theme';
import type { Drawing, GallerySortOrder, RootStackParamList } from '../types';
import { formatDateTime } from '../utils/format';
import { selectionFeedback, successFeedback, warningFeedback } from '../utils/haptics';
import { createId } from '../utils/id';
import {
  deleteDrawing,
  duplicateDrawing,
  loadDrawings,
  renameDrawing,
  toggleFavorite,
} from '../utils/storage';

type Props = NativeStackScreenProps<RootStackParamList, 'Gallery'>;
type FilterTab = 'all' | 'favorites';

const COLUMNS = 2;
const SORT_CYCLE: GallerySortOrder[] = ['newest', 'oldest', 'name'];
const SORT_LABELS: Record<GallerySortOrder, string> = {
  newest: 'Newest',
  oldest: 'Oldest',
  name: 'A–Z',
};

export function GalleryScreen({ navigation }: Props) {
  const insets = useSafeAreaInsets();
  const { width: screenWidth } = useWindowDimensions();

  const [drawings, setDrawings] = useState<Drawing[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [filterTab, setFilterTab] = useState<FilterTab>('all');
  const [sortOrder, setSortOrder] = useState<GallerySortOrder>('newest');
  const [renameTarget, setRenameTarget] = useState<Drawing | null>(null);
  const [replayTarget, setReplayTarget] = useState<Drawing | null>(null);

  const itemWidth = (screenWidth - spacing.lg * 2 - spacing.md * (COLUMNS - 1)) / COLUMNS;
  const thumbHeight = Math.round(itemWidth * 1.12);

  const refresh = useCallback(async () => {
    const list = await loadDrawings();
    setDrawings(list);
    setLoading(false);
  }, []);

  useFocusEffect(
    useCallback(() => {
      refresh();
    }, [refresh]),
  );

  // ---- Filtered list ----------------------------------------------------
  const favoritesCount = useMemo(
    () => drawings.filter((d) => d.favorite).length,
    [drawings],
  );

  const filteredDrawings = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    const list = drawings.filter((item) => {
      if (filterTab === 'favorites' && !item.favorite) {
        return false;
      }
      if (query && !item.name.toLowerCase().includes(query)) {
        return false;
      }
      return true;
    });

    if (sortOrder === 'oldest') {
      return [...list].sort((a, b) => a.updatedAt - b.updatedAt);
    }
    if (sortOrder === 'name') {
      return [...list].sort((a, b) => a.name.localeCompare(b.name));
    }
    return list;
  }, [drawings, filterTab, searchQuery, sortOrder]);

  // ---- Navigation & actions ---------------------------------------------
  const handleOpen = useCallback(
    (id: string) => {
      navigation.navigate('Drawing', { drawingId: id });
    },
    [navigation],
  );

  const handleNew = useCallback(() => {
    selectionFeedback();
    navigation.navigate('Drawing');
  }, [navigation]);

  const handleAbout = useCallback(() => {
    selectionFeedback();
    navigation.navigate('About');
  }, [navigation]);

  const handleQuickToggleFavorite = useCallback(async (id: string) => {
    selectionFeedback();
    setDrawings(await toggleFavorite(id));
  }, []);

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

  const handleOpenActions = useCallback(
    (drawing: Drawing) => {
      selectionFeedback();
      Alert.alert(drawing.name, formatDateTime(drawing.updatedAt), [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Watch Replay',
          onPress: () => setReplayTarget(drawing),
        },
        {
          text: 'Rename',
          onPress: () => setRenameTarget(drawing),
        },
        {
          text: 'Duplicate',
          onPress: async () => {
            setDrawings(await duplicateDrawing(drawing.id, createId()));
            successFeedback();
          },
        },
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

  const handleSaveRename = useCallback(
    async (nextName: string) => {
      if (!renameTarget) {
        return;
      }
      const targetId = renameTarget.id;
      setRenameTarget(null);
      setDrawings(await renameDrawing(targetId, nextName));
      successFeedback();
    },
    [renameTarget],
  );

  // ---- Card renderer ----------------------------------------------------
  const renderItem = useCallback(
    ({ item }: { item: Drawing }) => (
      <Pressable
        style={[styles.card, { width: itemWidth }]}
        onPress={() => handleOpen(item.id)}
        onLongPress={() => handleOpenActions(item)}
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
            preserveAspectRatio="xMidYMid meet"
          />

          <Pressable
            style={[styles.favoriteBadge, item.favorite && styles.favoriteBadgeActive]}
            onPress={() => handleQuickToggleFavorite(item.id)}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel={item.favorite ? 'Remove from favourites' : 'Add to favourites'}
          >
            <Feather
              name="heart"
              size={13}
              color={item.favorite ? colors.textPrimary : colors.textSecondary}
            />
          </Pressable>

          <View style={styles.strokeCountPill}>
            <Text style={styles.strokeCountText}>{item.strokes.length}</Text>
          </View>

          {item.strokes.length > 0 ? (
            <Pressable
              style={styles.replayBadge}
              onPress={() => {
                selectionFeedback();
                setReplayTarget(item);
              }}
              hitSlop={8}
              accessibilityRole="button"
              accessibilityLabel={`Watch replay of ${item.name}`}
            >
              <Feather name="play" size={12} color={colors.textPrimary} />
            </Pressable>
          ) : null}
        </View>

        <View style={styles.cardFooter}>
          <View style={styles.cardMeta}>
            <Text style={styles.name} numberOfLines={1}>
              {item.name}
            </Text>
            <Text style={styles.date} numberOfLines={1}>
              {formatDateTime(item.updatedAt)}
            </Text>
          </View>
          <Pressable
            onPress={() => {
              selectionFeedback();
              confirmDelete(item);
            }}
            hitSlop={8}
            style={styles.deleteBtn}
            accessibilityRole="button"
            accessibilityLabel={`Delete ${item.name}`}
          >
            <Feather name="trash-2" size={15} color={colors.danger} />
          </Pressable>
          <Pressable
            onPress={() => handleOpenActions(item)}
            hitSlop={8}
            style={styles.moreBtn}
            accessibilityRole="button"
            accessibilityLabel={`Options for ${item.name}`}
          >
            <Feather name="more-vertical" size={16} color={colors.textMuted} />
          </Pressable>
        </View>
      </Pressable>
    ),
    [itemWidth, thumbHeight, handleOpen, handleOpenActions, handleQuickToggleFavorite, confirmDelete],
  );

  const emptyMessage = useMemo(() => {
    if (drawings.length === 0) {
      return {
        title: 'No drawings yet',
        subtitle: 'Create your first sketch with Pen, Marker, Shapes & Symmetry tools.',
        showCta: true,
      };
    }
    if (filterTab === 'favorites' && favoritesCount === 0) {
      return {
        title: 'No favourites yet',
        subtitle: 'Tap the heart on any drawing to keep it here for quick access.',
        showCta: false,
      };
    }
    return {
      title: 'No matching drawings',
      subtitle: 'Try a different search term or switch back to All.',
      showCta: false,
    };
  }, [drawings.length, filterTab, favoritesCount]);

  return (
    <View style={styles.screen}>
      {/* ---- App bar -------------------------------------------------- */}
      <View style={[styles.appBar, { paddingTop: insets.top + spacing.sm }]}>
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

      {/* ---- Search & Filter bar (shown once user has drawings) ------- */}
      {drawings.length > 0 ? (
        <View style={styles.filtersSection}>
          <View style={styles.searchBox}>
            <Feather name="search" size={16} color={colors.textMuted} />
            <TextInput
              value={searchQuery}
              onChangeText={setSearchQuery}
              placeholder="Search drawings..."
              placeholderTextColor={colors.textMuted}
              style={styles.searchInput}
              returnKeyType="search"
            />
            {searchQuery.length > 0 ? (
              <Pressable onPress={() => setSearchQuery('')} hitSlop={8}>
                <Feather name="x" size={16} color={colors.textMuted} />
              </Pressable>
            ) : null}
          </View>

          <View style={styles.tabRow}>
            <Pressable
              onPress={() => {
                selectionFeedback();
                setFilterTab('all');
              }}
              style={[styles.tabPill, filterTab === 'all' && styles.tabPillActive]}
            >
              <Text style={[styles.tabText, filterTab === 'all' && styles.tabTextActive]}>
                All ({drawings.length})
              </Text>
            </Pressable>

            <Pressable
              onPress={() => {
                selectionFeedback();
                setFilterTab('favorites');
              }}
              style={[styles.tabPill, filterTab === 'favorites' && styles.tabPillActive]}
            >
              <Feather
                name="heart"
                size={13}
                color={filterTab === 'favorites' ? colors.accentLight : colors.textSecondary}
              />
              <Text style={[styles.tabText, filterTab === 'favorites' && styles.tabTextActive]}>
                Favourites ({favoritesCount})
              </Text>
            </Pressable>

            <Pressable
              onPress={() => {
                selectionFeedback();
                setSortOrder((prev) => SORT_CYCLE[(SORT_CYCLE.indexOf(prev) + 1) % SORT_CYCLE.length]);
              }}
              style={[styles.tabPill, styles.sortPill]}
              accessibilityLabel={`Sort drawings: ${SORT_LABELS[sortOrder]}`}
            >
              <Feather name="sliders" size={13} color={colors.textSecondary} />
              <Text style={styles.tabText}>{SORT_LABELS[sortOrder]}</Text>
            </Pressable>
          </View>
        </View>
      ) : null}

      {/* ---- Drawings grid -------------------------------------------- */}
      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator color={colors.accent} size="large" />
        </View>
      ) : (
        <FlatList
          data={filteredDrawings}
          keyExtractor={(item) => item.id}
          numColumns={COLUMNS}
          renderItem={renderItem}
          columnWrapperStyle={styles.column}
          contentContainerStyle={[
            styles.listContent,
            { paddingBottom: insets.bottom + spacing.xxl * 3 },
          ]}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          ListEmptyComponent={
            <View style={styles.empty}>
              {emptyMessage.showCta ? (
                <View style={styles.emptyLogoFrame}>
                  <Image
                    source={require('../../assets/logo.png')}
                    style={styles.logoImage}
                    resizeMode="cover"
                  />
                </View>
              ) : (
                <Feather name="search" size={40} color={colors.textMuted} />
              )}
              <Text style={styles.emptyTitle}>{emptyMessage.title}</Text>
              <Text style={styles.emptyText}>{emptyMessage.subtitle}</Text>
              {emptyMessage.showCta ? (
                <Pressable
                  onPress={handleNew}
                  style={({ pressed }) => [styles.emptyCta, pressed && styles.fabPressed]}
                >
                  <Feather name="plus" size={18} color={colors.textPrimary} />
                  <Text style={styles.emptyCtaText}>New Drawing</Text>
                </Pressable>
              ) : null}
            </View>
          }
        />
      )}

      {/* ---- Floating Action Button ----------------------------------- */}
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

      {/* ---- Rename Modal --------------------------------------------- */}
      <RenameModal
        visible={renameTarget !== null}
        initialName={renameTarget?.name ?? ''}
        onCancel={() => setRenameTarget(null)}
        onSave={handleSaveRename}
      />

      {/* ---- Video Replay Preview Modal ------------------------------- */}
      <PreviewModal
        visible={replayTarget !== null}
        strokes={replayTarget?.strokes ?? []}
        canvasWidth={replayTarget?.canvasWidth ?? 1}
        canvasHeight={replayTarget?.canvasHeight ?? 1}
        background={replayTarget?.background ?? colors.canvasLight}
        title={replayTarget?.name}
        initialReplay
        onClose={() => setReplayTarget(null)}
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
  filtersSection: {
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.sm,
    gap: spacing.sm,
  },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: spacing.md,
    height: 42,
    gap: spacing.sm,
  },
  searchInput: {
    flex: 1,
    color: colors.textPrimary,
    fontSize: fontSize.sm,
    paddingVertical: 0,
  },
  tabRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  tabPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: spacing.md,
    paddingVertical: 7,
    borderRadius: radius.pill,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  tabPillActive: {
    backgroundColor: colors.accentSoft,
    borderColor: colors.accent,
  },
  sortPill: {
    marginLeft: 'auto',
  },
  tabText: {
    color: colors.textSecondary,
    fontSize: fontSize.xs,
    fontWeight: '600',
  },
  tabTextActive: {
    color: colors.accentLight,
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
    minHeight: 80,
  },
  thumb: {
    width: '100%',
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.canvasBorder,
    overflow: 'hidden',
  },
  favoriteBadge: {
    position: 'absolute',
    top: spacing.sm,
    right: spacing.sm,
    width: 28,
    height: 28,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(15, 23, 42, 0.55)',
    borderWidth: 1,
    borderColor: 'rgba(248, 250, 252, 0.22)',
  },
  favoriteBadgeActive: {
    backgroundColor: colors.accent,
    borderColor: colors.accentLight,
  },
  strokeCountPill: {
    position: 'absolute',
    bottom: spacing.sm,
    left: spacing.sm,
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: radius.pill,
    backgroundColor: 'rgba(15, 23, 42, 0.55)',
  },
  strokeCountText: {
    color: colors.textPrimary,
    fontSize: 10,
    fontWeight: '700',
  },
  replayBadge: {
    position: 'absolute',
    bottom: spacing.sm,
    right: spacing.sm,
    width: 28,
    height: 28,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(99, 102, 241, 0.88)',
    borderWidth: 1,
    borderColor: 'rgba(248, 250, 252, 0.35)',
  },
  cardFooter: {
    marginTop: spacing.sm,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
  },
  cardMeta: {
    flex: 1,
  },
  name: {
    color: colors.textPrimary,
    fontSize: fontSize.sm,
    fontWeight: '700',
  },
  date: {
    marginTop: 2,
    color: colors.textMuted,
    fontSize: fontSize.xs,
  },
  deleteBtn: {
    padding: 4,
  },
  moreBtn: {
    padding: 4,
  },
  empty: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.xxl * 2,
    gap: spacing.sm,
  },
  emptyLogoFrame: {
    width: 72,
    height: 72,
    borderRadius: radius.lg,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: colors.border,
    marginBottom: spacing.xs,
  },
  emptyTitle: {
    marginTop: spacing.sm,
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
  emptyCta: {
    marginTop: spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    backgroundColor: colors.accent,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm + 4,
    borderRadius: radius.pill,
  },
  emptyCtaText: {
    color: colors.textPrimary,
    fontSize: fontSize.sm,
    fontWeight: '700',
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
