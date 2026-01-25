import { describe, expect, test } from 'bun:test';
import 'reflect-metadata';
import { Injectable } from '../container';
import { NestFactory } from '../factory';
import { Controller, Get } from '../http';
import { Module } from '../module/decorators';
import type {
  BeforeApplicationShutdown,
  OnApplicationBootstrap,
  OnApplicationShutdown,
  OnModuleDestroy,
  OnModuleInit,
} from './index';
import {
  hasBeforeApplicationShutdown,
  hasOnApplicationBootstrap,
  hasOnApplicationShutdown,
  hasOnModuleDestroy,
  hasOnModuleInit,
} from './index';

describe('Lifecycle Hooks', () => {
  describe('Type Guards', () => {
    test('hasOnModuleInit returns true for class implementing OnModuleInit', () => {
      class TestService implements OnModuleInit {
        onModuleInit() {}
      }
      const instance = new TestService();
      expect(hasOnModuleInit(instance)).toBe(true);
    });

    test('hasOnModuleInit returns false for class without onModuleInit', () => {
      class TestService {}
      const instance = new TestService();
      expect(hasOnModuleInit(instance)).toBe(false);
    });

    test('hasOnModuleInit returns false for null', () => {
      expect(hasOnModuleInit(null)).toBe(false);
    });

    test('hasOnModuleInit returns false for undefined', () => {
      expect(hasOnModuleInit(undefined)).toBe(false);
    });

    test('hasOnApplicationBootstrap returns true for implementing class', () => {
      class TestService implements OnApplicationBootstrap {
        onApplicationBootstrap() {}
      }
      const instance = new TestService();
      expect(hasOnApplicationBootstrap(instance)).toBe(true);
    });

    test('hasOnModuleDestroy returns true for implementing class', () => {
      class TestService implements OnModuleDestroy {
        onModuleDestroy() {}
      }
      const instance = new TestService();
      expect(hasOnModuleDestroy(instance)).toBe(true);
    });

    test('hasOnApplicationShutdown returns true for implementing class', () => {
      class TestService implements OnApplicationShutdown {
        onApplicationShutdown(_signal?: string) {}
      }
      const instance = new TestService();
      expect(hasOnApplicationShutdown(instance)).toBe(true);
    });

    test('hasBeforeApplicationShutdown returns true for implementing class', () => {
      class TestService implements BeforeApplicationShutdown {
        beforeApplicationShutdown(_signal?: string) {}
      }
      const instance = new TestService();
      expect(hasBeforeApplicationShutdown(instance)).toBe(true);
    });
  });

  describe('Hook Execution Order', () => {
    test('OnModuleInit is called during NestFactory.create()', async () => {
      const calls: string[] = [];

      @Injectable()
      class TestService implements OnModuleInit {
        onModuleInit() {
          calls.push('TestService.onModuleInit');
        }
      }

      @Controller('/test')
      @Injectable()
      class TestController {
        constructor(private _service: TestService) {}

        @Get()
        get() {
          return 'ok';
        }
      }

      @Module({
        providers: [TestService],
        controllers: [TestController],
      })
      class TestModule {}

      await NestFactory.create(TestModule);

      expect(calls).toContain('TestService.onModuleInit');
    });

    test('OnApplicationBootstrap is called after OnModuleInit', async () => {
      const calls: string[] = [];

      @Injectable()
      class TestService implements OnModuleInit, OnApplicationBootstrap {
        onModuleInit() {
          calls.push('onModuleInit');
        }
        onApplicationBootstrap() {
          calls.push('onApplicationBootstrap');
        }
      }

      @Controller('/test')
      @Injectable()
      class TestController {
        constructor(private _service: TestService) {}

        @Get()
        get() {
          return 'ok';
        }
      }

      @Module({
        providers: [TestService],
        controllers: [TestController],
      })
      class TestModule {}

      await NestFactory.create(TestModule);

      expect(calls).toEqual(['onModuleInit', 'onApplicationBootstrap']);
    });

    test('async OnModuleInit is awaited', async () => {
      const calls: string[] = [];

      @Injectable()
      class AsyncService implements OnModuleInit {
        async onModuleInit() {
          await new Promise((resolve) => setTimeout(resolve, 10));
          calls.push('asyncOnModuleInit');
        }
      }

      @Injectable()
      class DependentService implements OnModuleInit {
        constructor(private _asyncService: AsyncService) {}
        onModuleInit() {
          calls.push('dependentOnModuleInit');
        }
      }

      @Controller('/test')
      @Injectable()
      class TestController {
        constructor(private _service: DependentService) {}

        @Get()
        get() {
          return 'ok';
        }
      }

      @Module({
        providers: [AsyncService, DependentService],
        controllers: [TestController],
      })
      class TestModule {}

      await NestFactory.create(TestModule);

      // AsyncService registered first, so its hook runs first
      expect(calls[0]).toBe('asyncOnModuleInit');
      expect(calls).toContain('dependentOnModuleInit');
    });

    test('hooks are called in registration order', async () => {
      const calls: string[] = [];

      @Injectable()
      class ServiceA implements OnModuleInit {
        onModuleInit() {
          calls.push('ServiceA');
        }
      }

      @Injectable()
      class ServiceB implements OnModuleInit {
        constructor(private _serviceA: ServiceA) {}
        onModuleInit() {
          calls.push('ServiceB');
        }
      }

      @Injectable()
      class ServiceC implements OnModuleInit {
        constructor(private _serviceB: ServiceB) {}
        onModuleInit() {
          calls.push('ServiceC');
        }
      }

      @Controller('/test')
      @Injectable()
      class TestController {
        constructor(private _serviceC: ServiceC) {}

        @Get()
        get() {
          return 'ok';
        }
      }

      @Module({
        providers: [ServiceA, ServiceB, ServiceC],
        controllers: [TestController],
      })
      class TestModule {}

      await NestFactory.create(TestModule);

      // Hooks should be called in registration order
      expect(calls).toEqual(['ServiceA', 'ServiceB', 'ServiceC']);
    });
  });

  describe('Shutdown Hooks', () => {
    test('OnModuleDestroy is called in reverse order during close()', async () => {
      const calls: string[] = [];

      @Injectable()
      class ServiceA implements OnModuleDestroy {
        onModuleDestroy() {
          calls.push('ServiceA.onModuleDestroy');
        }
      }

      @Injectable()
      class ServiceB implements OnModuleDestroy {
        constructor(private _serviceA: ServiceA) {}
        onModuleDestroy() {
          calls.push('ServiceB.onModuleDestroy');
        }
      }

      @Controller('/test')
      @Injectable()
      class TestController {
        constructor(private _serviceB: ServiceB) {}

        @Get()
        get() {
          return 'ok';
        }
      }

      @Module({
        providers: [ServiceA, ServiceB],
        controllers: [TestController],
      })
      class TestModule {}

      const app = await NestFactory.create(TestModule);
      await app.close();

      // Shutdown hooks should be called in reverse order
      expect(calls[0]).toBe('ServiceB.onModuleDestroy');
      expect(calls[1]).toBe('ServiceA.onModuleDestroy');
    });

    test('OnApplicationShutdown is called after OnModuleDestroy', async () => {
      const calls: string[] = [];

      @Injectable()
      class TestService implements OnModuleDestroy, OnApplicationShutdown {
        onModuleDestroy() {
          calls.push('onModuleDestroy');
        }
        onApplicationShutdown(signal?: string) {
          calls.push(`onApplicationShutdown:${signal}`);
        }
      }

      @Controller('/test')
      @Injectable()
      class TestController {
        constructor(private _service: TestService) {}

        @Get()
        get() {
          return 'ok';
        }
      }

      @Module({
        providers: [TestService],
        controllers: [TestController],
      })
      class TestModule {}

      const app = await NestFactory.create(TestModule);
      await app.close('SIGTERM');

      expect(calls).toEqual(['onModuleDestroy', 'onApplicationShutdown:SIGTERM']);
    });

    test('BeforeApplicationShutdown is called before OnModuleDestroy', async () => {
      const calls: string[] = [];

      @Injectable()
      class TestService implements BeforeApplicationShutdown, OnModuleDestroy {
        beforeApplicationShutdown(signal?: string) {
          calls.push(`beforeApplicationShutdown:${signal}`);
        }
        onModuleDestroy() {
          calls.push('onModuleDestroy');
        }
      }

      @Controller('/test')
      @Injectable()
      class TestController {
        constructor(private _service: TestService) {}

        @Get()
        get() {
          return 'ok';
        }
      }

      @Module({
        providers: [TestService],
        controllers: [TestController],
      })
      class TestModule {}

      const app = await NestFactory.create(TestModule);
      await app.close('SIGINT');

      expect(calls).toEqual(['beforeApplicationShutdown:SIGINT', 'onModuleDestroy']);
    });

    test('close() can be called multiple times without error', async () => {
      @Injectable()
      class TestService implements OnModuleDestroy {
        destroyCount = 0;
        onModuleDestroy() {
          this.destroyCount++;
        }
      }

      @Controller('/test')
      @Injectable()
      class TestController {
        constructor(private _service: TestService) {}

        @Get()
        get() {
          return 'ok';
        }
      }

      @Module({
        providers: [TestService],
        controllers: [TestController],
      })
      class TestModule {}

      const app = await NestFactory.create(TestModule);
      await app.close();
      await app.close(); // Second call should be a no-op

      const service = app.get(TestService);
      expect(service.destroyCount).toBe(1);
    });
  });

  describe('Module Hierarchy', () => {
    test('hooks are called for providers in imported modules', async () => {
      const calls: string[] = [];

      @Injectable()
      class SharedService implements OnModuleInit {
        onModuleInit() {
          calls.push('SharedService.onModuleInit');
        }
      }

      @Module({
        providers: [SharedService],
        exports: [SharedService],
      })
      class SharedModule {}

      @Injectable()
      class FeatureService implements OnModuleInit {
        constructor(private _sharedService: SharedService) {}
        onModuleInit() {
          calls.push('FeatureService.onModuleInit');
        }
      }

      @Controller('/test')
      @Injectable()
      class TestController {
        constructor(private _featureService: FeatureService) {}

        @Get()
        get() {
          return 'ok';
        }
      }

      @Module({
        imports: [SharedModule],
        providers: [FeatureService],
        controllers: [TestController],
      })
      class FeatureModule {}

      @Module({
        imports: [FeatureModule],
      })
      class AppModule {}

      await NestFactory.create(AppModule);

      // Shared module loaded first (depth-first), so its hooks run first
      expect(calls).toContain('SharedService.onModuleInit');
      expect(calls).toContain('FeatureService.onModuleInit');
      expect(calls.indexOf('SharedService.onModuleInit')).toBeLessThan(
        calls.indexOf('FeatureService.onModuleInit')
      );
    });
  });
});
