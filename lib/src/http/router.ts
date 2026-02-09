import { type Context, Hono } from 'hono';
import type { ContentfulStatusCode } from 'hono/utils/http-status';
import { HttpMethod, ParamType } from '../constants';
import type { Container, Type } from '../container';
import { ForbiddenException, HttpException } from '../errors';
import {
  getAllGuardsForMethod,
  getAllInterceptorsForMethod,
  getAllPipesForMethod,
} from '../pipeline/decorators';
import {
  type ExceptionFilter,
  type FilterType,
  getAllFiltersForMethod,
  shouldFilterCatch,
} from '../pipeline/filter';
import type {
  ArgumentMetadata,
  CallHandler,
  CanActivate,
  ExecutionContext,
  GuardType,
  InterceptorType,
  NestInterceptor,
  PipeTransform,
  PipeType,
} from '../pipeline/types';
import { ValidationError } from '../pipeline/validation.pipe';
import { getControllerMetadata, getParamMetadata, getRoutes, isController } from './decorators';
import type { ControllerRegistration, ParamMetadata, RouteMetadata } from './types';

/**
 * Router that builds a Hono app from registered controllers.
 *
 * @example
 * ```typescript
 * const container = new Container();
 * const router = new Router(container);
 *
 * router.registerController(UserController);
 * router.registerController(ProductController);
 *
 * const app = router.build();
 * export default app; // For Bun.serve
 * ```
 */
export class Router {
  private controllers: ControllerRegistration[] = [];
  private globalPipes: PipeTransform[] = [];
  private globalGuards: CanActivate[] = [];
  private globalInterceptors: NestInterceptor[] = [];
  private globalFilters: ExceptionFilter[] = [];

  constructor(private container: Container) {}

  /**
   * Add global pipes that apply to all routes.
   * Global pipes are executed before controller and method pipes.
   *
   * @param pipes - Pipe classes or instances to add globally
   */
  useGlobalPipes(...pipes: PipeType[]): this {
    for (const pipe of pipes) {
      this.globalPipes.push(this.instantiatePipe(pipe));
    }
    return this;
  }

  /**
   * Add global guards that apply to all routes.
   * Global guards are executed before controller and method guards.
   *
   * @param guards - Guard classes or instances to add globally
   */
  useGlobalGuards(...guards: GuardType[]): this {
    for (const guard of guards) {
      this.globalGuards.push(this.instantiateGuard(guard));
    }
    return this;
  }

  /**
   * Add global interceptors that apply to all routes.
   * Global interceptors wrap controller and method interceptors.
   *
   * @param interceptors - Interceptor classes or instances to add globally
   */
  useGlobalInterceptors(...interceptors: InterceptorType[]): this {
    for (const interceptor of interceptors) {
      this.globalInterceptors.push(this.instantiateInterceptor(interceptor));
    }
    return this;
  }

  /**
   * Add global exception filters that apply to all routes.
   * Global filters are executed after method and controller filters.
   *
   * @param filters - Filter classes or instances to add globally
   */
  useGlobalFilters(...filters: FilterType[]): this {
    for (const filter of filters) {
      this.globalFilters.push(this.instantiateFilter(filter));
    }
    return this;
  }

  /**
   * Convert a pipe class or instance to an instance.
   */
  private instantiatePipe(pipe: PipeType): PipeTransform {
    // If it's already an instance, return it
    if (typeof pipe !== 'function') {
      return pipe;
    }

    // It's a class, try to resolve from container or instantiate
    if (this.container.has(pipe)) {
      return this.container.resolve(pipe);
    }

    // Instantiate directly (pipes typically don't have dependencies)
    return new pipe();
  }

  /**
   * Convert a guard class or instance to an instance.
   */
  private instantiateGuard(guard: GuardType): CanActivate {
    // If it's already an instance, return it
    if (typeof guard !== 'function') {
      return guard;
    }

    // It's a class, try to resolve from container or instantiate
    if (this.container.has(guard)) {
      return this.container.resolve(guard);
    }

    // Instantiate directly
    return new guard();
  }

