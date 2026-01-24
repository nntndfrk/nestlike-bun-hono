import 'reflect-metadata';
import { METADATA_KEYS } from '../constants';
import type { PipeType } from './types';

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
