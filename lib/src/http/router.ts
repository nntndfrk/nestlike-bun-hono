import { type Context, Hono } from 'hono';
import type { ContentfulStatusCode } from 'hono/utils/http-status';
import { HttpMethod } from '../constants';
import type { Container, Type } from '../container';
import { getControllerMetadata, getRoutes, isController } from './decorators';
import type { ControllerRegistration, RouteMetadata } from './types';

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

  constructor(private container: Container) {}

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
        const handler = this.createHandler(instance, route);

        // Register route with Hono
        this.registerRoute(app, route.method, fullPath, handler);
      }
    }

    return app;
  }

  /**
   * Create a request handler for a controller method
   */
  private createHandler(
    instance: object,
    route: RouteMetadata
  ): (c: Context) => Response | Promise<Response> {
    return async (c: Context) => {
      // Get the method from the controller instance
      const method = (instance as Record<string | symbol, unknown>)[route.methodName];

      if (typeof method !== 'function') {
        throw new Error(`Method ${String(route.methodName)} not found on controller`);
      }

      // Call the controller method
      // For now, pass the Hono context - we'll add parameter decorators later
      const result = await method.call(instance, c);

      // Handle different return types
      return this.createResponse(c, result);
    };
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
