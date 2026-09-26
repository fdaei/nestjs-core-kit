import type { Type } from '@nestjs/common';
import { Exclude, Expose, plainToInstance, type ClassTransformOptions } from 'class-transformer';

/**
 * Base for response serializers. Fields are excluded unless marked `@Expose()`, so adding a
 * column to an entity never leaks it to clients by accident.
 *
 * @example
 *   export class UserSerializer extends BaseSerializer {
 *     @Expose() email!: string;
 *   }
 */
@Exclude()
export abstract class BaseSerializer {
  @Expose()
  id!: string;

  /** Builds a serializer instance from a plain object or entity. */
  static from<T extends BaseSerializer>(this: Type<T>, plain: object, options?: ClassTransformOptions): T {
    return plainToInstance(this, plain, { excludeExtraneousValues: true, ...options });
  }
}
