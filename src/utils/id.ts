/**
 * Tiny helper that produces a reasonably unique id string.
 * We avoid pulling in a uuid dependency for a college project.
 */
export function createId(): string {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 9)}`;
}
