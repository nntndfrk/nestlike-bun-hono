import { afterEach, describe, expect, test } from 'bun:test';
import 'reflect-metadata';
import type { NestApplication } from './application';
import { NestFactory } from './factory';
import { Controller, Get } from './http';
import { type CanActivate, type ExecutionContext, Injectable, type PipeTransform } from './index';
import { Module } from './module/decorators';

describe('NestApplication', () => {
  let app: NestApplication | null = null;

  afterEach(async () => {
    if (app) {
      await app.close();
      app = null;
    }
  });

  describe('listen() and getUrl()', () => {
    test('getUrl() returns undefined when not listening', async () => {
      @Controller('/test')
      @Injectable()
      class TestController {
        @Get()
        get() {
          return 'ok';
        }
      }

      @Module({
        controllers: [TestController],
      })
      class TestModule {}

      app = await NestFactory.create(TestModule);
      expect(app.getUrl()).toBeUndefined();
    });

    test('listen() starts server and getUrl() returns address', async () => {
      @Controller('/test')
      @Injectable()
      class TestController {
        @Get()
        get() {
          return 'ok';
        }
      }

      @Module({
        controllers: [TestController],
      })
      class TestModule {}

      app = await NestFactory.create(TestModule);
      await app.listen(0); // Port 0 = random available port

      const url = app.getUrl();
      expect(url).toBeDefined();
      expect(url).toContain('http://');
    });

    test('listen() throws if already listening', async () => {
      @Controller('/test')
      @Injectable()
      class TestController {
        @Get()
        get() {
          return 'ok';
        }
      }

      @Module({
        controllers: [TestController],
      })
      class TestModule {}

      app = await NestFactory.create(TestModule);
      await app.listen(0);

      await expect(app.listen(0)).rejects.toThrow('Server is already running');
    });
  });

  describe('get()', () => {
    test('resolves a provider from container', async () => {
      @Injectable()
      class TestService {
        getValue() {
          return 'test-value';
        }
      }

      @Controller('/test')
      @Injectable()
      class TestController {
        constructor(private service: TestService) {}

        @Get()
        get() {
          return this.service.getValue();
        }
      }

      @Module({
        providers: [TestService],
        controllers: [TestController],
      })
      class TestModule {}

      app = await NestFactory.create(TestModule);
      const service = app.get(TestService);

      expect(service).toBeInstanceOf(TestService);
      expect(service.getValue()).toBe('test-value');
    });
  });

  describe('getHonoApp()', () => {
    test('returns the underlying Hono app', async () => {
      @Controller('/test')
      @Injectable()
      class TestController {
        @Get()
        get() {
          return 'ok';
        }
      }

      @Module({
        controllers: [TestController],
      })
      class TestModule {}

      app = await NestFactory.create(TestModule);
      const honoApp = app.getHonoApp();

      expect(honoApp).toBeDefined();
      expect(typeof honoApp.fetch).toBe('function');
    });
  });

  describe('Global Middleware', () => {
    // Note: Global pipes/guards/interceptors are captured at route build time.
    // To add them after NestFactory.create(), use router.useGlobalPipes() before build().
    // For typical use, configure global middleware in module providers.

    test('useGlobalPipes() returns the app for chaining', async () => {
      class LoggingPipe implements PipeTransform {
        transform(value: unknown) {
          return value;
        }
      }

      @Controller('/test')
      @Injectable()
      class TestController {
        @Get()
        get() {
          return 'ok';
        }
      }

      @Module({
        controllers: [TestController],
      })
      class TestModule {}

      app = await NestFactory.create(TestModule);
      const result = app.useGlobalPipes(new LoggingPipe());

      expect(result).toBe(app);
    });

    test('useGlobalGuards() returns the app for chaining', async () => {
      class TestGuard implements CanActivate {
        canActivate(_context: ExecutionContext) {
          return true;
        }
      }

      @Controller('/test')
      @Injectable()
      class TestController {
        @Get()
        get() {
          return 'ok';
        }
      }

      @Module({
        controllers: [TestController],
      })
      class TestModule {}

      app = await NestFactory.create(TestModule);
      const result = app.useGlobalGuards(new TestGuard());

      expect(result).toBe(app);
    });
  });

  describe('HTTP requests', () => {
    test('app handles requests correctly after creation', async () => {
      @Injectable()
      class TestService {
        getMessage() {
          return 'Hello from service';
        }
      }

      @Controller('/api')
      @Injectable()
      class TestController {
        constructor(private service: TestService) {}

        @Get('/message')
        getMessage() {
          return { message: this.service.getMessage() };
        }
      }

      @Module({
        providers: [TestService],
        controllers: [TestController],
      })
      class TestModule {}

      app = await NestFactory.create(TestModule);
      const honoApp = app.getHonoApp();

      const response = await honoApp.request('/api/message');
      expect(response.status).toBe(200);

      const body = await response.json();
      expect(body).toEqual({ message: 'Hello from service' });
    });
  });

  describe('createWithContainer()', () => {
    test('returns app with access to container and router', async () => {
      @Injectable()
      class TestService {}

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

      const result = await NestFactory.createWithContainer(TestModule);
      app = result.app;

      expect(result.app).toBeDefined();
      expect(result.container).toBeDefined();
      expect(result.router).toBeDefined();

      // Container should be able to resolve the service
      const service = result.container.resolve(TestService);
      expect(service).toBeInstanceOf(TestService);

      // Router should have the controller
      const controllers = result.router.getControllers();
      expect(controllers.length).toBe(1);
      expect(controllers[0].controller).toBe(TestController);
    });
  });
});
