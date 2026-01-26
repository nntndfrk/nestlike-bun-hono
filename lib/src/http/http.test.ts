import { beforeEach, describe, expect, test } from 'bun:test';
import 'reflect-metadata';
import { HttpMethod, ParamType } from '../constants';
import { Container, Injectable } from '../container';
import {
  Body,
  Controller,
  Delete,
  Get,
  getControllerMetadata,
  getParamMetadata,
  getRoutes,
  Headers,
  Param,
  Patch,
  Post,
  Put,
  Query,
  Req,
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
      expect(routes[0]).toEqual({ method: HttpMethod.GET, path: '', methodName: 'findAll' });
      expect(routes[1]).toEqual({ method: HttpMethod.GET, path: '/:id', methodName: 'findOne' });
    });

    test('should store POST route metadata', () => {
      @Controller('/users')
      class UserController {
        @Post()
        create() {}
      }

      const routes = getRoutes(UserController);
      expect(routes[0]).toEqual({ method: HttpMethod.POST, path: '', methodName: 'create' });
    });

    test('should store PUT route metadata', () => {
      @Controller('/users')
      class UserController {
        @Put('/:id')
        update() {}
      }

      const routes = getRoutes(UserController);
      expect(routes[0]).toEqual({ method: HttpMethod.PUT, path: '/:id', methodName: 'update' });
    });

    test('should store PATCH route metadata', () => {
      @Controller('/users')
      class UserController {
        @Patch('/:id')
        partialUpdate() {}
      }

      const routes = getRoutes(UserController);
      expect(routes[0]).toEqual({
        method: HttpMethod.PATCH,
        path: '/:id',
        methodName: 'partialUpdate',
      });
    });

    test('should store DELETE route metadata', () => {
      @Controller('/users')
      class UserController {
        @Delete('/:id')
        remove() {}
      }

      const routes = getRoutes(UserController);
      expect(routes[0]).toEqual({ method: HttpMethod.DELETE, path: '/:id', methodName: 'remove' });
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

describe('Parameter Decorators', () => {
  describe('@Param', () => {
    test('should store parameter metadata with name', () => {
      @Controller('/users')
      class UserController {
        @Get('/:id')
        findOne(@Param('id') _id: string) {}
      }

      const params = getParamMetadata(UserController, 'findOne');
      expect(params).toHaveLength(1);
      expect(params[0]).toEqual({
        index: 0,
        type: ParamType.PARAM,
        name: 'id',
      });
    });

    test('should store parameter metadata without name', () => {
      @Controller('/users')
      class UserController {
        @Get('/:category/:id')
        find(@Param() _params: unknown) {}
      }

      const params = getParamMetadata(UserController, 'find');
      expect(params).toHaveLength(1);
      expect(params[0]).toEqual({
        index: 0,
        type: ParamType.PARAM,
        name: undefined,
      });
    });
  });

  describe('@Query', () => {
    test('should store query parameter metadata with name', () => {
      @Controller('/users')
      class UserController {
        @Get()
        findAll(@Query('page') _page: string, @Query('limit') _limit: string) {}
      }

      const params = getParamMetadata(UserController, 'findAll');
      expect(params).toHaveLength(2);
      expect(params[0]).toEqual({ index: 0, type: ParamType.QUERY, name: 'page' });
      expect(params[1]).toEqual({ index: 1, type: ParamType.QUERY, name: 'limit' });
    });

    test('should store query parameter metadata without name', () => {
      @Controller('/users')
      class UserController {
        @Get()
        search(@Query() _query: unknown) {}
      }

      const params = getParamMetadata(UserController, 'search');
      expect(params[0]).toEqual({ index: 0, type: ParamType.QUERY, name: undefined });
    });
  });

  describe('@Body', () => {
    test('should store body parameter metadata', () => {
      @Controller('/users')
      class UserController {
        @Post()
        create(@Body() _data: unknown) {}
      }

      const params = getParamMetadata(UserController, 'create');
      expect(params).toHaveLength(1);
      expect(params[0]).toEqual({
        index: 0,
        type: ParamType.BODY,
        name: undefined,
      });
    });
  });

  describe('@Headers', () => {
    test('should store header parameter metadata with name', () => {
      @Controller('/auth')
      class AuthController {
        @Get()
        check(@Headers('authorization') _auth: string) {}
      }

      const params = getParamMetadata(AuthController, 'check');
      expect(params[0]).toEqual({ index: 0, type: ParamType.HEADERS, name: 'authorization' });
    });

    test('should store header parameter metadata without name', () => {
      @Controller('/debug')
      class DebugController {
        @Get()
        headers(@Headers() _headers: unknown) {}
      }

      const params = getParamMetadata(DebugController, 'headers');
      expect(params[0]).toEqual({ index: 0, type: ParamType.HEADERS, name: undefined });
    });
  });

  describe('@Req', () => {
    test('should store request context metadata', () => {
      @Controller('/raw')
      class RawController {
        @Get()
        handle(@Req() _ctx: unknown) {}
      }

      const params = getParamMetadata(RawController, 'handle');
      expect(params[0]).toEqual({ index: 0, type: ParamType.REQUEST, name: undefined });
    });
  });

  describe('multiple parameters', () => {
    test('should handle multiple different parameter types', () => {
      @Controller('/users')
      class UserController {
        @Put('/:id')
        update(@Param('id') _id: string, @Body() _data: unknown, @Headers('auth') _auth: string) {}
      }

      const params = getParamMetadata(UserController, 'update');
      expect(params).toHaveLength(3);
      expect(params[0]).toEqual({ index: 0, type: ParamType.PARAM, name: 'id' });
      expect(params[1]).toEqual({ index: 1, type: ParamType.BODY, name: undefined });
      expect(params[2]).toEqual({ index: 2, type: ParamType.HEADERS, name: 'auth' });
    });

    test('should maintain correct order regardless of decoration order', () => {
      @Controller('/users')
      class UserController {
        @Get('/:id')
        // Parameters decorated in reverse order (index 1 first, then index 0)
        findOne(@Query('include') _include: string, @Param('id') _id: string) {}
      }

      const params = getParamMetadata(UserController, 'findOne');
      // Should be sorted by index
      expect(params[0].index).toBe(0);
      expect(params[1].index).toBe(1);
    });
  });
});

describe('Router with Parameter Decorators', () => {
  let container: Container;
  let router: Router;

  beforeEach(() => {
    container = new Container();
    router = new Router(container);
  });

  test('should extract @Param value', async () => {
    @Controller('/users')
    @Injectable()
    class UserController {
      @Get('/:id')
      findOne(@Param('id') id: string) {
        return { id, type: typeof id };
      }
    }

    router.registerController(UserController);
    const app = router.build();

    const res = await app.request('/users/42');
    expect(await res.json()).toEqual({ id: '42', type: 'string' });
  });

  test('should extract all params when @Param has no name', async () => {
    @Controller('/items')
    @Injectable()
    class ItemController {
      @Get('/:category/:id')
      find(@Param() params: Record<string, string>) {
        return params;
      }
    }

    router.registerController(ItemController);
    const app = router.build();

    const res = await app.request('/items/electronics/123');
    expect(await res.json()).toEqual({ category: 'electronics', id: '123' });
  });

  test('should extract @Query value', async () => {
    @Controller('/search')
    @Injectable()
    class SearchController {
      @Get()
      search(@Query('q') query: string, @Query('page') page: string) {
        return { query, page };
      }
    }

    router.registerController(SearchController);
    const app = router.build();

    const res = await app.request('/search?q=hello&page=2');
    expect(await res.json()).toEqual({ query: 'hello', page: '2' });
  });

  test('should extract all query params when @Query has no name', async () => {
    @Controller('/search')
    @Injectable()
    class SearchController {
      @Get()
      search(@Query() query: Record<string, string>) {
        return query;
      }
    }

    router.registerController(SearchController);
    const app = router.build();

    const res = await app.request('/search?q=hello&page=2');
    const data = await res.json();
    // c.req.query() returns Record<string, string> - first value for each param
    expect(data.q).toEqual('hello');
    expect(data.page).toEqual('2');
  });

  test('should extract @Body value', async () => {
    @Controller('/users')
    @Injectable()
    class UserController {
      @Post()
      create(@Body() data: { name: string }) {
        return { created: data.name };
      }
    }

    router.registerController(UserController);
    const app = router.build();

    const res = await app.request('/users', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: 'John' }),
    });
    expect(await res.json()).toEqual({ created: 'John' });
  });

  test('should handle empty body gracefully', async () => {
    @Controller('/empty')
    @Injectable()
    class EmptyController {
      @Post()
      create(@Body() data: unknown) {
        return { received: data === undefined ? 'nothing' : data };
      }
    }

    router.registerController(EmptyController);
    const app = router.build();

    const res = await app.request('/empty', { method: 'POST' });
    expect(await res.json()).toEqual({ received: 'nothing' });
  });

  test('should extract @Headers value', async () => {
    @Controller('/auth')
    @Injectable()
    class AuthController {
      @Get()
      check(@Headers('authorization') auth: string) {
        return { auth };
      }
    }

    router.registerController(AuthController);
    const app = router.build();

    const res = await app.request('/auth', {
      headers: { Authorization: 'Bearer token123' },
    });
    expect(await res.json()).toEqual({ auth: 'Bearer token123' });
  });

  test('should extract all headers when @Headers has no name', async () => {
    @Controller('/debug')
    @Injectable()
    class DebugController {
      @Get()
      headers(@Headers() headers: Record<string, string>) {
        return { hasCustom: 'x-custom' in headers, customValue: headers['x-custom'] };
      }
    }

    router.registerController(DebugController);
    const app = router.build();

    const res = await app.request('/debug', {
      headers: { 'X-Custom': 'test-value' },
    });
    expect(await res.json()).toEqual({ hasCustom: true, customValue: 'test-value' });
  });

  test('should pass context with @Req', async () => {
    @Controller('/raw')
    @Injectable()
    class RawController {
      @Get()
      handle(@Req() ctx: { req: { url: string } }) {
        return { url: ctx.req.url };
      }
    }

    router.registerController(RawController);
    const app = router.build();

    const res = await app.request('/raw');
    const data = await res.json();
    expect(data.url).toContain('/raw');
  });

  test('should handle multiple parameters of different types', async () => {
    @Controller('/items')
    @Injectable()
    class ItemController {
      @Put('/:id')
      update(
        @Param('id') id: string,
        @Query('notify') notify: string,
        @Body() data: { name: string }
      ) {
        return { id, notify, name: data.name };
      }
    }

    router.registerController(ItemController);
    const app = router.build();

    const res = await app.request('/items/99?notify=true', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: 'Updated' }),
    });
    expect(await res.json()).toEqual({ id: '99', notify: 'true', name: 'Updated' });
  });

  test('should fallback to passing context when no parameter decorators used', async () => {
    @Controller('/legacy')
    @Injectable()
    class LegacyController {
      @Get('/:id')
      findOne(c: { req: { param: (key: string) => string } }) {
        return { id: c.req.param('id') };
      }
    }

    router.registerController(LegacyController);
    const app = router.build();

    const res = await app.request('/legacy/123');
    expect(await res.json()).toEqual({ id: '123' });
  });
});
