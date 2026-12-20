/**
 * Local persistence layer for saved drawings.
 *
 * We use AsyncStorage (a simple key/value store) instead of a database
 * because the data set is small. Everything is stored as ONE JSON array under
 * a single key, and every helper returns the fresh array so the calling
 * component can update its state in one line.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Drawing } from '../types';

const DRAWINGS_KEY = '@drawing_board/drawings_v1';

/** Read the full list of saved drawings (newest first). */
export async function loadDrawings(): Promise<Drawing[]> {
  try {
    const raw = await AsyncStorage.getItem(DRAWINGS_KEY);
    if (!raw) {
      return [];
    }
    const parsed = JSON.parse(raw) as Drawing[];
    // Sort newest-first so the gallery shows the latest drawing on top.
    return parsed.sort((a, b) => b.updatedAt - a.updatedAt);
  } catch (error) {
    console.warn('[storage] Failed to load drawings', error);
    return [];
  }
}

/** Persist the entire list. */
export async function saveDrawings(drawings: Drawing[]): Promise<void> {
  try {
    await AsyncStorage.setItem(DRAWINGS_KEY, JSON.stringify(drawings));
  } catch (error) {
    console.warn('[storage] Failed to save drawings', error);
  }
}

/**
 * Insert a new drawing or replace an existing one with the same id.
 * @returns The updated list.
 */
export async function upsertDrawing(drawing: Drawing): Promise<Drawing[]> {
  const drawings = await loadDrawings();
  const index = drawings.findIndex((d) => d.id === drawing.id);

  if (index >= 0) {
    drawings[index] = drawing;
  } else {
    drawings.unshift(drawing);
  }

  await saveDrawings(drawings);
  return drawings.sort((a, b) => b.updatedAt - a.updatedAt);
}

/** Remove a drawing by id. @returns The updated list. */
export async function deleteDrawing(id: string): Promise<Drawing[]> {
  const drawings = await loadDrawings();
  const next = drawings.filter((d) => d.id !== id);
  await saveDrawings(next);
  return next;
}

/** Flip the favourite flag for one drawing. @returns The updated list. */
export async function toggleFavorite(id: string): Promise<Drawing[]> {
  const drawings = await loadDrawings();
  const next = drawings.map((d) =>
    d.id === id ? { ...d, favorite: !d.favorite, updatedAt: Date.now() } : d,
  );
  await saveDrawings(next);
  return next.sort((a, b) => b.updatedAt - a.updatedAt);
}
