/**
 * `class-transformer` `@Transform` helper that substitutes a default for `null`/`undefined`.
 *
 * @example
 *   @Transform(defaultValue(20)) limit: number;
 */
export const defaultValue =
  <T>(fallback: T | (() => T)) =>
  ({ value }: { value: T | null | undefined }): T =>
    value ?? (typeof fallback === 'function' ? (fallback as () => T)() : fallback);
