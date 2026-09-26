import { Type } from 'class-transformer';
import { IsInt, IsOptional, Max, Min } from 'class-validator';

import type { Paginated } from '../types';

/** Page-based pagination query (`?page=2&limit=20`). Extend it to add filters. */
export class PaginationQueryDto {
  static readonly MAX_LIMIT = 100;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page: number = 1;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(PaginationQueryDto.MAX_LIMIT)
  limit: number = 20;

  get skip(): number {
    return (this.page - 1) * this.limit;
  }

  /** Builds a `Paginated<T>` envelope for this query. */
  paginate<T>(items: T[], total: number): Paginated<T> {
    return { items, meta: { page: this.page, limit: this.limit, total, pages: Math.ceil(total / this.limit) } };
  }
}
