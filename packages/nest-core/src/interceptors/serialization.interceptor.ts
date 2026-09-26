import { type CallHandler, type ExecutionContext, Injectable, type NestInterceptor } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { instanceToPlain, plainToInstance } from 'class-transformer';
import { map, type Observable } from 'rxjs';

import { SERIALIZE_KEY } from './constants';
import type { SerializeMetadata } from './decorators';
import { isPaginated } from './paginated.util';

/**
 * Applies `@Serialize(Type)`: turns entities/plain objects into the serializer class and back to plain
 * JSON, so only exposed fields leave the API. Routes without `@Serialize` are untouched.
 */
@Injectable()
export class SerializationInterceptor implements NestInterceptor {
  constructor(private readonly reflector: Reflector) {}

  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const metadata = this.reflector.getAllAndOverride<SerializeMetadata | undefined>(SERIALIZE_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (!metadata) return next.handle();

    return next.handle().pipe(map((data: unknown) => this.serialize(data, metadata)));
  }

  serialize(data: unknown, { type, options }: SerializeMetadata): unknown {
    if (data === null || data === undefined) return data;
    if (isPaginated(data)) return { ...data, items: data.items.map((item) => this.serialize(item, { type, options })) };
    if (Array.isArray(data)) return data.map((item: unknown) => this.serialize(item, { type, options }));
    if (typeof data !== 'object') return data;

    const instance =
      data instanceof type ? data : plainToInstance(type, data, { excludeExtraneousValues: true, ...options });
    return instanceToPlain(instance, options);
  }
}
