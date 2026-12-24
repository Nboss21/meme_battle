import { HttpError } from '../utils/httpError.js';

/** Returns the parsed value or throws a 400. */
export function validate(schema, input) {
  const result = schema.safeParse(input);
  if (result.success) return result.data;
  const message = result.error.issues
    .map((issue) => [issue.path.join('.'), issue.message].filter(Boolean).join(': '))
    .join('; ');
  throw new HttpError(400, 'VALIDATION_ERROR', message);
}
