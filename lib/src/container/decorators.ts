import 'reflect-metadata';
import { METADATA_KEYS, Scope } from '../constants';
import type { InjectableOptions, InjectMetadata, Token } from './types';

/**
 * Marks a class as injectable, allowing it to be managed by the DI container.
 * Stores constructor parameter types for automatic dependency resolution.
 *
 * @example
 * ```typescript
 * @Injectable()
 * class UserService {
 *   constructor(private logger: Logger) {}
 * }
 *
 * @Injectable({ scope: Scope.TRANSIENT })
 * class RequestHandler {}
 * ```
 */
export function Injectable(options: InjectableOptions = {}): ClassDecorator {
  return (target: object) => {
    const { scope = Scope.SINGLETON } = options;

    // Mark class as injectable
    Reflect.defineMetadata(METADATA_KEYS.INJECTABLE, true, target);

    // Store scope
    Reflect.defineMetadata(METADATA_KEYS.SCOPE, scope, target);

    // design:paramtypes is automatically emitted by TypeScript
    // when emitDecoratorMetadata is enabled
  };
}

/**
 * Explicitly specifies the token to inject for a constructor parameter.
 * Use when you need to inject by a string/symbol token or override the default type.
 *
 * @example
 * ```typescript
 * @Injectable()
 * class UserService {
 *   constructor(
 *     @Inject('DATABASE_CONNECTION') private db: Database,
 *     @Inject(LoggerService) private logger: Logger
 *   ) {}
 * }
 * ```
 */
export function Inject(token: Token): ParameterDecorator {
  return (target: object, _propertyKey: string | symbol | undefined, parameterIndex: number) => {
    // Get existing inject metadata or create new array
    const existingMetadata: InjectMetadata[] =
      Reflect.getMetadata(METADATA_KEYS.INJECT, target) || [];

    // Add this parameter's injection metadata
    existingMetadata.push({
      index: parameterIndex,
      token,
    });

    // Store updated metadata on the class
    Reflect.defineMetadata(METADATA_KEYS.INJECT, existingMetadata, target);
  };
}

/**
 * Helper to check if a class is decorated with @Injectable
 */
export function isInjectable(target: object): boolean {
  return Reflect.getMetadata(METADATA_KEYS.INJECTABLE, target) === true;
}

/**
 * Helper to get the scope of an injectable class
 */
export function getScope(target: object): Scope {
  return Reflect.getMetadata(METADATA_KEYS.SCOPE, target) ?? Scope.SINGLETON;
}

/**
 * Helper to get constructor parameter types
 */
export function getConstructorDependencies(target: object): unknown[] {
  return Reflect.getMetadata('design:paramtypes', target) || [];
}

/**
 * Helper to get explicit @Inject metadata
 */
export function getInjectMetadata(target: object): InjectMetadata[] {
  return Reflect.getMetadata(METADATA_KEYS.INJECT, target) || [];
}
