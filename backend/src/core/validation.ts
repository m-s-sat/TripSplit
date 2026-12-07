import type { z } from 'zod';
import { ValidationError } from './errors';

export function validate<Output, Input>(schema: z.ZodType<Output, z.ZodTypeDef, Input>, value: unknown): Output {
  const result = schema.safeParse(value ?? {});
  if (!result.success) throw ValidationError.fromZod(result.error);
  return result.data;
}
