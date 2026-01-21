import { beforeEach, describe, expect, test } from 'bun:test';
import 'reflect-metadata';
import { Scope } from '../constants';
import { Container } from './container';
import { Inject, Injectable } from './decorators';
import { InjectionToken } from './types';

describe('Container', () => {
  let container: Container;

  beforeEach(() => {
    container = new Container();
  });

  describe('register and resolve', () => {
    test('should register and resolve a simple class', () => {
      @Injectable()
      class SimpleService {
        getValue() {
          return 'hello';
        }
      }

      container.register(SimpleService);
      const instance = container.resolve(SimpleService);

      expect(instance).toBeInstanceOf(SimpleService);
      expect(instance.getValue()).toBe('hello');
    });

    test('should resolve dependencies automatically', () => {
      @Injectable()
      class Logger {
        log(msg: string) {
          return msg;
        }
      }

      @Injectable()
      class UserService {
        constructor(public logger: Logger) {}
      }

      container.register(Logger);
      container.register(UserService);

      const userService = container.resolve(UserService);

      expect(userService).toBeInstanceOf(UserService);
      expect(userService.logger).toBeInstanceOf(Logger);
    });

    test('should resolve transitive dependencies', () => {
      @Injectable()
      class A {
        name = 'A';
      }

      @Injectable()
      class B {
        constructor(public a: A) {}
      }

      @Injectable()
      class C {
        constructor(public b: B) {}
      }

      container.register(A);
      container.register(B);
      container.register(C);

      const c = container.resolve(C);

      expect(c.b.a.name).toBe('A');
    });
  });

  describe('singleton scope', () => {
    test('should return same instance for singleton scope (default)', () => {
      @Injectable()
      class SingletonService {}

      container.register(SingletonService);

      const instance1 = container.resolve(SingletonService);
      const instance2 = container.resolve(SingletonService);

      expect(instance1).toBe(instance2);
    });
  });

  describe('transient scope', () => {
    test('should return new instance for transient scope', () => {
      @Injectable({ scope: Scope.TRANSIENT })
      class TransientService {}

      container.register(TransientService);

      const instance1 = container.resolve(TransientService);
      const instance2 = container.resolve(TransientService);

      expect(instance1).not.toBe(instance2);
    });
  });

  describe('@Inject decorator', () => {
    test('should use explicit token from @Inject', () => {
      const TOKEN = 'MY_TOKEN';

      @Injectable()
      class Consumer {
        constructor(@Inject(TOKEN) public value: string) {}
      }

      container.register({ token: TOKEN, useValue: 'injected value' });
      container.register(Consumer);

      const consumer = container.resolve(Consumer);

      expect(consumer.value).toBe('injected value');
    });

    test('should override type-based resolution with @Inject', () => {
      @Injectable()
      class DefaultLogger {
        name = 'default';
      }

      @Injectable()
      class CustomLogger {
        name = 'custom';
      }

      @Injectable()
      class Service {
        constructor(@Inject(CustomLogger) public logger: DefaultLogger) {}
      }

      container.register(DefaultLogger);
      container.register(CustomLogger);
      container.register(Service);

      const service = container.resolve(Service);

      expect(service.logger.name).toBe('custom');
    });
  });

  describe('value providers', () => {
    test('should resolve useValue provider', () => {
      const config = { port: 3000, host: 'localhost' };

      container.register({ token: 'CONFIG', useValue: config });

      const resolved = container.resolve('CONFIG');

      expect(resolved).toBe(config);
    });
  });

  describe('factory providers', () => {
    test('should resolve useFactory provider', () => {
      container.register({
        token: 'RANDOM',
        useFactory: () => Math.random(),
        scope: Scope.TRANSIENT,
      });

      const value1 = container.resolve<number>('RANDOM');
      const value2 = container.resolve<number>('RANDOM');

      expect(typeof value1).toBe('number');
      expect(value1).not.toBe(value2); // transient
    });

    test('should inject dependencies into factory', () => {
      @Injectable()
      class Config {
        prefix = '[LOG]';
      }

      container.register(Config);
      container.register({
        token: 'LOGGER',
        useFactory: (config: Config) => ({
          log: (msg: string) => `${config.prefix} ${msg}`,
        }),
        inject: [Config],
      });

      const logger = container.resolve<{ log: (msg: string) => string }>('LOGGER');

      expect(logger.log('hello')).toBe('[LOG] hello');
    });
  });

  describe('useExisting (aliases)', () => {
    test('should resolve alias to original token', () => {
      @Injectable()
      class RealService {
        name = 'real';
      }

      container.register(RealService);
      container.register({ token: 'ALIAS', useExisting: RealService });

      const fromAlias = container.resolve('ALIAS');
      const fromReal = container.resolve(RealService);

      expect(fromAlias).toBe(fromReal);
    });
  });

  describe('error handling', () => {
    test('should throw on circular dependency', () => {
      // Create a circular dependency through a factory
      // (Direct class circular refs fail at decoration time due to JS hoisting)
      container.register({
        token: 'CircularA',
        useFactory: (b: unknown) => ({ name: 'A', dep: b }),
        inject: ['CircularB'],
      });

      container.register({
        token: 'CircularB',
        useFactory: (a: unknown) => ({ name: 'B', dep: a }),
        inject: ['CircularA'],
      });

      expect(() => container.resolve('CircularA')).toThrow(/Circular dependency/);
    });

    test('should throw on missing provider', () => {
      expect(() => container.resolve('MISSING')).toThrow(/No provider found/);
    });
  });

  describe('auto-registration', () => {
    test('should auto-register unregistered injectable class', () => {
      @Injectable()
      class AutoService {
        getValue() {
          return 42;
        }
      }

      // Not explicitly registered
      const instance = container.resolve(AutoService);

      expect(instance.getValue()).toBe(42);
    });
  });

  describe('InjectionToken', () => {
    test('should create unique tokens with same description', () => {
      const token1 = new InjectionToken<string>('CONFIG');
      const token2 = new InjectionToken<string>('CONFIG');

      expect(token1).not.toBe(token2);
    });

    test('should have readable toString()', () => {
      const token = new InjectionToken<string>('DATABASE_URL');

      expect(token.toString()).toBe('InjectionToken(DATABASE_URL)');
    });

    test('should resolve InjectionToken with explicit registration', () => {
      interface AppConfig {
        port: number;
        host: string;
      }

      const CONFIG = new InjectionToken<AppConfig>('CONFIG');

      container.register({
        token: CONFIG,
        useValue: { port: 3000, host: 'localhost' },
      });

      const config = container.resolve(CONFIG);

      expect(config.port).toBe(3000);
      expect(config.host).toBe('localhost');
    });

    test('should resolve InjectionToken with default factory', () => {
      interface AppConfig {
        port: number;
        host: string;
      }

      const CONFIG = new InjectionToken<AppConfig>('CONFIG', {
        factory: () => ({ port: 8080, host: '0.0.0.0' }),
      });

      // Not explicitly registered - should use default factory
      const config = container.resolve(CONFIG);

      expect(config.port).toBe(8080);
      expect(config.host).toBe('0.0.0.0');
    });

    test('should use explicit registration over default factory', () => {
      const CONFIG = new InjectionToken<{ value: string }>('CONFIG', {
        factory: () => ({ value: 'default' }),
      });

      container.register({
        token: CONFIG,
        useValue: { value: 'explicit' },
      });

      const config = container.resolve(CONFIG);

      expect(config.value).toBe('explicit');
    });

    test('should work with @Inject decorator', () => {
      interface Logger {
        log(msg: string): void;
      }

      const LOGGER = new InjectionToken<Logger>('LOGGER');

      @Injectable()
      class UserService {
        constructor(@Inject(LOGGER) public logger: Logger) {}
      }

      const mockLogger: Logger = { log: (msg: string) => console.log(msg) };

      container.register({ token: LOGGER, useValue: mockLogger });
      container.register(UserService);

      const service = container.resolve(UserService);

      expect(service.logger).toBe(mockLogger);
    });

    test('should throw meaningful error for unregistered InjectionToken without factory', () => {
      const TOKEN = new InjectionToken<string>('MISSING_TOKEN');

      expect(() => container.resolve(TOKEN)).toThrow(/InjectionToken\(MISSING_TOKEN\)/);
    });
  });
});
