import { Reflector } from '@nestjs/core';

import { PERMISSIONS_KEY, POLICIES_KEY, ROLES_KEY } from '../constants';
import { CheckPolicies } from './check-policies.decorator';
import { createPermissionDecorator, RequireAnyPermission, RequirePermissions } from './permissions.decorator';
import { Roles } from './roles.decorator';

const ArticlePermission = createPermissionDecorator('articles', ['read', 'publish']);
const isOwner = () => true;

@Roles('staff')
@RequirePermissions('articles:read')
class ArticlesController {
  @Roles('admin', 'editor')
  @Roles('verified')
  @ArticlePermission('publish')
  @RequireAnyPermission('articles:feature', 'articles:pin')
  @CheckPolicies(isOwner)
  publish(): void {}
}

describe('permission decorators', () => {
  const reflector = new Reflector();
  const targets = [ArticlesController.prototype.publish, ArticlesController];

  it('accumulates stacked @Roles() on handler and class', () => {
    expect(reflector.getAllAndMerge(ROLES_KEY, targets)).toEqual(
      expect.arrayContaining([['admin', 'editor'], ['verified'], ['staff']]),
    );
  });

  it('records all/any permission requirements, including typed resource decorators', () => {
    expect(reflector.getAllAndMerge(PERMISSIONS_KEY, targets)).toEqual(
      expect.arrayContaining([
        { permissions: ['articles:publish'], mode: 'all' },
        { permissions: ['articles:feature', 'articles:pin'], mode: 'any' },
        { permissions: ['articles:read'], mode: 'all' },
      ]),
    );
  });

  it('records policy handlers', () => {
    expect(reflector.get(POLICIES_KEY, ArticlesController.prototype.publish)).toEqual([[isOwner]]);
  });

  it('rejects unknown actions at compile time', () => {
    // @ts-expect-error 'delete' is not a declared action of ArticlePermission
    expect(() => ArticlePermission('delete')).not.toThrow();
  });
});
