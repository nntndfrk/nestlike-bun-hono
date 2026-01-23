import type { Hono } from 'hono';
import type { Type } from './container';
import { Container } from './container';
import { Router } from './http';
import { ModuleLoader } from './module';

/**
 * Factory for creating NestBun applications.
 *
 * @example
 * ```typescript
 * @Module({
 *   providers: [UserService],
 *   controllers: [UserController],
 * })
 * class AppModule {}
 *
 * const app = await NestFactory.create(AppModule);
 *
 * Bun.serve({
 *   port: 3000,
 *   fetch: app.fetch,
 * });
 * ```
 */
export const NestFactory = {
  /**
   * Create a new application from a root module.
   *
   * @param rootModule - The root module class decorated with @Module()
   * @returns A Hono app instance ready to serve
   */
  async create(rootModule: Type): Promise<Hono> {
    // Create container and router
    const container = new Container();
    const router = new Router(container);

    // Create module loader and process module tree
    const loader = new ModuleLoader(container, router);
    loader.load(rootModule);

    // Build and return the Hono app
    return router.build();
  },

  /**
   * Create a new application with access to the container.
   * Useful when you need to resolve providers manually.
   *
   * @param rootModule - The root module class decorated with @Module()
   * @returns Object containing the app, container, and router
   */
  async createWithContainer(rootModule: Type): Promise<{
    app: Hono;
    container: Container;
    router: Router;
  }> {
    const container = new Container();
    const router = new Router(container);
    const loader = new ModuleLoader(container, router);

    loader.load(rootModule);

    const app = router.build();

    return { app, container, router };
  },
};
