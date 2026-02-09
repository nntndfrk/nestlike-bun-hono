import 'reflect-metadata';
import { METADATA_KEYS } from '../constants';
import type { GuardType, InterceptorType, PipeType } from './types';

/**
 * Decorator that binds pipes to the scope of a controller or method.
 *
 * When applied to a controller, pipes will be applied to all route handlers.
 * When applied to a method, pipes will be applied only to that handler.
 *
 * Pipes are executed in order: global → controller → method
 *
 * @param pipes - Pipe classes or instances to apply
 *
 * @example
 * ```typescript
 * // Apply to entire controller
 * @Controller('/users')
 * @UsePipes(ValidationPipe)
 * class UserController {
 *   @Post()
 *   create(@Body() dto: CreateUserDto) { ... }
 * }
 *
 * // Apply to specific method
 * @Controller('/users')
 * class UserController {
 *   @Post()
 *   @UsePipes(new ZodValidationPipe(CreateUserSchema))
 *   create(@Body() dto: CreateUserDto) { ... }
 * }
 *
 * // Combine multiple pipes
 * @Post()
 * @UsePipes(TrimPipe, ValidationPipe)
 * create(@Body() dto: CreateUserDto) { ... }
 * ```
 */
export function UsePipes(...pipes: PipeType[]): ClassDecorator & MethodDecorator {
  return (
    // biome-ignore lint/complexity/noBannedTypes: ClassDecorator requires Function type
    target: Function | object,
    propertyKey?: string | symbol,
    descriptor?: PropertyDescriptor
  ) => {
    if (propertyKey !== undefined && descriptor !== undefined) {
      // Method decorator
      const existingPipes: PipeType[] =
        Reflect.getMetadata(METADATA_KEYS.PIPES, target.constructor, propertyKey) || [];

      Reflect.defineMetadata(
        METADATA_KEYS.PIPES,
        [...existingPipes, ...pipes],
        target.constructor,
        propertyKey
      );
    } else {
      // Class decorator
      const existingPipes: PipeType[] = Reflect.getMetadata(METADATA_KEYS.PIPES, target) || [];

      Reflect.defineMetadata(METADATA_KEYS.PIPES, [...existingPipes, ...pipes], target);
    }
  };
}

/** Alias for @UsePipes (single or multiple pipes). */
export const UsePipe = UsePipes;

/**
 * Get pipes applied to a controller class.
 *
 * @param target - Controller class
 * @returns Array of pipe classes/instances
 */
export function getControllerPipes(target: object): PipeType[] {
  return Reflect.getMetadata(METADATA_KEYS.PIPES, target) || [];
}

/**
 * Get pipes applied to a specific method.
 *
 * @param target - Controller class
 * @param methodName - Method name
 * @returns Array of pipe classes/instances
 */
export function getMethodPipes(target: object, methodName: string | symbol): PipeType[] {
  return Reflect.getMetadata(METADATA_KEYS.PIPES, target, methodName) || [];
}

/**
 * Get all pipes for a method, including controller-level pipes.
 * Returns pipes in execution order: controller → method
 *
 * @param target - Controller class
 * @param methodName - Method name
 * @returns Array of pipe classes/instances in execution order
 */
export function getAllPipesForMethod(target: object, methodName: string | symbol): PipeType[] {
  const controllerPipes = getControllerPipes(target);
  const methodPipes = getMethodPipes(target, methodName);
  return [...controllerPipes, ...methodPipes];
}

// =============================================================================
// Guards
// =============================================================================

/**
 * Decorator that binds guards to the scope of a controller or method.
 *
 * Guards are executed BEFORE the route handler and can prevent access.
 * Execution order: global → controller → method
 *
 * @param guards - Guard classes or instances to apply
 *
 * @example
 * ```typescript
 * // Apply to entire controller
 * @Controller('/admin')
 * @UseGuards(AuthGuard)
 * class AdminController {
 *   @Get()
 *   getDashboard() { ... }
 * }
 *
 * // Apply to specific method
 * @Controller('/users')
 * class UserController {
 *   @Get('/profile')
 *   @UseGuards(AuthGuard)
 *   getProfile() { ... }
 * }
 *
 * // Combine multiple guards (all must pass)
 * @Get('/admin')
 * @UseGuards(AuthGuard, RolesGuard)
 * adminOnly() { ... }
 * ```
 */
export function UseGuards(...guards: GuardType[]): ClassDecorator & MethodDecorator {
  return (
    // biome-ignore lint/complexity/noBannedTypes: ClassDecorator requires Function type
    target: Function | object,
    propertyKey?: string | symbol,
    descriptor?: PropertyDescriptor
  ) => {
    if (propertyKey !== undefined && descriptor !== undefined) {
      // Method decorator
      const existingGuards: GuardType[] =
        Reflect.getMetadata(METADATA_KEYS.GUARDS, target.constructor, propertyKey) || [];

      Reflect.defineMetadata(
        METADATA_KEYS.GUARDS,
        [...existingGuards, ...guards],
        target.constructor,
        propertyKey
      );
    } else {
      // Class decorator
      const existingGuards: GuardType[] = Reflect.getMetadata(METADATA_KEYS.GUARDS, target) || [];

      Reflect.defineMetadata(METADATA_KEYS.GUARDS, [...existingGuards, ...guards], target);
    }
  };
}

