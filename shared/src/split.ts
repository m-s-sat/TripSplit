import { compareIds, hash32 } from './hash';

function assertMinor(total: number): void {
  if (!Number.isSafeInteger(total) || total < 0) {
    throw new Error('Amount must be a non-negative integer in minor units');
  }
}

function remainderOrder(ids: string[], seed: string): string[] {
  return [...ids].sort(
    (a, b) => hash32(`${seed}:${a}`) - hash32(`${seed}:${b}`) || compareIds(a, b),
  );
}

export function splitEqual(total: number, ids: string[], seed: string): Record<string, number> {
  assertMinor(total);
  const unique = [...new Set(ids)];
  const out: Record<string, number> = {};
  if (unique.length === 0) return out;
  const base = Math.floor(total / unique.length);
  const remainder = total - base * unique.length;
  remainderOrder(unique, seed).forEach((id, index) => {
    out[id] = base + (index < remainder ? 1 : 0);
  });
  return out;
}

export function splitByWeights(
  total: number,
  weights: Record<string, number>,
  seed: string,
): Record<string, number> {
  assertMinor(total);
  const ids = Object.keys(weights).filter((id) => weights[id] > 0);
  const out: Record<string, number> = {};
  if (ids.length === 0) return out;
  for (const id of ids) {
    if (!Number.isInteger(weights[id])) throw new Error('Weights must be whole numbers');
  }
  const weightSum = ids.reduce((sum, id) => sum + weights[id], 0);
  const remainders: Array<{ id: string; rem: number }> = [];
  let assigned = 0;
  for (const id of ids) {
    const product = total * weights[id];
    const floor = Math.floor(product / weightSum);
    out[id] = floor;
    assigned += floor;
    remainders.push({ id, rem: product - floor * weightSum });
  }
  const leftover = total - assigned;
  remainders
    .sort(
      (a, b) =>
        b.rem - a.rem ||
        hash32(`${seed}:${a.id}`) - hash32(`${seed}:${b.id}`) ||
        compareIds(a.id, b.id),
    )
    .slice(0, leftover)
    .forEach(({ id }) => {
      out[id] += 1;
    });
  return out;
}

export function sumValues(values: Record<string, number>): number {
  return Object.values(values).reduce((sum, value) => sum + value, 0);
}
