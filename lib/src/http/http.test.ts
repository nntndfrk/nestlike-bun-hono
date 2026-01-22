import { beforeEach, describe, expect, test } from 'bun:test';
import 'reflect-metadata';
import { Container, Injectable } from '../container';
import {
  Controller,
  Delete,
  Get,
  getControllerMetadata,
  getRoutes,
  Patch,
  Post,
  Put,
} from './decorators';
import { Router } from './router';

describe('HTTP Decorators', () => {
  describe('@Controller', () => {
    test('should store controller metadata with prefix', () => {
      @Controller('/users')
      class UserController {}

      const metadata = getControllerMetadata(UserController);
      expect(metadata).toEqual({ prefix: '/users' });
    });

    test('should normalize prefix without leading slash', () => {
      @Controller('products')
      class ProductController {}

      const metadata = getControllerMetadata(ProductController);
      expect(metadata).toEqual({ prefix: '/products' });
    });

    test('should handle empty prefix', () => {
      @Controller()
      class RootController {}

      const metadata = getControllerMetadata(RootController);
      expect(metadata).toEqual({ prefix: '' });
    });

    test('should accept options object', () => {
      @Controller({ prefix: '/api/v1' })
      class ApiController {}

      const metadata = getControllerMetadata(ApiController);
      expect(metadata).toEqual({ prefix: '/api/v1' });
    });
  });

  describe('HTTP method decorators', () => {
    test('should store GET route metadata', () => {
      @Controller('/users')
      class UserController {
        @Get()
        findAll() {}

        @Get('/:id')
        findOne() {}
      }

      const routes = getRoutes(UserController);
      expect(routes).toHaveLength(2);
      expect(routes[0]).toEqual({ method: 'get', path: '', methodName: 'findAll' });
      expect(routes[1]).toEqual({ method: 'get', path: '/:id', methodName: 'findOne' });
    });

    test('should store POST route metadata', () => {
      @Controller('/users')
      class UserController {
        @Post()
        create() {}
      }

      const routes = getRoutes(UserController);
      expect(routes[0]).toEqual({ method: 'post', path: '', methodName: 'create' });
    });

    test('should store PUT route metadata', () => {
      @Controller('/users')
      class UserController {
        @Put('/:id')
        update() {}
      }

      const routes = getRoutes(UserController);
      expect(routes[0]).toEqual({ method: 'put', path: '/:id', methodName: 'update' });
    });

    test('should store PATCH route metadata', () => {
      @Controller('/users')
      class UserController {
        @Patch('/:id')
        partialUpdate() {}
      }

      const routes = getRoutes(UserController);
      expect(routes[0]).toEqual({ method: 'patch', path: '/:id', methodName: 'partialUpdate' });
    });

    test('should store DELETE route metadata', () => {
      @Controller('/users')
      class UserController {
        @Delete('/:id')
        remove() {}
      }

      const routes = getRoutes(UserController);
      expect(routes[0]).toEqual({ method: 'delete', path: '/:id', methodName: 'remove' });
    });

    test('should normalize paths without leading slash', () => {
      @Controller('/users')
      class UserController {
        @Get('active')
        findActive() {}
      }

      const routes = getRoutes(UserController);
      expect(routes[0].path).toBe('/active');
    });
  });
});

