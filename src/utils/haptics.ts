/**
 * Tiny wrappers around expo-haptics.
 *
 * Why wrap them?
 *  - Haptics are a "nice to have": they are unavailable on some devices and on
 *    the web, so every call must be able to fail silently.
 *  - Centralising the calls keeps the screens readable and makes it trivial to
 *    swap the feedback style later.
 */
import * as Haptics from 'expo-haptics';

/** Light tick — used when the user picks a tool, a size or a colour. */
export function selectionFeedback(): void {
  Haptics.selectionAsync().catch(() => undefined);
}

/** Success buzz — used after a drawing is saved. */
export function successFeedback(): void {
  Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => undefined);
}

/** Warning buzz — used for destructive actions such as clearing the canvas. */
export function warningFeedback(): void {
  Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning).catch(() => undefined);
}
