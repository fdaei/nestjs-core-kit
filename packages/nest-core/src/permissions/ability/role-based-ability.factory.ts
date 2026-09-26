import { Inject, Injectable, Optional } from '@nestjs/common';

import type { Principal } from '../../auth';
import { PERMISSIONS_OPTIONS } from '../constants';
import { type Ability, AbilityFactory, type PermissionsOptions } from '../interfaces';
import { PermissionAbility } from './permission-ability';

/**
 * Default `AbilityFactory`: effective permissions = the principal's direct permissions plus those of
 * each of its roles in `PermissionsOptions.roles`.
 */
@Injectable()
export class RoleBasedAbilityFactory extends AbilityFactory {
  constructor(@Optional() @Inject(PERMISSIONS_OPTIONS) private readonly options: PermissionsOptions = {}) {
    super();
  }

  createForPrincipal(principal: Principal): Ability {
    const roles = principal.roles ?? [];
    const fromRoles = roles.flatMap((role) => this.options.roles?.[role] ?? []);
    const superuser = roles.some((role) => this.options.superRoles?.includes(role));

    return new PermissionAbility([...(principal.permissions ?? []), ...fromRoles], roles, superuser);
  }
}