  /**
   * Convert an interceptor class or instance to an instance.
   */
  private instantiateInterceptor(interceptor: InterceptorType): NestInterceptor {
    // If it's already an instance, return it
    if (typeof interceptor !== 'function') {
      return interceptor;
    }

    // It's a class, try to resolve from container or instantiate
    if (this.container.has(interceptor)) {
      return this.container.resolve(interceptor);
    }

    // Instantiate directly
    return new interceptor();
  }

  /**
   * Convert a filter class or instance to an instance.
   */
  private instantiateFilter(filter: FilterType): ExceptionFilter {
    // If it's already an instance, return it
    if (typeof filter !== 'function') {
      return filter;
    }

    // It's a class, try to resolve from container or instantiate
    if (this.container.has(filter)) {
      return this.container.resolve(filter);
    }

    // Instantiate directly
    return new filter();
  }

  /**
   * Register a controller class.
   * The controller must be decorated with @Controller.
   *
   * @param controller - Controller class to register
   */
  registerController(controller: Type): this {
    if (!isController(controller)) {
      throw new Error(
        `${controller.name} is not decorated with @Controller. ` +
          `Add @Controller() decorator to the class.`
      );
    }

    const metadata = getControllerMetadata(controller);
    if (!metadata) {
      throw new Error(`Failed to get controller metadata for ${controller.name}`);
    }

    const routes = getRoutes(controller);

    // Register controller with the DI container
    if (!this.container.has(controller)) {
      this.container.register(controller);
    }

    this.controllers.push({
      controller,
      metadata,
      routes,
    });

    return this;
  }

  /**
   * Register multiple controllers at once.
   *
   * @param controllers - Array of controller classes
   */
  registerControllers(controllers: Type[]): this {
    for (const c of controllers) {
      this.registerController(c);
    }
    return this;
  }

  /**
   * Build a Hono app with all registered routes.
   *
   * @returns Hono app instance
   */
  build(): Hono {
    const app = new Hono();

    for (const { controller, metadata, routes } of this.controllers) {
      // Resolve controller instance from container
      const instance = this.container.resolve(controller);

      for (const route of routes) {
        const fullPath = this.joinPaths(metadata.prefix, route.path);
        const handler = this.createHandler(instance, route, controller);

        // Register route with Hono
        this.registerRoute(app, route.method, fullPath, handler);
      }
    }

    return app;
  }

  /**
   * Create an execution context for the current request.
   */
  private createExecutionContext(
    c: Context,
    controller: Type,
    route: RouteMetadata
  ): ExecutionContext {
    return {
      getClass: () => controller,
      getHandler: () => route.methodName,
      getContext: <T = Context>() => c as T,
      getRequest: () => c.req.raw,
    };
  }

  /**
   * Run the interceptor chain with the given core handler.
   * Interceptors wrap the handler in an onion-like pattern.
   */
  private async runInterceptorChain(
    interceptors: NestInterceptor[],
    context: ExecutionContext,
    coreHandler: () => Promise<unknown>
  ): Promise<unknown> {
    if (interceptors.length === 0) {
      return coreHandler();
    }

    // Build the chain from inside out
    // Last interceptor wraps the core handler, first interceptor wraps everything
    let next: CallHandler = { handle: coreHandler };

    for (let i = interceptors.length - 1; i >= 0; i--) {
      const interceptor = interceptors[i];
      const currentNext = next;

      next = {
        handle: () => interceptor.intercept(context, currentNext),
      };
    }

    return next.handle();
  }

