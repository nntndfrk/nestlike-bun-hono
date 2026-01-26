import type { Server } from 'bun';
import type { Hono } from 'hono';
import type { Container, Token } from './container';
import type { Router } from './http';
import {
  hasBeforeApplicationShutdown,
  hasOnApplicationBootstrap,
  hasOnApplicationShutdown,
  hasOnModuleDestroy,
  hasOnModuleInit,
} from './lifecycle';
import type { FilterType, GuardType, InterceptorType, PipeType } from './pipeline';

/** Type alias for Bun server (generic requires type argument) */
type BunServer = Server<unknown>;

/**
 * Options for NestApplication.listen()
 */
export interface ListenOptions {
  /** Port to listen on */
  port: number;
  /** Hostname to bind to (default: '0.0.0.0') */
  hostname?: string;
}

/**
 * Interface for NestBun application
 */
export interface INestApplication {
  /**
   * Start the HTTP server.
   * @param port - Port number to listen on
   * @param hostname - Optional hostname to bind to (default: '0.0.0.0')
   */
  listen(port: number, hostname?: string): Promise<void>;

  /**
   * Get the URL the server is listening on.
   * Returns undefined if the server is not running.
   */
  getUrl(): string | undefined;

  /**
   * Gracefully shutdown the application.
   * Calls lifecycle hooks and stops the server.
   */
  close(): Promise<void>;

  /**
   * Enable shutdown hooks for graceful shutdown on SIGTERM/SIGINT.
   */
  enableShutdownHooks(signals?: string[]): this;

  /**
   * Register global pipes that apply to all routes.
   */
  useGlobalPipes(...pipes: PipeType[]): this;

  /**
   * Register global guards that apply to all routes.
   */
  useGlobalGuards(...guards: GuardType[]): this;

  /**
   * Register global interceptors that apply to all routes.
   */
  useGlobalInterceptors(...interceptors: InterceptorType[]): this;

  /**
   * Register global exception filters that apply to all routes.
   */
  useGlobalFilters(...filters: FilterType[]): this;

  /**
   * Resolve a provider from the container.
   */
  get<T>(token: Token<T>): T;

  /**
   * Get the underlying Hono app instance.
   */
  getHonoApp(): Hono;

  /**
   * The Hono fetch handler for use with Bun.serve() or testing.
   */
  readonly fetch: Hono['fetch'];
}

/**
 * NestBun Application
 *
 * Wraps the Hono app and provides lifecycle management, graceful shutdown,
 * and convenience methods for global middleware.
 *
 * @example
 * ```typescript
 * const app = await NestFactory.create(AppModule);
 *
 * app.useGlobalPipes(new ValidationPipe());
 * app.enableShutdownHooks();
 *
 * await app.listen(3000);
 * console.log(`Server running at ${app.getUrl()}`);
 * ```
 */
export class NestApplication implements INestApplication {
  private server: BunServer | null = null;
  private isShuttingDown = false;
  private shutdownHooksEnabled = false;
  private registeredSignals: string[] = [];
  /** Store our signal handler functions so we can remove only ours */
  private signalHandlers = new Map<string, () => void>();

  /** All provider instances that have been resolved (for lifecycle hooks) */
  private instances: unknown[] = [];

  /** The built Hono app (lazily created) */
  private honoApp: Hono | null = null;

  /** Flag to track if routes have been built */
  private routesBuilt = false;

  constructor(
    private readonly container: Container,
    private readonly router: Router
  ) {}

  /**
   * Build the Hono app if not already built.
   * This is called lazily when needed (at listen() or fetch access).
   */
  private ensureRoutesBuild(): Hono {
    if (!this.routesBuilt || !this.honoApp) {
      this.honoApp = this.router.build();
      this.routesBuilt = true;
    }
    return this.honoApp;
  }

  /**
   * The Hono fetch handler. Use this with Bun.serve() or for testing.
   *
   * @example
   * ```typescript
   * // Direct usage with Bun.serve
   * Bun.serve({ port: 3000, fetch: app.fetch });
   *
   * // Testing
   * const response = await app.fetch(new Request('http://localhost/api'));
   * ```
   */
  get fetch(): Hono['fetch'] {
    return this.ensureRoutesBuild().fetch;
  }

  /**
   * Set the list of resolved instances for lifecycle hook invocation.
   * Called by NestFactory after module loading.
   */
  setInstances(instances: unknown[]): void {
    this.instances = instances;
  }

  /**
   * Get all resolved instances.
   */
  getInstances(): unknown[] {
    return this.instances;
  }

  /**
   * Start the HTTP server.
   */
  async listen(port: number, hostname = '0.0.0.0'): Promise<void> {
    if (this.server) {
      throw new Error('Server is already running');
    }

    // Build routes now (this allows global middleware to be registered before listen)
    const honoApp = this.ensureRoutesBuild();

    this.server = Bun.serve({
      port,
      hostname,
      fetch: honoApp.fetch,
    });

    console.log(`Application running on http://${hostname}:${port}`);
  }

  /**
   * Get the URL the server is listening on.
   */
  getUrl(): string | undefined {
    if (!this.server) {
      return undefined;
    }
    return `http://${this.server.hostname}:${this.server.port}`;
  }

