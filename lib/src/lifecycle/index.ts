/**
 * Lifecycle hook interfaces for NestBun application.
 *
 * These interfaces define methods that are called at specific points
 * during the application lifecycle.
 *
 * @example
 * ```typescript
 * @Injectable()
 * class DatabaseService implements OnModuleInit, OnApplicationShutdown {
 *   async onModuleInit() {
 *     await this.connect();
 *   }
 *
 *   async onApplicationShutdown(signal?: string) {
 *     await this.disconnect();
 *   }
 * }
 * ```
 */

/**
 * Interface defining the `onModuleInit` hook.
 *
 * Called once the host module's dependencies have been resolved.
 * Use this hook to perform initialization logic that depends on
 * injected dependencies being available.
 *
 * @example
 * ```typescript
 * @Injectable()
 * class ConfigService implements OnModuleInit {
 *   onModuleInit() {
 *     console.log('ConfigService initialized');
 *   }
 * }
 * ```
 */
export interface OnModuleInit {
  /**
   * Called once the host module has been initialized.
   * Can return a Promise to perform async initialization.
   */
  onModuleInit(): void | Promise<void>;
}

/**
 * Interface defining the `onApplicationBootstrap` hook.
 *
 * Called once all modules have been initialized, but before
 * the application starts listening for connections.
 *
 * @example
 * ```typescript
 * @Injectable()
 * class CacheService implements OnApplicationBootstrap {
 *   async onApplicationBootstrap() {
 *     await this.warmUpCache();
 *   }
 * }
 * ```
 */
export interface OnApplicationBootstrap {
  /**
   * Called once all modules have been initialized.
   * Can return a Promise to perform async bootstrap logic.
   */
  onApplicationBootstrap(): void | Promise<void>;
}

/**
 * Interface defining the `onModuleDestroy` hook.
 *
 * Called when the application is shutting down, before connections
 * are closed. Use this to clean up module-specific resources.
 *
 * @example
 * ```typescript
 * @Injectable()
 * class QueueService implements OnModuleDestroy {
 *   async onModuleDestroy() {
 *     await this.drainQueue();
 *   }
 * }
 * ```
 */
export interface OnModuleDestroy {
  /**
   * Called when the module is being destroyed.
   * Can return a Promise to perform async cleanup.
   */
  onModuleDestroy(): void | Promise<void>;
}

/**
 * Interface defining the `onApplicationShutdown` hook.
 *
 * Called after all `onModuleDestroy` hooks have completed and
 * the server has stopped accepting new connections.
 *
 * @example
 * ```typescript
 * @Injectable()
 * class DatabaseService implements OnApplicationShutdown {
 *   async onApplicationShutdown(signal?: string) {
 *     console.log(`Shutting down due to ${signal}`);
 *     await this.pool.end();
 *   }
 * }
 * ```
 */
export interface OnApplicationShutdown {
  /**
   * Called after all modules have been destroyed.
   * @param signal - The system signal that triggered the shutdown (e.g., 'SIGTERM')
   */
  onApplicationShutdown(signal?: string): void | Promise<void>;
}

/**
 * Interface defining the optional `beforeApplicationShutdown` hook.
 *
 * Called after receiving a shutdown signal but before `onModuleDestroy`.
 * Useful for completing in-flight requests or other pre-shutdown tasks.
 *
 * @example
 * ```typescript
 * @Injectable()
 * class RequestTracker implements BeforeApplicationShutdown {
 *   async beforeApplicationShutdown(signal?: string) {
 *     await this.waitForPendingRequests();
 *   }
 * }
 * ```
 */
export interface BeforeApplicationShutdown {
  /**
   * Called before the application begins shutdown sequence.
   * @param signal - The system signal that triggered the shutdown (e.g., 'SIGTERM')
   */
  beforeApplicationShutdown(signal?: string): void | Promise<void>;
}

// =============================================================================
// Type Guards
// =============================================================================

/**
 * Check if an instance implements OnModuleInit
 */
export function hasOnModuleInit(instance: unknown): instance is OnModuleInit {
  return (
    instance !== null &&
    typeof instance === 'object' &&
    typeof (instance as OnModuleInit).onModuleInit === 'function'
  );
}

/**
 * Check if an instance implements OnApplicationBootstrap
 */
export function hasOnApplicationBootstrap(instance: unknown): instance is OnApplicationBootstrap {
  return (
    instance !== null &&
    typeof instance === 'object' &&
    typeof (instance as OnApplicationBootstrap).onApplicationBootstrap === 'function'
  );
}

/**
 * Check if an instance implements OnModuleDestroy
 */
export function hasOnModuleDestroy(instance: unknown): instance is OnModuleDestroy {
  return (
    instance !== null &&
    typeof instance === 'object' &&
    typeof (instance as OnModuleDestroy).onModuleDestroy === 'function'
  );
}

/**
 * Check if an instance implements BeforeApplicationShutdown
 */
export function hasBeforeApplicationShutdown(
  instance: unknown
): instance is BeforeApplicationShutdown {
  return (
    instance !== null &&
    typeof instance === 'object' &&
    typeof (instance as BeforeApplicationShutdown).beforeApplicationShutdown === 'function'
  );
}

/**
 * Check if an instance implements OnApplicationShutdown
 */
export function hasOnApplicationShutdown(instance: unknown): instance is OnApplicationShutdown {
  return (
    instance !== null &&
    typeof instance === 'object' &&
    typeof (instance as OnApplicationShutdown).onApplicationShutdown === 'function'
  );
}
