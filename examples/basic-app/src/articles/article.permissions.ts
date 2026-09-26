import { createPermissionDecorator } from '@my-org/nest-core';

/** `@ArticlePermission('publish')` requires `articles:publish`; unknown actions do not compile. */
export const ArticlePermission = createPermissionDecorator('articles', [
  'read',
  'create',
  'update',
  'publish',
  'moderate',
]);
