/**
 * Small formatting helpers shared by the gallery and the drawing screen.
 */

/** Formats a timestamp as e.g. "01 Dec 2026, 3:42 PM". */
export function formatDateTime(timestamp: number): string {
  const date = new Date(timestamp);
  const day = String(date.getDate()).padStart(2, '0');
  const month = date.toLocaleString('en-US', { month: 'short' });
  const time = date.toLocaleString('en-US', {
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  });
  return `${day} ${month} ${date.getFullYear()}, ${time}`;
}

/** Builds the default name given to a freshly saved drawing. */
export function createDrawingName(timestamp: number): string {
  const date = new Date(timestamp);
  const day = String(date.getDate()).padStart(2, '0');
  const month = date.toLocaleString('en-US', { month: 'short' });
  const time = date.toLocaleString('en-US', {
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  });
  return `Drawing ${day} ${month} ${time}`;
}
