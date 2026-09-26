import { isPlainObject, type Paginated } from '../common';

/** Structural check for the `Paginated<T>` shape produced by `PaginationQueryDto.paginate()`. */
export function isPaginated(value: unknown): value is Paginated<unknown> {
  if (!isPlainObject(value) || !Array.isArray(value.items) || !isPlainObject(value.meta)) return false;
  return typeof value.meta.total === 'number' && typeof value.meta.page === 'number';
}