describe('Router', () => {
  let container: Container;
  let router: Router;

  beforeEach(() => {
    container = new Container();
    router = new Router(container);
  });

  describe('registerController', () => {
    test('should register a controller', () => {
      @Controller('/users')
      @Injectable()
      class UserController {
        @Get()
        findAll() {
          return [];
        }
      }

      router.registerController(UserController);

      const controllers = router.getControllers();
      expect(controllers).toHaveLength(1);
      expect(controllers[0].metadata.prefix).toBe('/users');
      expect(controllers[0].routes).toHaveLength(1);
    });

    test('should throw if class is not a controller', () => {
      class NotAController {}

      expect(() => router.registerController(NotAController)).toThrow(
        /not decorated with @Controller/
      );
    });

    test('should register controller with DI container', () => {
      @Controller('/users')
      @Injectable()
      class UserController {}

      router.registerController(UserController);

      expect(container.has(UserController)).toBe(true);
    });
  });

  describe('build', () => {
    test('should build a Hono app with routes', async () => {
      @Controller('/users')
      @Injectable()
      class UserController {
        @Get()
        findAll() {
          return [{ id: 1, name: 'John' }];
        }

        @Get('/:id')
        findOne() {
          return { id: 1, name: 'John' };
        }

        @Post()
        create() {
          return { id: 2, name: 'Jane' };
        }
      }

      router.registerController(UserController);
      const app = router.build();

      // Test GET /users
      const res1 = await app.request('/users');
      expect(res1.status).toBe(200);
      expect(await res1.json()).toEqual([{ id: 1, name: 'John' }]);

      // Test GET /users/:id
      const res2 = await app.request('/users/1');
      expect(res2.status).toBe(200);
      expect(await res2.json()).toEqual({ id: 1, name: 'John' });

      // Test POST /users
      const res3 = await app.request('/users', { method: 'POST' });
      expect(res3.status).toBe(200);
      expect(await res3.json()).toEqual({ id: 2, name: 'Jane' });
    });

    test('should inject dependencies into controllers', async () => {
      @Injectable()
      class UserService {
        getUsers() {
          return [{ id: 1, name: 'From Service' }];
        }
      }

      @Controller('/users')
      @Injectable()
      class UserController {
        constructor(private userService: UserService) {}

        @Get()
        findAll() {
          return this.userService.getUsers();
        }
      }

      container.register(UserService);
      router.registerController(UserController);
      const app = router.build();

      const res = await app.request('/users');
      expect(await res.json()).toEqual([{ id: 1, name: 'From Service' }]);
    });

    test('should handle string responses', async () => {
      @Controller('/')
      @Injectable()
      class RootController {
        @Get()
        index() {
          return 'Hello, World!';
        }
      }

      router.registerController(RootController);
      const app = router.build();

      const res = await app.request('/');
      expect(res.status).toBe(200);
      expect(await res.text()).toBe('Hello, World!');
    });

    test('should handle null responses with 204', async () => {
      @Controller('/empty')
      @Injectable()
      class EmptyController {
        @Delete('/:id')
        remove() {
          return null;
        }
      }

      router.registerController(EmptyController);
      const app = router.build();

      const res = await app.request('/empty/1', { method: 'DELETE' });
      expect(res.status).toBe(204);
    });

    test('should handle async handlers', async () => {
      @Controller('/async')
      @Injectable()
      class AsyncController {
        @Get()
        async getData() {
          await new Promise((resolve) => setTimeout(resolve, 10));
          return { async: true };
        }
      }

      router.registerController(AsyncController);
      const app = router.build();

      const res = await app.request('/async');
      expect(await res.json()).toEqual({ async: true });
    });

    test('should combine prefix and path correctly', async () => {
      @Controller('/api/v1/users')
      @Injectable()
      class UserController {
        @Get('/active')
        getActive() {
          return { active: true };
        }
      }

      router.registerController(UserController);
      const app = router.build();

      const res = await app.request('/api/v1/users/active');
      expect(res.status).toBe(200);
      expect(await res.json()).toEqual({ active: true });
    });

    test('should use status field from response object as HTTP status', async () => {
      @Controller('/items')
      @Injectable()
      class ItemController {
        @Get('/:id')
        findOne() {
          return { error: 'Item not found', status: 404 };
        }

        @Post()
        create() {
          return { id: 1, message: 'Created', status: 201 };
        }

        @Delete('/:id')
        remove() {
          return { error: 'Forbidden', status: 403 };
        }
      }

      router.registerController(ItemController);
      const app = router.build();

      // Test 404 response
      const res1 = await app.request('/items/999');
      expect(res1.status).toBe(404);
      expect(await res1.json()).toEqual({ error: 'Item not found' });

      // Test 201 response
      const res2 = await app.request('/items', { method: 'POST' });
      expect(res2.status).toBe(201);
      expect(await res2.json()).toEqual({ id: 1, message: 'Created' });

      // Test 403 response
      const res3 = await app.request('/items/1', { method: 'DELETE' });
      expect(res3.status).toBe(403);
      expect(await res3.json()).toEqual({ error: 'Forbidden' });
    });
  });
});
