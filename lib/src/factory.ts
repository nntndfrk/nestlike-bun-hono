import type { Hono } from 'hono';
import { NestApplication } from './application';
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
 * await app.listen(3000);
 * ```
 */
export const NestFactory = {
  /**
   * Create a new application from a root module.
   *
   * This method:
   * 1. Creates the DI container
   * 2. Loads all modules (depth-first)
   * 3. Registers all providers
   * 4. Calls OnModuleInit hooks
   * 5. Registers controllers and builds routes
   * 6. Calls OnApplicationBootstrap hooks
   *
   * @param rootModule - The root module class decorated with @Module()
   * @returns A NestApplication instance ready to listen
   */
  async create(rootModule: Type): Promise<NestApplication> {
    // Create container and router
    const container = new Container();
    const router = new Router(container);

    // Create module loader and process module tree
    const loader = new ModuleLoader(container, router);
    loader.load(rootModule);

    // Create application instance (routes are built lazily when listen() or fetch is called)
    // This allows global middleware to be registered after create() but before listen()
    const app = new NestApplication(container, router);

    // Resolve all provider instances for lifecycle hooks
    const instances = loader.resolveAllInstances();
    app.setInstances(instances);

    // Call OnModuleInit hooks
    await app.callOnModuleInit();

    // Call OnApplicationBootstrap hooks
    await app.callOnApplicationBootstrap();

    return app;
  },

  /**
   * Create a new application and return just the Hono app.
   * This is a convenience method for simple use cases or testing.
   *
   * @param rootModule - The root module class decorated with @Module()
   * @returns The underlying Hono app instance
   * @deprecated Use `create()` and `app.getHonoApp()` instead for full lifecycle support
   */
  async createHonoApp(rootModule: Type): Promise<Hono> {
    const app = await this.create(rootModule);
    return app.getHonoApp();
  },

  /**
   * Create a new application with access to internal components.
   * Useful when you need to resolve providers manually or inspect the application.
   *
   * @param rootModule - The root module class decorated with @Module()
   * @returns The NestApplication with exposed container and router
   */
  async createWithContainer(rootModule: Type): Promise<{
    app: NestApplication;
    container: Container;
    router: Router;
  }> {
    const app = await this.create(rootModule);
    return {
      app,
      container: app.getContainer(),
      router: app.getRouter(),
    };
  },
};
