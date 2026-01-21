import 'reflect-metadata';
import { Scope } from '../constants';
import {
  getConstructorDependencies,
  getInjectMetadata,
  getScope,
  isInjectable,
} from './decorators';
import type { ProviderOptions, ProviderRegistration, Token, Type } from './types';
import { InjectionToken } from './types';

/**
 * Dependency Injection Container
 *
 * Manages the lifecycle of injectable services and resolves their dependencies.
 *
 * @example
 * ```typescript
 * const container = new Container();
 *
 * // Register providers
 * container.register(UserService);
 * container.register({ token: 'CONFIG', useValue: { port: 3000 } });
 *
 * // Resolve dependencies
 * const userService = container.resolve(UserService);
 * ```
 */
export class Container {
  private providers = new Map<Token, ProviderRegistration>();
  private resolutionStack = new Set<Token>();

  /**
   * Register a provider with the container.
   *
   * @param provider - Class constructor or provider options
   */
  register<T>(provider: Type<T> | ProviderOptions<T>): this {
    if (typeof provider === 'function') {
      // Class constructor passed directly
      this.registerClass(provider);
    } else {
      // Provider options object
      this.registerOptions(provider);
    }
    return this;
  }

  /**
   * Register a class constructor as a provider
   */
  private registerClass<T>(target: Type<T>): void {
    if (!isInjectable(target)) {
      console.warn(
        `Warning: ${target.name} is not decorated with @Injectable(). ` +
          `It will be registered but dependency resolution may not work correctly.`
      );
    }

    const scope = getScope(target);
    this.providers.set(target, {
      token: target,
      scope,
      useClass: target,
    });
  }

  /**
   * Register using provider options
   */
  private registerOptions<T>(options: ProviderOptions<T>): void {
    const token = options.token;
    if (!token) {
      throw new Error('Provider registration requires a token');
    }

    const registration: ProviderRegistration<T> = {
      token,
      scope: options.scope ?? Scope.SINGLETON,
    };

    if (options.useValue !== undefined) {
      registration.useValue = options.useValue;
      registration.instance = options.useValue;
    } else if (options.useFactory) {
      registration.useFactory = options.useFactory;
      registration.inject = options.inject;
    } else if (options.useExisting) {
      registration.useExisting = options.useExisting;
    } else if (typeof token === 'function') {
      registration.useClass = token as Type<T>;
    }

    this.providers.set(token, registration);
  }

  /**
   * Resolve a provider by its token.
   * Automatically resolves transitive dependencies.
   *
   * @param token - The token to resolve
   * @returns The resolved instance
   */
  resolve<T>(token: Token<T>): T {
    const registration = this.providers.get(token);

    if (!registration) {
      // Try to resolve unregistered class (auto-registration)
      if (typeof token === 'function') {
        this.register(token);
        return this.resolve(token);
      }

      // Try to resolve InjectionToken with default factory
      if (token instanceof InjectionToken && token.options?.factory) {
        this.register({
          token,
          useFactory: token.options.factory,
        });
        return this.resolve(token);
      }

      throw new Error(`No provider found for token: ${this.tokenToString(token)}`);
    }

    return this.resolveRegistration(registration) as T;
  }

  /**
   * Check if a provider is registered
   */
  has(token: Token): boolean {
    return this.providers.has(token);
  }

  /**
   * Get all registered tokens
   */
  getTokens(): Token[] {
    return Array.from(this.providers.keys());
  }

  /**
   * Clear all registrations and instances
   */
  clear(): void {
    this.providers.clear();
    this.resolutionStack.clear();
  }