  /**
   * Gracefully shutdown the application.
   */
  async close(signal?: string): Promise<void> {
    if (this.isShuttingDown) {
      return;
    }
    this.isShuttingDown = true;

    console.log(`\nShutting down application${signal ? ` (${signal})` : ''}...`);

    try {
      // 1. Call BeforeApplicationShutdown hooks
      await this.callBeforeApplicationShutdown(signal);

      // 2. Call OnModuleDestroy hooks (reverse order)
      await this.callOnModuleDestroy();

      // 3. Stop the server (allow in-flight requests to complete)
      if (this.server) {
        await this.server.stop(false); // false = wait for pending requests to complete
        this.server = null;
      }

      // 4. Call OnApplicationShutdown hooks (reverse order)
      await this.callOnApplicationShutdown(signal);

      // 5. Cleanup signal handlers
      this.removeShutdownHooks();

      console.log('Application shutdown complete');
    } catch (error) {
      console.error('Error during shutdown:', error);
      throw error;
    }
  }

  /**
   * Enable shutdown hooks for graceful shutdown on SIGTERM/SIGINT.
   * When a signal is received, the application will:
   * 1. Call lifecycle hooks (BeforeApplicationShutdown, OnModuleDestroy, OnApplicationShutdown)
   * 2. Stop accepting new connections
   * 3. Wait for existing requests to complete
   * 4. Exit the process
   */
  enableShutdownHooks(signals: string[] = ['SIGTERM', 'SIGINT']): this {
    if (this.shutdownHooksEnabled) {
      return this;
    }

    this.shutdownHooksEnabled = true;
    this.registeredSignals = signals;

    for (const signal of signals) {
      // Create handler and store reference for later removal
      const handler = async () => {
        await this.close(signal);
        process.exit(0);
      };
      this.signalHandlers.set(signal, handler);
      process.on(signal, handler);
    }

    return this;
  }

  /**
   * Remove registered shutdown hooks.
   * Only removes our handlers, not handlers registered by other code.
   */
  private removeShutdownHooks(): void {
    for (const signal of this.registeredSignals) {
      const handler = this.signalHandlers.get(signal);
      if (handler) {
        process.removeListener(signal, handler);
      }
    }
    this.signalHandlers.clear();
    this.registeredSignals = [];
    this.shutdownHooksEnabled = false;
  }

  /**
   * Register global pipes.
   */
  useGlobalPipes(...pipes: PipeType[]): this {
    this.router.useGlobalPipes(...pipes);
    return this;
  }

  /**
   * Register global guards.
   */
  useGlobalGuards(...guards: GuardType[]): this {
    this.router.useGlobalGuards(...guards);
    return this;
  }

  /**
   * Register global interceptors.
   */
  useGlobalInterceptors(...interceptors: InterceptorType[]): this {
    this.router.useGlobalInterceptors(...interceptors);
    return this;
  }

  /**
   * Register global exception filters.
   */
  useGlobalFilters(...filters: FilterType[]): this {
    this.router.useGlobalFilters(...filters);
    return this;
  }

  /**
   * Resolve a provider from the container.
   */
  get<T>(token: Token<T>): T {
    return this.container.resolve(token);
  }

  /**
   * Get the underlying Hono app instance.
   * Note: This will build routes if not already built.
   */
  getHonoApp(): Hono {
    return this.ensureRoutesBuild();
  }

  /**
   * Get the container instance.
   */
  getContainer(): Container {
    return this.container;
  }

  /**
   * Get the router instance.
   */
  getRouter(): Router {
    return this.router;
  }

  // ==========================================================================
  // Lifecycle Hook Invocation
  // ==========================================================================

  /**
   * Call OnModuleInit hooks on all instances.
   * Called during application bootstrap.
   */
  async callOnModuleInit(): Promise<void> {
    for (const instance of this.instances) {
      if (hasOnModuleInit(instance)) {
        await instance.onModuleInit();
      }
    }
  }

  /**
   * Call OnApplicationBootstrap hooks on all instances.
   * Called after all modules have been initialized.
   */
  async callOnApplicationBootstrap(): Promise<void> {
    for (const instance of this.instances) {
      if (hasOnApplicationBootstrap(instance)) {
        await instance.onApplicationBootstrap();
      }
    }
  }

  /**
   * Call BeforeApplicationShutdown hooks on all instances (reverse order).
   */
  private async callBeforeApplicationShutdown(signal?: string): Promise<void> {
    const reversed = [...this.instances].reverse();
    for (const instance of reversed) {
      if (hasBeforeApplicationShutdown(instance)) {
        await instance.beforeApplicationShutdown(signal);
      }
    }
  }

  /**
   * Call OnModuleDestroy hooks on all instances (reverse order).
   */
  private async callOnModuleDestroy(): Promise<void> {
    const reversed = [...this.instances].reverse();
    for (const instance of reversed) {
      if (hasOnModuleDestroy(instance)) {
        await instance.onModuleDestroy();
      }
    }
  }

  /**
   * Call OnApplicationShutdown hooks on all instances (reverse order).
   */
  private async callOnApplicationShutdown(signal?: string): Promise<void> {
    const reversed = [...this.instances].reverse();
    for (const instance of reversed) {
      if (hasOnApplicationShutdown(instance)) {
        await instance.onApplicationShutdown(signal);
      }
    }
  }
}
