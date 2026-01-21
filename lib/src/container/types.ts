import type { Scope } from '../constants';

/**
 * Constructor type for classes that can be instantiated
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type Type<T = any> = new (...args: any[]) => T;

/**
 * Options for creating an InjectionToken
 */
export interface InjectionTokenOptions<T> {
  /** Factory function to create a default value */
  factory?: () => T;
}

/**
 * A token that can be used for dependency injection.
 * Use this when injecting interfaces, primitives, or any type that
 * doesn't have a runtime class representation.
 *
 * @example
 * ```typescript
 * // For an interface
 * interface DatabaseConnection {
 *   query(sql: string): Promise<unknown[]>;
 * }
 * const DB_CONNECTION = new InjectionToken<DatabaseConnection>('DB_CONNECTION');
 *
 * // With default factory
 * const CONFIG = new InjectionToken<AppConfig>('CONFIG', {
 *   factory: () => ({ port: 3000, host: 'localhost' })
 * });
 *
 * // Usage with @Inject
 * @Injectable()
 * class UserService {
 *   constructor(@Inject(DB_CONNECTION) private db: DatabaseConnection) {}
 * }
 * ```
 */
export class InjectionToken<T> {
  /**
   * @param description A description of the token, used for debugging
   * @param options Optional configuration including a default factory
   */
  constructor(
    private readonly description: string,
    public readonly options?: InjectionTokenOptions<T>
  ) {}

  /**
   * Returns a string representation for debugging
   */
  toString(): string {
    return `InjectionToken(${this.description})`;
  }
}

/**
 * Token used to identify a provider in the container.
 * Can be a class constructor, InjectionToken, string, or symbol.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type Token<T = any> = Type<T> | InjectionToken<T> | string | symbol;

/**
 * Options for @Injectable decorator
 */
export interface InjectableOptions {
  /** Scope of the provider */
  scope?: Scope;
}

/**
 * Metadata stored for @Inject decorator
 */
export interface InjectMetadata {
  /** Parameter index in constructor */
  index: number;
  /** Token to inject */
  token: Token;
}

/**
 * Provider registration options
 */
export interface ProviderOptions<T = unknown> {
  /** Token to register the provider under */
  token?: Token<T>;
  /** Scope of the provider */
  scope?: Scope;
  /** Use an existing value instead of instantiating */
  useValue?: T;
  /** Use a factory function to create the instance */
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  useFactory?: (...args: any[]) => T | Promise<T>;
  /** Dependencies to inject into the factory */
  inject?: Token[];
  /** Use another token to resolve */
  useExisting?: Token<T>;
}

/**
 * Internal provider registration stored in container
 */
export interface ProviderRegistration<T = unknown> {
  token: Token<T>;
  scope: Scope;
  instance?: T;
  useValue?: T;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  useFactory?: (...args: any[]) => T | Promise<T>;
  useClass?: Type<T>;
  inject?: Token[];
  useExisting?: Token<T>;
}
