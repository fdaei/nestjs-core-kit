/** A class constructor, optionally abstract. */
export type Constructor<T = object, TArgs extends unknown[] = never[]> = new (...args: TArgs) => T;

/** A value or a promise of it: the return type of hooks that may be sync or async. */
export type Awaitable<T> = T | Promise<T>;

/** Plain string-keyed object. Prefer this over `Record<string, any>`. */
export type Dictionary<T = unknown> = Record<string, T>;

/** Recursively optional version of `T`. */
export type DeepPartial<T> = T extends object ? { [K in keyof T]?: DeepPartial<T[K]> } : T;

/** Makes the listed keys required, leaving the rest untouched. */
export type WithRequired<T, K extends keyof T> = T & { [P in K]-?: T[P] };

/** HTTP header bag as seen on Node/Express/Fastify requests. */
export type HeaderBag = Record<string, string | string[] | undefined>;

/** Minimal shape of an HTTP request the kit relies on; works for Express and Fastify. */
export interface HttpRequestLike {
  headers: HeaderBag;
  method?: string;
  url?: string;
  originalUrl?: string;
  ip?: string;
  /** Route parameters (`/articles/:id` → `{ id }`), set by the router. */
  params?: Record<string, string>;
  query?: unknown;
  body?: unknown;
  /** Correlation id assigned by `RequestIdMiddleware`. */
  id?: string;
  [key: string]: unknown;
}
