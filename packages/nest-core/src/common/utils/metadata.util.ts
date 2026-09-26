/**
 * Like `SetMetadata`, but appends `value` to the array stored under `key` instead of replacing it,
 * so stacked decorators accumulate (`@Roles('a') @Roles('b')` → two requirements).
 */
export function AppendMetadata<T>(key: string | symbol, value: T): ClassDecorator & MethodDecorator {
  return (target: object, _propertyKey?: string | symbol, descriptor?: PropertyDescriptor) => {
    const holder: object = descriptor ? (descriptor.value as object) : target;
    const existing = (Reflect.getMetadata(key, holder) as T[] | undefined) ?? [];
    Reflect.defineMetadata(key, [...existing, value], holder);
  };
}
