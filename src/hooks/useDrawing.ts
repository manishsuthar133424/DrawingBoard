/**
 * useDrawing — the single source of truth for everything on the canvas.
 *
 * WHY A REDUCER?
 * Undo/redo touches several pieces of state at once (the strokes, the undo
 * history and the redo history). A `useReducer` keeps all of that in one
 * predictable place and makes the logic trivial to reason about in a viva.
 *
 * HISTORY MODEL (snapshot based)
 * Instead of storing "commands", we store **snapshots** of the stroke list:
 *
 *   past[]   -> older versions of the drawing (used by Undo)
 *   strokes  -> the current drawing
 *   future[] -> newer versions that were undone (used by Redo)
 *
 * Because strokes are immutable objects, a snapshot is just an array of
 * references, so this is very cheap in memory. It also means ANY operation
 * (draw, erase, clear) is automatically undoable without extra code.
 */
import { useCallback, useMemo, useReducer } from 'react';
import { Stroke } from '../types';

/** Maximum number of undo steps we keep in memory. */
const MAX_HISTORY = 100;

interface DrawingState {
  /** Committed strokes, painted from first (bottom) to last (top). */
  strokes: Stroke[];
  /** Older snapshots for Undo. */
  past: Stroke[][];
  /** Undone snapshots available for Redo. */
  future: Stroke[][];
  /** True while an eraser drag is in progress. */
  erasing: boolean;
  /** True once the in-progress eraser drag has removed something. */
  erasedDuringDrag: boolean;
}

type DrawingAction =
  | { type: 'ADD_STROKE'; stroke: Stroke }
  | { type: 'ADD_STROKES'; strokes: Stroke[] }
  | { type: 'ERASER_START' }
  | { type: 'ERASER_REMOVE'; ids: string[] }
  | { type: 'ERASER_END' }
  | { type: 'UNDO' }
  | { type: 'REDO' }
  | { type: 'CLEAR' }
  | { type: 'RESET'; strokes: Stroke[] };

const initialState: DrawingState = {
  strokes: [],
  past: [],
  future: [],
  erasing: false,
  erasedDuringDrag: false,
};

/**
 * Helper that records a new version of the drawing:
 * the previous strokes go into `past` and the redo stack is cleared.
 */
function commit(state: DrawingState, nextStrokes: Stroke[]): DrawingState {
  return {
    ...state,
    strokes: nextStrokes,
    past: [...state.past, state.strokes].slice(-MAX_HISTORY),
    future: [],
  };
}

function reducer(state: DrawingState, action: DrawingAction): DrawingState {
  switch (action.type) {
    // ---- Drawing ------------------------------------------------------
    case 'ADD_STROKE':
      return commit(state, [...state.strokes, action.stroke]);

    case 'ADD_STROKES':
      if (action.strokes.length === 0) {
        return state;
      }
      return commit(state, [...state.strokes, ...action.strokes]);

    // ---- Eraser -------------------------------------------------------
    // The eraser works in three steps so that a whole eraser drag becomes a
    // SINGLE undo step instead of one step per removed stroke.
    case 'ERASER_START':
      return { ...state, erasing: true, erasedDuringDrag: false };

    case 'ERASER_REMOVE': {
      const ids = new Set(action.ids);
      const next = state.strokes.filter((stroke) => !ids.has(stroke.id));

      // Nothing actually touched -> keep the same object (no re-render).
      if (next.length === state.strokes.length) {
        return state;
      }
      // Erasing outside a drag behaves like a normal edit.
      if (!state.erasing) {
        return commit(state, next);
      }
      // Follow-up removals inside the same drag: no new history entry.
      if (state.erasedDuringDrag) {
        return { ...state, strokes: next };
      }
      // First removal of the drag: create the single history snapshot.
      return commit({ ...state, erasedDuringDrag: true }, next);
    }

    case 'ERASER_END':
      return { ...state, erasing: false, erasedDuringDrag: false };

    // ---- History ------------------------------------------------------
    case 'UNDO': {
      if (state.past.length === 0) {
        return state;
      }
      const previous = state.past[state.past.length - 1];
      return {
        ...state,
        strokes: previous,
        past: state.past.slice(0, -1),
        // Push current strokes onto the redo stack.
        future: [state.strokes, ...state.future],
      };
    }

    case 'REDO': {
      if (state.future.length === 0) {
        return state;
      }
      const [next, ...rest] = state.future;
      return {
        ...state,
        strokes: next,
        past: [...state.past, state.strokes].slice(-MAX_HISTORY),
        future: rest,
      };
    }

    case 'CLEAR':
      if (state.strokes.length === 0) {
        return state;
      }
      return commit(state, []);

    // ---- Loading a saved drawing (resets the history) -----------------
    case 'RESET':
      return { ...initialState, strokes: action.strokes };

    default:
      return state;
  }
}

export interface UseDrawingResult {
  /** Current committed strokes. */
  strokes: Stroke[];
  /** True when there is something to undo. */
  canUndo: boolean;
  /** True when there is something to redo. */
  canRedo: boolean;
  /** True when the canvas is empty. */
  isEmpty: boolean;
  /** Number of strokes on the canvas. */
  strokeCount: number;
  /** Commit a finished stroke. */
  addStroke: (stroke: Stroke) => void;
  /** Commit multiple strokes atomically as a single undo step (used by symmetry mode). */
  addStrokes: (strokes: Stroke[]) => void;
  /** Remove strokes touched by the eraser (ids collected during a drag). */
  removeStrokes: (ids: string[]) => void;
  /** Notify the hook that an eraser drag started. */
  beginErase: () => void;
  /** Notify the hook that the eraser drag finished. */
  endErase: () => void;
  undo: () => void;
  redo: () => void;
  clear: () => void;
  /** Replace the canvas content (used when opening a saved drawing). */
  reset: (strokes: Stroke[]) => void;
}

/**
 * Custom hook that owns the drawing state.
 * Components stay dumb and just render whatever this hook returns.
 */
export function useDrawing(): UseDrawingResult {
  const [state, dispatch] = useReducer(reducer, initialState);

  const addStroke = useCallback((stroke: Stroke) => {
    dispatch({ type: 'ADD_STROKE', stroke });
  }, []);

  const addStrokes = useCallback((strokes: Stroke[]) => {
    dispatch({ type: 'ADD_STROKES', strokes });
  }, []);

  const removeStrokes = useCallback((ids: string[]) => {
    dispatch({ type: 'ERASER_REMOVE', ids });
  }, []);

  const beginErase = useCallback(() => dispatch({ type: 'ERASER_START' }), []);
  const endErase = useCallback(() => dispatch({ type: 'ERASER_END' }), []);
  const undo = useCallback(() => dispatch({ type: 'UNDO' }), []);
  const redo = useCallback(() => dispatch({ type: 'REDO' }), []);
  const clear = useCallback(() => dispatch({ type: 'CLEAR' }), []);
  const reset = useCallback((strokes: Stroke[]) => dispatch({ type: 'RESET', strokes }), []);

  return useMemo(
    () => ({
      strokes: state.strokes,
      canUndo: state.past.length > 0,
      canRedo: state.future.length > 0,
      isEmpty: state.strokes.length === 0,
      strokeCount: state.strokes.length,
      addStroke,
      addStrokes,
      removeStrokes,
      beginErase,
      endErase,
      undo,
      redo,
      clear,
      reset,
    }),
    [
      state.strokes,
      state.past.length,
      state.future.length,
      addStroke,
      addStrokes,
      removeStrokes,
      beginErase,
      endErase,
      undo,
      redo,
      clear,
      reset,
    ],
  );
}

