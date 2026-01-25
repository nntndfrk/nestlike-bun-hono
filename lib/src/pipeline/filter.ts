import 'reflect-metadata';
import { METADATA_KEYS } from '../constants';
import type { Type } from '../container/types';
import { HttpException } from '../errors';
import type { ExecutionContext } from './types';

// =============================================================================
// Exception Filter Types
// =============================================================================

/**
 * Interface that must be implemented by all exception filters.
 *
 * Exception filters handle errors thrown during request processing.
 * They can transform errors into appropriate HTTP responses.
 *
 * @example
 * ```typescript
 * @Catch(HttpException)
 * class HttpExceptionFilter implements ExceptionFilter<HttpException> {
 *   catch(exception: HttpException, context: ExecutionContext) {
 *     return {
 *       statusCode: exception.getStatus(),
 *       message: exception.message,
 *       timestamp: new Date().toISOString(),
 *     };
 *   }
 * }
 * ```
 */
export interface ExceptionFilter<T = unknown> {
  /**
   * Handle the caught exception.
   *
   * @param exception - The caught exception
   * @param context - The execution context of the current request
   * @returns The response to send (or a Promise resolving to it)
   */
  catch(exception: T, context: ExecutionContext): unknown | Promise<unknown>;
}

/**
 * A filter can be either a class (to be instantiated) or an instance.
 */
export type FilterType = Type<ExceptionFilter> | ExceptionFilter;

/**
 * Metadata stored by @UseFilters decorator
 */
export interface FilterMetadata {
  /**
   * Array of filters to apply (classes or instances)
   */
  filters: FilterType[];
}

// =============================================================================
// Decorators
// =============================================================================

/**
 * Decorator that marks a class as an exception filter and specifies
 * which exception types it handles.
 *
 * If no exception types are specified, the filter catches all exceptions.
 *
 * @param exceptions - Exception classes to catch (empty = catch all)
 *
 * @example
 * ```typescript
 * // Catch specific exception type
 * @Catch(NotFoundException)
 * class NotFoundExceptionFilter implements ExceptionFilter<NotFoundException> {
 *   catch(exception: NotFoundException, context: ExecutionContext) {
 *     return { statusCode: 404, message: exception.message };
 *   }
 * }
 *
 * // Catch multiple exception types
 * @Catch(BadRequestException, UnprocessableEntityException)
 * class ValidationExceptionFilter implements ExceptionFilter {
 *   catch(exception: HttpException, context: ExecutionContext) {
 *     return { statusCode: exception.getStatus(), errors: exception.getResponse() };
 *   }
 * }
 *
 * // Catch all exceptions (no arguments)
 * @Catch()
 * class AllExceptionsFilter implements ExceptionFilter {
 *   catch(exception: unknown, context: ExecutionContext) {
 *     return { statusCode: 500, message: 'Internal Server Error' };
 *   }
 * }
 * ```
 */
export function Catch(...exceptions: Type<Error>[]): ClassDecorator {
  // biome-ignore lint/complexity/noBannedTypes: ClassDecorator requires Function type
  return (target: Function) => {
    Reflect.defineMetadata(METADATA_KEYS.CATCH, exceptions, target);
  };
}

/**
 * Get the exception types that a filter catches.
 *
 * @param filter - Filter class or instance
 * @returns Array of exception types (empty array means catch all)
 */
export function getCatchTypes(filter: FilterType): Type<Error>[] {
  const filterClass = typeof filter === 'function' ? filter : filter.constructor;
  return Reflect.getMetadata(METADATA_KEYS.CATCH, filterClass) ?? [];
}

/**
 * Check if a filter should handle a specific exception.
 *
 * @param filter - Filter class or instance
 * @param exception - The exception to check
 * @returns true if the filter should handle this exception
 */
export function shouldFilterCatch(filter: FilterType, exception: unknown): boolean {
  const catchTypes = getCatchTypes(filter);

  // Empty catch types means catch all exceptions
  if (catchTypes.length === 0) {
    return true;
  }

  // Check if exception is an instance of any of the catch types
  return catchTypes.some((type) => exception instanceof type);
}

