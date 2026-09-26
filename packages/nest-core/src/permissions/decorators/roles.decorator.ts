import { AppendMetadata } from '../../common';
import { ROLES_KEY } from '../constants';

/**
 * Requires **any** of the given roles. Stacked `@Roles()` (including class + method) must all pass.
 *
 * @example
 *   @Roles('admin', 'editor')
 */
export const Roles = (...roles: string[]): ClassDecorator & MethodDecorator => AppendMetadata(ROLES_KEY, roles);
