export function selectRandomItem<T>(
  items: readonly T[],
  random: () => number = Math.random
): T | null {
  if (items.length === 0) {
    return null;
  }

  const sample = random();
  const normalizedSample = Number.isFinite(sample)
    ? Math.min(Math.max(sample, 0), 1 - Number.EPSILON)
    : 0;

  return items[Math.floor(normalizedSample * items.length)] ?? null;
}