/**
 * Decorator that binds exception filters to the scope of a controller or method.
 *
 * Filters are executed in reverse order: method → controller → global
 * (closest to the handler first).
 *
 * @param filters - Filter classes or instances to apply
 *
 * @example
 * ```typescript
 * // Apply to entire controller
 * @Controller('/users')
 * @UseFilters(HttpExceptionFilter)
 * class UserController {
 *   @Get()
 *   findAll() { ... }
 * }
 *
 * // Apply to specific method
 * @Controller('/users')
 * class UserController {
 *   @Get('/:id')
 *   @UseFilters(NotFoundExceptionFilter)
 *   findOne(@Param('id') id: string) { ... }
 * }
 *
 * // Combine multiple filters
 * @Post()
 * @UseFilters(ValidationExceptionFilter, HttpExceptionFilter)
 * create(@Body() dto: CreateUserDto) { ... }
 * ```
 */
export function UseFilters(...filters: FilterType[]): ClassDecorator & MethodDecorator {
  return (
    // biome-ignore lint/complexity/noBannedTypes: ClassDecorator requires Function type
    target: Function | object,
    propertyKey?: string | symbol,
    descriptor?: PropertyDescriptor
  ) => {
    if (propertyKey !== undefined && descriptor !== undefined) {
      // Method decorator
      const existingFilters: FilterType[] =
        Reflect.getMetadata(METADATA_KEYS.FILTERS, target.constructor, propertyKey) || [];

      Reflect.defineMetadata(
        METADATA_KEYS.FILTERS,
        [...existingFilters, ...filters],
        target.constructor,
        propertyKey
      );
    } else {
      // Class decorator
      const existingFilters: FilterType[] =
        Reflect.getMetadata(METADATA_KEYS.FILTERS, target) || [];

      Reflect.defineMetadata(METADATA_KEYS.FILTERS, [...existingFilters, ...filters], target);
    }
  };
}

/**
 * Get filters applied to a controller class.
 *
 * @param target - Controller class
 * @returns Array of filter classes/instances
 */
export function getControllerFilters(target: object): FilterType[] {
  return Reflect.getMetadata(METADATA_KEYS.FILTERS, target) || [];
}

/**
 * Get filters applied to a specific method.
 *
 * @param target - Controller class
 * @param methodName - Method name
 * @returns Array of filter classes/instances
 */
export function getMethodFilters(target: object, methodName: string | symbol): FilterType[] {
  return Reflect.getMetadata(METADATA_KEYS.FILTERS, target, methodName) || [];
}

/**
 * Get all filters for a method, including controller-level filters.
 * Returns filters in execution order: method → controller
 * (closest to the handler first, unlike guards/interceptors/pipes).
 *
 * @param target - Controller class
 * @param methodName - Method name
 * @returns Array of filter classes/instances in execution order
 */
export function getAllFiltersForMethod(target: object, methodName: string | symbol): FilterType[] {
  const methodFilters = getMethodFilters(target, methodName);
  const controllerFilters = getControllerFilters(target);
  // Method filters first, then controller filters (closest to handler first)
  return [...methodFilters, ...controllerFilters];
}

/**
 * Instantiate a filter if it's a class, or return the instance as-is.
 *
 * @param filter - Filter class or instance
 * @returns Filter instance
 */
export function instantiateFilter(filter: FilterType): ExceptionFilter {
  if (typeof filter === 'function') {
    return new filter();
  }
  return filter;
}

// =============================================================================
// Built-in Exception Filters
// =============================================================================

/**
 * Built-in exception filter that catches all exceptions.
 * Provides a consistent response format for HttpException and unknown errors.
 *
 * Use this as a global filter to ensure all errors are handled consistently.
 *
 * @example
 * ```typescript
 * const router = new Router(container);
 * router.useGlobalFilters(new AllExceptionsFilter());
 * ```
 */
@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  catch(exception: unknown, _context: ExecutionContext): unknown {
    // Handle HttpException with proper status and response
    if (exception instanceof HttpException) {
      return exception.getResponse();
    }

    // Unknown error - return generic 500 response
    return {
      statusCode: 500,
      message: 'Internal Server Error',
    };
  }
}
