import type { Context } from 'hono';
import type { ParamType } from '../constants';
import type { Type } from '../container/types';

// =============================================================================
// Execution Context
// =============================================================================

/**
 * Execution context that provides information about the current request.
 * Used by guards and interceptors to access request metadata.
 *
 * @example
 * ```typescript
 * class AuthGuard implements CanActivate {
 *   canActivate(context: ExecutionContext): boolean {
 *     const request = context.getRequest();
 *     const authHeader = request.headers.get('authorization');
 *     return !!authHeader;
 *   }
 * }
 * ```
 */
export interface ExecutionContext {
  /**
   * Get the controller class being invoked.
   */
  getClass(): Type;

  /**
   * Get the handler method name being invoked.
   */
  getHandler(): string | symbol;

  /**
   * Get the Hono context object.
   * @returns The Hono Context (or specified type T)
   */
  getContext<T = Context>(): T;

  /**
   * Get the raw Request object.
   */
  getRequest(): Request;
}

// =============================================================================
// Guards
// =============================================================================

/**
 * Interface that must be implemented by all guards.
 *
 * Guards determine whether a request should be handled by the route handler.
 * They can be used for authentication, authorization, or any access control logic.
 *
 * @example
 * ```typescript
 * class AuthGuard implements CanActivate {
 *   canActivate(context: ExecutionContext): boolean {
 *     const request = context.getRequest();
 *     const token = request.headers.get('authorization');
 *     return this.validateToken(token);
 *   }
 * }
 * ```
 */
export interface CanActivate {
  /**
   * Determine if the request should be allowed to proceed.
   *
   * @param context - The execution context of the current request
   * @returns true to allow the request, false to deny (403 Forbidden)
   */
  canActivate(context: ExecutionContext): boolean | Promise<boolean>;
}

/**
 * A guard can be either a class (to be instantiated) or an instance.
 */
export type GuardType = Type<CanActivate> | CanActivate;

/**
 * Metadata stored by @UseGuards decorator
 */
export interface GuardMetadata {
  /**
   * Array of guards to apply (classes or instances)
   */
  guards: GuardType[];
}

// =============================================================================
// Interceptors
// =============================================================================

/**
 * Interface representing the next handler in the interceptor chain.
 * Calling handle() invokes the next interceptor or the route handler.
 */
export interface CallHandler {
  /**
   * Execute the next handler in the chain.
   * @returns Promise resolving to the handler's result
   */
  handle(): Promise<unknown>;
}

/**
 * Interface that must be implemented by all interceptors.
 *
 * Interceptors can execute code before and after the route handler,
 * transform the result, handle errors, or completely override the handler.
 *
 * @example
 * ```typescript
 * class LoggingInterceptor implements NestInterceptor {
 *   async intercept(context: ExecutionContext, next: CallHandler): Promise<unknown> {
 *     const start = Date.now();
 *     console.log('Before handler...');
 *
 *     const result = await next.handle();
 *
 *     console.log(`After handler... ${Date.now() - start}ms`);
 *     return result;
 *   }
 * }
 * ```
 */
export interface NestInterceptor {
  /**
   * Intercept the request/response cycle.
   *
   * @param context - The execution context of the current request
   * @param next - The call handler to invoke the next interceptor or handler
   * @returns The result (possibly transformed)
   */
  intercept(context: ExecutionContext, next: CallHandler): Promise<unknown>;
}

/**
 * An interceptor can be either a class (to be instantiated) or an instance.
 */
export type InterceptorType = Type<NestInterceptor> | NestInterceptor;

/**
 * Metadata stored by @UseInterceptors decorator
 */
export interface InterceptorMetadata {
  /**
   * Array of interceptors to apply (classes or instances)
   */
  interceptors: InterceptorType[];
}

// =============================================================================
// Pipes
// =============================================================================

/**
 * Metadata about the argument being processed by a pipe.
 * Provides context for the transformation.
 */
export interface ArgumentMetadata {
  /**
   * Type of the parameter (body, query, param, etc.)
   */
  type: ParamType;

  /**
   * The metatype (class) of the parameter, if available.
   * This is the TypeScript type reflected at runtime.
   */
  metatype?: Type;

  /**
   * The name of the parameter (e.g., 'id' for @Param('id')).
   * Undefined when extracting the entire object.
   */
  data?: string;
}

/**
 * Interface that must be implemented by all pipes.
 *
 * Pipes transform input data before it reaches the route handler.
 * They can be used for validation, transformation, or any preprocessing.
 *
 * @example
 * ```typescript
 * class ParseIntPipe implements PipeTransform<string, number> {
 *   transform(value: string, metadata: ArgumentMetadata): number {
 *     const parsed = parseInt(value, 10);
 *     if (isNaN(parsed)) {
 *       throw new BadRequestException('Validation failed');
 *     }
 *     return parsed;
 *   }
 * }
 * ```
 */
export interface PipeTransform<T = unknown, R = unknown> {
  /**
   * Transform the input value.
   *
   * @param value - The value to transform
   * @param metadata - Metadata about the argument
   * @returns The transformed value (can be a Promise for async pipes)
   */
  transform(value: T, metadata: ArgumentMetadata): R | Promise<R>;
}

/**
 * A pipe can be either a class (to be instantiated) or an instance.
 */
export type PipeType = Type<PipeTransform> | PipeTransform;

/**
 * Metadata stored by @UsePipes decorator
 */
export interface PipeMetadata {
  /**
   * Array of pipes to apply (classes or instances)
   */
  pipes: PipeType[];
}
