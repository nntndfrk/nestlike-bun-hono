import 'reflect-metadata';
import { METADATA_KEYS } from '../constants';
import type { ModuleMetadata, ModuleOptions } from './types';

/**
 * Decorator that marks a class as a NestBun module.
 *
 * Modules are the basic building blocks for organizing application structure.
 * They group related providers and controllers together.
 *
 * @example
 * ```typescript
 * @Module({
 *   imports: [DatabaseModule],
 *   providers: [UserService, UserRepository],
 *   controllers: [UserController],
 *   exports: [UserService],
 * })
 * class UserModule {}
 * ```
 */
export function Module(options: ModuleOptions = {}): ClassDecorator {
  // biome-ignore lint/complexity/noBannedTypes: ClassDecorator requires Function type
  return (target: Function) => {
    // Mark class as a module
    Reflect.defineMetadata(METADATA_KEYS.MODULE, true, target);

    // Store individual metadata arrays (with defaults)
    Reflect.defineMetadata(METADATA_KEYS.MODULE_PROVIDERS, options.providers ?? [], target);
    Reflect.defineMetadata(METADATA_KEYS.MODULE_CONTROLLERS, options.controllers ?? [], target);
    Reflect.defineMetadata(METADATA_KEYS.MODULE_IMPORTS, options.imports ?? [], target);
    Reflect.defineMetadata(METADATA_KEYS.MODULE_EXPORTS, options.exports ?? [], target);
  };
}

/**
 * Check if a class is decorated with @Module
 */
export function isModule(target: object): boolean {
  return Reflect.getMetadata(METADATA_KEYS.MODULE, target) === true;
}

/**
 * Get module metadata from a class decorated with @Module
 * Returns undefined if the class is not a module
 */
export function getModuleMetadata(target: object): ModuleMetadata | undefined {
  if (!isModule(target)) {
    return undefined;
  }

  return {
    providers: Reflect.getMetadata(METADATA_KEYS.MODULE_PROVIDERS, target) ?? [],
    controllers: Reflect.getMetadata(METADATA_KEYS.MODULE_CONTROLLERS, target) ?? [],
    imports: Reflect.getMetadata(METADATA_KEYS.MODULE_IMPORTS, target) ?? [],
    exports: Reflect.getMetadata(METADATA_KEYS.MODULE_EXPORTS, target) ?? [],
  };
}
