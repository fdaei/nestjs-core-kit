/** Raised when an environment variable is missing or malformed. */
export class EnvError extends Error {
  override readonly name = 'EnvError';
}

export type EnvSource = Readonly<Record<string, string | undefined>>;

const TRUE = new Set(['true', '1', 'yes', 'on']);
const FALSE = new Set(['false', '0', 'no', 'off']);

/** Parses common boolean spellings; `undefined` for anything else. */
export function parseBoolean(value: string): boolean | undefined {
  const normalized = value.trim().toLowerCase();
  if (TRUE.has(normalized)) return true;
  if (FALSE.has(normalized)) return false;
  return undefined;
}

/**
 * Typed, fail-fast readers over an env source (default `process.env`, read lazily).
 * A reader without a default throws `EnvError` when the variable is unset or empty.
 *
 * @example
 *   const env = createEnv();
 *   const port = env.int('PORT', 3000);
 *   const secret = env.string('JWT_SECRET');
 *   const mode = env.enum('LOG_FORMAT', ['json', 'pretty'] as const, 'json');
 */
export function createEnv(source: () => EnvSource = () => process.env) {
  const raw = (name: string): string | undefined => {
    const value = source()[name];
    return value === undefined || value.trim() === '' ? undefined : value;
  };

  const read = <T>(
    name: string,
    fallback: T | undefined,
    parse: (value: string) => T | undefined,
    expected: string,
  ): T => {
    const value = raw(name);
    if (value === undefined) {
      if (fallback === undefined) throw new EnvError(`Missing required environment variable ${name}`);
      return fallback;
    }
    const parsed = parse(value);
    if (parsed === undefined) throw new EnvError(`Environment variable ${name} must be ${expected}, got "${value}"`);
    return parsed;
  };

  return {
    /** Raw value, or `undefined` when unset/empty. */
    optional: raw,
    string: (name: string, fallback?: string): string => read(name, fallback, (value) => value, 'a string'),
    number: (name: string, fallback?: number): number =>
      read(name, fallback, (value) => (Number.isFinite(Number(value)) ? Number(value) : undefined), 'a number'),
    int: (name: string, fallback?: number): number =>
      read(
        name,
        fallback,
        (value) => (/^-?\d+$/.test(value.trim()) ? Number.parseInt(value, 10) : undefined),
        'an integer',
      ),
    boolean: (name: string, fallback?: boolean): boolean => read(name, fallback, parseBoolean, 'a boolean'),
    list: (name: string, fallback?: string[], separator = ','): string[] =>
      read(
        name,
        fallback,
        (value) =>
          value
            .split(separator)
            .map((item) => item.trim())
            .filter(Boolean),
        'a list',
      ),
    enum: <const T extends string>(name: string, values: readonly T[], fallback?: T): T =>
      read(name, fallback, (value) => values.find((item) => item === value), `one of [${values.join(', ')}]`),
    url: (name: string, fallback?: string): string =>
      read(name, fallback, (value) => (URL.canParse(value) ? value : undefined), 'a URL'),
  };
}

export type EnvReader = ReturnType<typeof createEnv>;

/** Readers over `process.env`. */
export const env: EnvReader = createEnv();

export interface NodeEnvironment {
  name: string;
  isDevelopment: boolean;
  isTest: boolean;
  isProduction: boolean;
}

/** Normalized `NODE_ENV` (`dev`/`development`, `test`, `prod`/`production`); defaults to development. */
export function nodeEnv(value: string | undefined = process.env.NODE_ENV): NodeEnvironment {
  const name = (value || 'development').toLowerCase();
  return {
    name,
    isDevelopment: name.startsWith('dev'),
    isTest: name.startsWith('test'),
    isProduction: name.startsWith('prod'),
  };
}