  /**
   * Create a request handler for a controller method
   */
  private createHandler(
    instance: object,
    route: RouteMetadata,
    controller: Type
  ): (c: Context) => Response | Promise<Response> {
    // Get parameter metadata for this method (once, at build time)
    const paramMetadata = getParamMetadata(controller, route.methodName);

    // Pre-instantiate method-level middleware at build time for performance
    const methodPipes = getAllPipesForMethod(controller, route.methodName).map((p) =>
      this.instantiatePipe(p)
    );
    const methodGuards = getAllGuardsForMethod(controller, route.methodName).map((g) =>
      this.instantiateGuard(g)
    );
    const methodInterceptors = getAllInterceptorsForMethod(controller, route.methodName).map((i) =>
      this.instantiateInterceptor(i)
    );
    const methodFilters = getAllFiltersForMethod(controller, route.methodName).map((f) =>
      this.instantiateFilter(f)
    );

    return async (c: Context) => {
      // Combine global + method middleware at request time
      // This allows useGlobalPipes/Guards/etc. to work after NestFactory.create()
      const pipes: PipeTransform[] = [...this.globalPipes, ...methodPipes];
      const guards: CanActivate[] = [...this.globalGuards, ...methodGuards];
      const interceptors: NestInterceptor[] = [...this.globalInterceptors, ...methodInterceptors];
      const filters: ExceptionFilter[] = [...methodFilters, ...this.globalFilters];
      // Create execution context (needed for both success and error paths)
      const executionContext = this.createExecutionContext(c, controller, route);

      try {
        // 1. Extract arguments and run through pipes FIRST (global -> controller -> method -> param)
        const args = await this.extractArguments(c, paramMetadata, pipes);

        // 2. THEN run guards (fail-fast)
        for (const guard of guards) {
          const canActivate = await guard.canActivate(executionContext);
          if (!canActivate) {
            // Throw ForbiddenException so it can be caught by exception filters
            throw new ForbiddenException();
          }
        }

        // Get the method from the controller instance
        const method = (instance as Record<string | symbol, unknown>)[route.methodName];

        if (typeof method !== 'function') {
          throw new Error(`Method ${String(route.methodName)} not found on controller`);
        }

        // 3. Build core handler (just the call, pipes already ran)
        const coreHandler = async () => method.call(instance, ...args);

        // 4. Run through interceptor chain
        const result = await this.runInterceptorChain(interceptors, executionContext, coreHandler);

        // Handle different return types
        return this.createResponse(c, result);
      } catch (error) {
        // Run through exception filter chain
        for (const filter of filters) {
          if (shouldFilterCatch(filter, error)) {
            try {
              const result = await filter.catch(error, executionContext);
              return this.createResponse(c, result);
            } catch {
              // Filter threw an error - continue to next filter or default handling
              break;
            }
          }
        }

        // Default handling for HttpException (if no filter caught it)
        if (error instanceof HttpException) {
          const response = error.getResponse();
          const status = error.getStatus() as ContentfulStatusCode;
          return c.json(response, status);
        }

        // Default handling for ValidationError from pipes
        if (error instanceof ValidationError) {
          return c.json(
            {
              statusCode: 400,
              message: error.message,
              errors: error.errors,
            },
            400
          );
        }

        // Default handling for unknown errors - return 500
        return c.json(
          {
            statusCode: 500,
            message: 'Internal Server Error',
          },
          500
        );
      }
    };
  }

  /**
   * Extract arguments from the request context based on parameter metadata
   * and run them through the pipe chain (shared pipes then param-level pipes).
   */
  private async extractArguments(
    c: Context,
    paramMetadata: ParamMetadata[],
    pipes: PipeTransform[]
  ): Promise<unknown[]> {
    // If no parameter decorators, pass the context as the first argument (backward compatibility)
    if (paramMetadata.length === 0) {
      return [c];
    }

    // Find the maximum parameter index to determine array size
    const maxIndex = Math.max(...paramMetadata.map((p) => p.index));
    const args: unknown[] = new Array(maxIndex + 1).fill(undefined);

    for (const param of paramMetadata) {
      let value = await this.extractParam(c, param);

      const metadata: ArgumentMetadata = {
        type: param.type,
        data: param.name,
        metatype: undefined,
      };

      // Run shared pipes (global -> controller -> method)
      for (const pipe of pipes) {
        value = await pipe.transform(value, metadata);
      }

      // Run param-level pipes (after shared pipes)
      if (param.pipes && param.pipes.length > 0) {
        for (const paramPipe of param.pipes) {
          const pipeInstance = this.instantiatePipe(paramPipe as PipeType);
          value = await pipeInstance.transform(value, metadata);
        }
      }

      args[param.index] = value;
    }

    return args;
  }

