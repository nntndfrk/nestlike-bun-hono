import type { InjectionToken, ProviderOptions, Type } from '../container';

/**
 * Options for @Module() decorator
 */
export interface ModuleOptions {
  /**
   * Providers to register in this module's scope.
   * Can be classes decorated with @Injectable() or provider option objects.
   */
  providers?: Array<Type | ProviderOptions>;

  /**
   * Controllers to register with the router.
   * Must be classes decorated with @Controller().
   */
  controllers?: Type[];

  /**
   * Other modules to import.
   * Exported providers from imported modules become available in this module.
   */
  imports?: Type[];

  /**
   * Providers to export from this module.
   * Exported providers become available to modules that import this module.
   */
  exports?: Array<Type | InjectionToken<unknown>>;
}

/**
 * Normalized module metadata (with default empty arrays)
 */
export interface ModuleMetadata {
  /** Providers registered in this module */
  providers: Array<Type | ProviderOptions>;
  /** Controllers registered in this module */
  controllers: Type[];
  /** Imported modules */
  imports: Type[];
  /** Exported providers */
  exports: Array<Type | InjectionToken<unknown>>;
}
