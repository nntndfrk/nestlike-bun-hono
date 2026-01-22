import 'reflect-metadata';
import { HttpMethod, METADATA_KEYS } from '../constants';
import type { ControllerOptions, RouteMetadata } from './types';

/**
 * Marks a class as a controller.
 * Controllers handle incoming HTTP requests and return responses.
 *
 * @param prefixOrOptions - Route prefix string or options object
 *
 * @example
 * ```typescript
 * @Controller('/users')
 * class UserController {
 *   @Get()
 *   findAll() { return []; }
 *
 *   @Get('/:id')
 *   findOne() { return {}; }
 * }
 * ```
 */
export function Controller(prefixOrOptions?: string | ControllerOptions): ClassDecorator {
  return (target: object) => {
    const prefix =
      typeof prefixOrOptions === 'string' ? prefixOrOptions : (prefixOrOptions?.prefix ?? '');

    // Normalize prefix - ensure it starts with / if not empty
    const normalizedPrefix = prefix && !prefix.startsWith('/') ? `/${prefix}` : prefix;

    Reflect.defineMetadata(METADATA_KEYS.CONTROLLER, { prefix: normalizedPrefix }, target);
  };
}

/**
 * Creates an HTTP method decorator
 */
function createMethodDecorator(method: HttpMethod) {
  return (path = ''): MethodDecorator => {
    return (target: object, propertyKey: string | symbol, _descriptor: PropertyDescriptor) => {
      // Normalize path
      const normalizedPath = path && !path.startsWith('/') ? `/${path}` : path;

      // Get existing routes or create new array
      const routes: RouteMetadata[] =
        Reflect.getMetadata(METADATA_KEYS.ROUTES, target.constructor) || [];

      // Add this route
      routes.push({
        method,
        path: normalizedPath,
        methodName: propertyKey,
      });

      // Store routes on the class (not the prototype)
      Reflect.defineMetadata(METADATA_KEYS.ROUTES, routes, target.constructor);
    };
  };
}

/**
 * Marks a method as a GET endpoint.
 *
 * @param path - Route path (default: '')
 *
 * @example
 * ```typescript
 * @Get()
 * findAll() { return []; }
 *
 * @Get('/:id')
 * findOne() { return {}; }
 * ```
 */
export const Get = createMethodDecorator(HttpMethod.GET);

/**
 * Marks a method as a POST endpoint.
 *
 * @param path - Route path (default: '')
 *
 * @example
 * ```typescript
 * @Post()
 * create() { return {}; }
 * ```
 */
export const Post = createMethodDecorator(HttpMethod.POST);

/**
 * Marks a method as a PUT endpoint.
 *
 * @param path - Route path (default: '')
 *
 * @example
 * ```typescript
 * @Put('/:id')
 * update() { return {}; }
 * ```
 */
export const Put = createMethodDecorator(HttpMethod.PUT);

/**
 * Marks a method as a PATCH endpoint.
 *
 * @param path - Route path (default: '')
 *
 * @example
 * ```typescript
 * @Patch('/:id')
 * partialUpdate() { return {}; }
 * ```
 */
export const Patch = createMethodDecorator(HttpMethod.PATCH);

/**
 * Marks a method as a DELETE endpoint.
 *
 * @param path - Route path (default: '')
 *
 * @example
 * ```typescript
 * @Delete('/:id')
 * remove() { return {}; }
 * ```
 */
export const Delete = createMethodDecorator(HttpMethod.DELETE);

/**
 * Marks a method as an OPTIONS endpoint.
 *
 * @param path - Route path (default: '')
 */
export const Options = createMethodDecorator(HttpMethod.OPTIONS);

/**
 * Marks a method as a HEAD endpoint.
 *
 * @param path - Route path (default: '')
 */
export const Head = createMethodDecorator(HttpMethod.HEAD);

/**
 * Helper to check if a class is decorated with @Controller
 */
export function isController(target: object): boolean {
  return Reflect.hasMetadata(METADATA_KEYS.CONTROLLER, target);
}

/**
 * Helper to get controller metadata
 */
export function getControllerMetadata(target: object): { prefix: string } | undefined {
  return Reflect.getMetadata(METADATA_KEYS.CONTROLLER, target);
}

/**
 * Helper to get route metadata for a controller
 */
export function getRoutes(target: object): RouteMetadata[] {
  return Reflect.getMetadata(METADATA_KEYS.ROUTES, target) || [];
}
