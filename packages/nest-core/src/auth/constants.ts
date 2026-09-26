/** DI token for the ordered list of registered `AuthStrategy` instances. */
export const AUTH_STRATEGIES = Symbol('AUTH_STRATEGIES');

export const IS_PUBLIC_KEY = 'nest-core:auth:public';
export const OPTIONAL_AUTH_KEY = 'nest-core:auth:optional';
export const AUTH_STRATEGY_NAMES_KEY = 'nest-core:auth:strategies';
