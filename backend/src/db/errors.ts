function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function uniqueViolation(error: unknown): Record<string, unknown> | null {
  let current: unknown = error;
  for (let depth = 0; depth < 4 && isRecord(current); depth++) {
    if (current.code === '23505') return current;
    current = current.cause;
  }
  return null;
}

export function isUniqueViolation(error: unknown): boolean {
  return uniqueViolation(error) !== null;
}

export function violatedConstraint(error: unknown): string | null {
  const violation = uniqueViolation(error);
  if (!violation) return null;
  if (typeof violation.constraint === 'string') return violation.constraint;
  const detail = typeof violation.detail === 'string' ? violation.detail : '';
  const match = detail.match(/Key \(([^)]+)\)/);
  return match ? match[1] : '';
}
