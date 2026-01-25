import type { Container, InjectionToken, ProviderOptions, Token, Type } from '../container';
import type { Router } from '../http';
import { getModuleMetadata, isModule } from './decorators';

/**
 * ModuleLoader processes the module tree and registers providers/controllers.
 *
 * It handles:
 * - Recursive module imports (depth-first)
 * - Circular module dependency detection
 * - Provider registration to Container
 * - Export tracking for cross-module access
 * - Controller collection for Router registration
 * - Instance tracking for lifecycle hooks
 */
export class ModuleLoader {
  /** Set of processed modules (to prevent duplicate processing) */
  private processedModules = new Set<Type>();

  /** Stack for detecting circular module dependencies */
  private processingStack = new Set<Type>();

  /** All collected controllers from all modules */
  private collectedControllers: Type[] = [];

  /** All registered provider tokens (in registration order) */
  private registeredProviders: Token[] = [];

  /** Cache for module exports (prevents rebuilding on each access) */
  private moduleExportsCache = new Map<Type, Set<Token>>();

  constructor(
    private container: Container,
    private router: Router
  ) {}

  /**
   * Load the root module and all its imports recursively.
   * Registers all providers and controllers.
   *
   * @param rootModule - The root module class to load
   */
  load(rootModule: Type): void {
    this.processModule(rootModule);

    // Register all collected controllers with the router
    for (const controller of this.collectedControllers) {
      this.router.registerController(controller);
    }
  }

  /**
   * Process a single module and its imports recursively.
   *
   * @param moduleClass - The module class to process
   * @returns Set of exported tokens from this module
   */
  private processModule(moduleClass: Type): Set<Token> {
    // Skip if already processed - return cached exports
    if (this.processedModules.has(moduleClass)) {
      return this.moduleExportsCache.get(moduleClass) ?? new Set();
    }

    // Check for circular module dependency
    if (this.processingStack.has(moduleClass)) {
      const chain = [...this.processingStack, moduleClass].map((m) => m.name).join(' -> ');
      throw new Error(`Circular module dependency detected: ${chain}`);
    }

    // Validate module
    if (!isModule(moduleClass)) {
      throw new Error(`${moduleClass.name} is not a module. Add @Module() decorator to the class.`);
    }

    const metadata = getModuleMetadata(moduleClass);
    if (!metadata) {
      throw new Error(`Failed to get module metadata for ${moduleClass.name}`);
    }

    // Add to processing stack (for circular detection)
    this.processingStack.add(moduleClass);

    try {
      // Collect exported providers from imported modules
      const importedProviders = new Set<Token>();

      for (const importedModule of metadata.imports) {
        const exportedTokens = this.processModule(importedModule);
        for (const token of exportedTokens) {
          importedProviders.add(token);
        }
      }

      // Register local providers
      for (const provider of metadata.providers) {
        this.registerProvider(provider);
      }

      // Register imported providers (make them available in this module's scope)
      // Note: They are already registered in container, this just ensures availability
      // The Container handles singleton instances, so no duplication occurs

      // Collect controllers
      for (const controller of metadata.controllers) {
        this.collectedControllers.push(controller);
      }

      // Mark as processed
      this.processedModules.add(moduleClass);

      // Build and cache this module's exports
      const exports = this.buildExportSet(metadata.exports, metadata.providers, importedProviders);
      this.moduleExportsCache.set(moduleClass, exports);

      return exports;
    } finally {
      // Remove from processing stack
      this.processingStack.delete(moduleClass);
    }
  }

  /**
   * Register a provider with the container and track it for lifecycle hooks
   */
  private registerProvider(provider: Type | ProviderOptions): void {
    if (typeof provider === 'function') {
      // Class provider - only register if not already registered
      if (!this.container.has(provider)) {
        this.container.register(provider);
        this.registeredProviders.push(provider);
      }
    } else {
      // Provider options - check by token to prevent duplicates
      const token = provider.token;
      if (token && !this.container.has(token)) {
        this.container.register(provider);
        this.registeredProviders.push(token);
      } else if (!token) {
        // Fallback for edge cases - register if we can't determine token
        // This handles useValue/useFactory providers without explicit token
        this.container.register(provider);
      }
    }
  }

  /**
   * Build a set of exported tokens from this module
   */
  private buildExportSet(
    exports: Array<Type | InjectionToken<unknown>>,
    providers: Array<Type | ProviderOptions>,
    importedProviders: Set<Token> = new Set()
  ): Set<Token> {
    const exportSet = new Set<Token>();

    for (const exported of exports) {
      // Check if exported item is a local provider
      const isLocalProvider = providers.some((p) => {
        if (typeof p === 'function') {
          return p === exported;
        }
        return p.token === exported;
      });

      // Check if exported item is available from imports (re-export)
      const isImportedProvider = importedProviders.has(exported as Token);

      if (!isLocalProvider && !isImportedProvider) {
        // biome-ignore lint/complexity/noBannedTypes: Type narrowing for error message
        const name = (exported as Function).name ?? String(exported);
        console.warn(
          `Warning: Exporting '${name}' which is neither a local provider nor imported from another module.`
        );
      }

      exportSet.add(exported as Token);
    }

    return exportSet;
  }

  /**
   * Get all collected controllers (for debugging/inspection)
   */
  getControllers(): Type[] {
    return [...this.collectedControllers];
  }

  /**
   * Get all processed modules (for debugging/inspection)
   */
  getProcessedModules(): Type[] {
    return [...this.processedModules];
  }

  /**
   * Get all registered provider tokens (in registration order)
   */
  getRegisteredProviders(): Token[] {
    return [...this.registeredProviders];
  }

  /**
   * Resolve and return all provider instances.
   * Used for invoking lifecycle hooks.
   *
   * Instances are resolved in registration order, which follows
   * the depth-first module loading order.
   */
  resolveAllInstances(): unknown[] {
    const instances: unknown[] = [];

    // Resolve providers in registration order
    for (const token of this.registeredProviders) {
      try {
        const instance = this.container.resolve(token);
        instances.push(instance);
      } catch {
        // Skip tokens that can't be resolved (e.g., factory providers with missing deps)
        // This shouldn't happen in a properly configured app
      }
    }

    // Also resolve controllers (they're not in providers but need lifecycle hooks)
    for (const controller of this.collectedControllers) {
      try {
        const instance = this.container.resolve(controller);
        // Avoid duplicates (controller might also be in providers)
        if (!instances.includes(instance)) {
          instances.push(instance);
        }
      } catch {
        // Skip controllers that can't be resolved
      }
    }

    return instances;
  }
}
