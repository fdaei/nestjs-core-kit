import { PERMISSION_SEPARATOR, WILDCARD } from '../constants';

/** Builds a `resource:action` permission string. */
export function permission<R extends string, A extends string>(resource: R, action: A): `${R}:${A}` {
  return `${resource}${PERMISSION_SEPARATOR}${action}`;
}

/**
 * True when `granted` covers `required`. Either segment of `granted` may be `*`:
 * `*` ⊇ everything, `articles:*` ⊇ `articles:read`, `*:read` ⊇ `articles:read`.
 */
export function permissionMatches(granted: string, required: string): boolean {
  if (granted === WILDCARD || granted === required) return true;

  const [grantedResource, grantedAction] = split(granted);
  const [requiredResource, requiredAction] = split(required);
  if (grantedAction === undefined || requiredAction === undefined) return false;

  return (
    (grantedResource === WILDCARD || grantedResource === requiredResource) &&
    (grantedAction === WILDCARD || grantedAction === requiredAction)
  );
}

function split(value: string): [string, string | undefined] {
  const index = value.lastIndexOf(PERMISSION_SEPARATOR);
  return index === -1 ? [value, undefined] : [value.slice(0, index), value.slice(index + 1)];
}