  /**
   * Resolve a provider registration to an instance
   */
  private resolveRegistration<T>(registration: ProviderRegistration<T>): T {
    // Handle useValue - already resolved
    if (registration.useValue !== undefined) {
      return registration.useValue;
    }

    // Handle useExisting - resolve the aliased token
    if (registration.useExisting) {
      return this.resolve(registration.useExisting);
    }

    // For singletons, return cached instance if available
    if (registration.scope === Scope.SINGLETON && registration.instance !== undefined) {
      return registration.instance;
    }

    // Circular dependency detection
    if (this.resolutionStack.has(registration.token)) {
      const chain = [...this.resolutionStack, registration.token]
        .map((t) => this.tokenToString(t))
        .join(' -> ');
      throw new Error(`Circular dependency detected: ${chain}`);
    }

    this.resolutionStack.add(registration.token);

    try {
      let instance: T;

      if (registration.useFactory) {
        // Factory provider
        instance = this.resolveFactory(registration);
      } else if (registration.useClass) {
        // Class provider
        instance = this.resolveClass(registration.useClass);
      } else {
        throw new Error(
          `Invalid provider registration for: ${this.tokenToString(registration.token)}`
        );
      }

      // Cache singleton instances
      if (registration.scope === Scope.SINGLETON) {
        registration.instance = instance;
      }

      return instance;
    } finally {
      this.resolutionStack.delete(registration.token);
    }
  }

  /**
   * Resolve a class by instantiating it with its dependencies
   */
  private resolveClass<T>(target: Type<T>): T {
    // Get constructor parameter types from TypeScript metadata
    const paramTypes = getConstructorDependencies(target);

    // Get explicit @Inject overrides
    const injectMetadata = getInjectMetadata(target);
    const injectMap = new Map(injectMetadata.map((m) => [m.index, m.token]));

    // Resolve each dependency
    const dependencies = paramTypes.map((paramType, index) => {
      // Use explicit @Inject token if provided, otherwise use the type
      const token = injectMap.get(index) ?? paramType;

      if (!token || token === Object) {
        throw new Error(
          `Cannot resolve dependency at index ${index} for ${target.name}. ` +
            `Parameter type is undefined or Object. ` +
            `Use @Inject() to specify the token explicitly.`
        );
      }

      return this.resolve(token as Token);
    });

    // Instantiate with resolved dependencies
    return new target(...dependencies);
  }

  /**
   * Resolve a factory provider
   */
  private resolveFactory<T>(registration: ProviderRegistration<T>): T {
    if (!registration.useFactory) {
      throw new Error('Factory function is missing');
    }

    // Resolve factory dependencies
    const dependencies = (registration.inject || []).map((token) => this.resolve(token));

    // Call factory with resolved dependencies
    const result = registration.useFactory(...dependencies);

    // Handle async factories (though typically should be avoided in sync context)
    if (result instanceof Promise) {
      throw new Error(
        `Async factory for ${this.tokenToString(registration.token)} returned a Promise. ` +
          `Use resolveAsync() for async providers.`
      );
    }

    return result;
  }

  /**
   * Resolve a provider asynchronously (for async factories)
   */
  async resolveAsync<T>(token: Token<T>): Promise<T> {
    const registration = this.providers.get(token);

    if (!registration) {
      if (typeof token === 'function') {
        this.register(token);
        return this.resolveAsync(token);
      }
      throw new Error(`No provider found for token: ${this.tokenToString(token)}`);
    }

    // Handle useFactory that returns a Promise
    if (registration.useFactory) {
      if (registration.scope === Scope.SINGLETON && registration.instance !== undefined) {
        return registration.instance as T;
      }

      const dependencies = await Promise.all(
        (registration.inject || []).map((t) => this.resolveAsync(t))
      );

      const instance = await registration.useFactory(...dependencies);

      if (registration.scope === Scope.SINGLETON) {
        registration.instance = instance as T;
      }

      return instance as T;
    }

    return this.resolve(token);
  }

  /**
   * Convert token to string for error messages
   */
  private tokenToString(token: Token): string {
    if (token instanceof InjectionToken) {
      return token.toString();
    }
    if (typeof token === 'function') {
      return token.name;
    }
    if (typeof token === 'symbol') {
      return token.toString();
    }
    return String(token);
  }
}
