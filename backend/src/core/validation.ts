import type { z } from 'zod';
import { ValidationError } from './errors';

export function validate<Schema extends z.ZodType>(schema: Schema, value: unknown): z.output<Schema> {
  const result = schema.safeParse(value ?? {});
  if (!result.success) throw ValidationError.fromZod(result.error);
  return result.data;
}