  /**
   * Extract a single parameter value from the context
   */
  private async extractParam(c: Context, param: ParamMetadata): Promise<unknown> {
    switch (param.type) {
      case ParamType.PARAM:
        // Route parameter (e.g., /:id)
        if (param.name) {
          return c.req.param(param.name);
        }
        // Return all params as object
        return c.req.param();

      case ParamType.QUERY:
        // Query string parameter (e.g., ?page=1)
        if (param.name) {
          return c.req.query(param.name);
        }
        // Return all query params as object
        return c.req.query();

      case ParamType.BODY:
        // Request body (JSON)
        try {
          return await c.req.json();
        } catch {
          // Return undefined if body is empty or not JSON
          return undefined;
        }

      case ParamType.HEADERS:
        // Request headers
        if (param.name) {
          return c.req.header(param.name);
        }
        // Return all headers as object
        return this.getAllHeaders(c);

      case ParamType.REQUEST:
        // Raw Hono context
        return c;

      default:
        return undefined;
    }
  }

  /**
   * Get all headers as a plain object
   */
  private getAllHeaders(c: Context): Record<string, string> {
    const headers: Record<string, string> = {};
    c.req.raw.headers.forEach((value, key) => {
      headers[key] = value;
    });
    return headers;
  }

  /**
   * Create a Response from the handler result
   */
  private createResponse(c: Context, result: unknown): Response {
    // Already a Response
    if (result instanceof Response) {
      return result;
    }

    // Null or undefined - return 204 No Content
    if (result === null || result === undefined) {
      return c.body(null, 204);
    }

    // String - return as text
    if (typeof result === 'string') {
      return c.text(result);
    }

    // Object with status field - use it as HTTP status code
    if (this.isResponseWithStatus(result)) {
      const { status, ...body } = result;
      return c.json(body, status as ContentfulStatusCode);
    }

    // Object/Array - return as JSON
    return c.json(result);
  }

  /**
   * Check if result is an object with a numeric status field
   */
  private isResponseWithStatus(
    result: unknown
  ): result is { status: number; [key: string]: unknown } {
    return (
      typeof result === 'object' &&
      result !== null &&
      'status' in result &&
      typeof (result as { status: unknown }).status === 'number'
    );
  }

  /**
   * Register a route with Hono
   */
  private registerRoute(
    app: Hono,
    method: HttpMethod,
    path: string,
    handler: (c: Context) => Response | Promise<Response>
  ): void {
    switch (method) {
      case HttpMethod.GET:
        app.get(path, handler);
        break;
      case HttpMethod.POST:
        app.post(path, handler);
        break;
      case HttpMethod.PUT:
        app.put(path, handler);
        break;
      case HttpMethod.PATCH:
        app.patch(path, handler);
        break;
      case HttpMethod.DELETE:
        app.delete(path, handler);
        break;
      case HttpMethod.OPTIONS:
        app.options(path, handler);
        break;
      case HttpMethod.HEAD:
        app.on('HEAD', path, handler);
        break;
    }
  }

  /**
   * Join path segments, handling slashes correctly
   */
  private joinPaths(prefix: string, path: string): string {
    // Remove trailing slash from prefix
    const cleanPrefix = prefix.endsWith('/') ? prefix.slice(0, -1) : prefix;

    // Ensure path starts with / or is empty
    const cleanPath = path && !path.startsWith('/') ? `/${path}` : path;

    // Combine
    const fullPath = `${cleanPrefix}${cleanPath}`;

    // Ensure we have at least '/'
    return fullPath || '/';
  }

  /**
   * Get all registered controllers (for debugging/inspection)
   */
  getControllers(): ControllerRegistration[] {
    return [...this.controllers];
  }
}