/**
 * Get guards applied to a controller class.
 *
 * @param target - Controller class
 * @returns Array of guard classes/instances
 */
export function getControllerGuards(target: object): GuardType[] {
  return Reflect.getMetadata(METADATA_KEYS.GUARDS, target) || [];
}

/**
 * Get guards applied to a specific method.
 *
 * @param target - Controller class
 * @param methodName - Method name
 * @returns Array of guard classes/instances
 */
export function getMethodGuards(target: object, methodName: string | symbol): GuardType[] {
  return Reflect.getMetadata(METADATA_KEYS.GUARDS, target, methodName) || [];
}

/**
 * Get all guards for a method, including controller-level guards.
 * Returns guards in execution order: controller → method
 *
 * @param target - Controller class
 * @param methodName - Method name
 * @returns Array of guard classes/instances in execution order
 */
export function getAllGuardsForMethod(target: object, methodName: string | symbol): GuardType[] {
  const controllerGuards = getControllerGuards(target);
  const methodGuards = getMethodGuards(target, methodName);
  return [...controllerGuards, ...methodGuards];
}

// =============================================================================
// Interceptors
// =============================================================================

/**
 * Decorator that binds interceptors to the scope of a controller or method.
 *
 * Interceptors can execute code before and after the handler.
 * Execution order: global → controller → method (onion pattern)
 *
 * @param interceptors - Interceptor classes or instances to apply
 *
 * @example
 * ```typescript
 * // Apply to entire controller
 * @Controller('/users')
 * @UseInterceptors(LoggingInterceptor)
 * class UserController {
 *   @Get()
 *   findAll() { ... }
 * }
 *
 * // Apply to specific method
 * @Controller('/users')
 * class UserController {
 *   @Get()
 *   @UseInterceptors(CacheInterceptor)
 *   findAll() { ... }
 * }
 *
 * // Combine multiple interceptors
 * @Get()
 * @UseInterceptors(LoggingInterceptor, TransformInterceptor)
 * findAll() { ... }
 * ```
 */
export function UseInterceptors(
  ...interceptors: InterceptorType[]
): ClassDecorator & MethodDecorator {
  return (
    // biome-ignore lint/complexity/noBannedTypes: ClassDecorator requires Function type
    target: Function | object,
    propertyKey?: string | symbol,
    descriptor?: PropertyDescriptor
  ) => {
    if (propertyKey !== undefined && descriptor !== undefined) {
      // Method decorator
      const existingInterceptors: InterceptorType[] =
        Reflect.getMetadata(METADATA_KEYS.INTERCEPTORS, target.constructor, propertyKey) || [];

      Reflect.defineMetadata(
        METADATA_KEYS.INTERCEPTORS,
        [...existingInterceptors, ...interceptors],
        target.constructor,
        propertyKey
      );
    } else {
      // Class decorator
      const existingInterceptors: InterceptorType[] =
        Reflect.getMetadata(METADATA_KEYS.INTERCEPTORS, target) || [];

      Reflect.defineMetadata(
        METADATA_KEYS.INTERCEPTORS,
        [...existingInterceptors, ...interceptors],
        target
      );
    }
  };
}

/**
 * Get interceptors applied to a controller class.
 *
 * @param target - Controller class
 * @returns Array of interceptor classes/instances
 */
export function getControllerInterceptors(target: object): InterceptorType[] {
  return Reflect.getMetadata(METADATA_KEYS.INTERCEPTORS, target) || [];
}

/**
 * Get interceptors applied to a specific method.
 *
 * @param target - Controller class
 * @param methodName - Method name
 * @returns Array of interceptor classes/instances
 */
export function getMethodInterceptors(
  target: object,
  methodName: string | symbol
): InterceptorType[] {
  return Reflect.getMetadata(METADATA_KEYS.INTERCEPTORS, target, methodName) || [];
}

/**
 * Get all interceptors for a method, including controller-level interceptors.
 * Returns interceptors in execution order: controller → method
 *
 * @param target - Controller class
 * @param methodName - Method name
 * @returns Array of interceptor classes/instances in execution order
 */
export function getAllInterceptorsForMethod(
  target: object,
  methodName: string | symbol
): InterceptorType[] {
  const controllerInterceptors = getControllerInterceptors(target);
  const methodInterceptors = getMethodInterceptors(target, methodName);
  return [...controllerInterceptors, ...methodInterceptors];
}
