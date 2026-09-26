import { SetMetadata, type Type } from '@nestjs/common';
import type { ClassTransformOptions } from 'class-transformer';

import { RAW_RESPONSE_KEY, SERIALIZE_KEY } from './constants';

export interface SerializeMetadata {
  type: Type<object>;
  options?: ClassTransformOptions;
}

/**
 * Serializes the handler result through `type` (only `@Expose()`d fields survive).
 * Arrays and `Paginated<T>` results are mapped item by item.
 *
 * @example
 *   @Serialize(ArticleSerializer) @Get(':id') findOne() {}
 */
export const Serialize = (type: Type<object>, options?: ClassTransformOptions): ClassDecorator & MethodDecorator =>
  SetMetadata<string, SerializeMetadata>(SERIALIZE_KEY, { type, options });

/** Opts a route out of the `ResponseInterceptor` envelope (files, health checks, webhooks). */
export const RawResponse = (): ClassDecorator & MethodDecorator => SetMetadata(RAW_RESPONSE_KEY, true);
