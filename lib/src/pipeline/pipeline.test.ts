import 'reflect-metadata';

import { beforeEach, describe, expect, test } from 'bun:test';

import { ParamType } from '../constants';
import { Container } from '../container';
import {
  BadRequestException,
  ForbiddenException,
  HttpException,
  NotFoundException,
} from '../errors';
import { Body, Controller, Get, Param, Post, Query } from '../http/decorators';
import { Router } from '../http/router';
import {
  UseGuards,
  UseInterceptors,
  UsePipes,
  getAllGuardsForMethod,
  getAllInterceptorsForMethod,
  getAllPipesForMethod,
  getControllerGuards,
  getControllerInterceptors,
  getControllerPipes,
  getMethodGuards,
  getMethodInterceptors,
  getMethodPipes,
} from './decorators';
import {
  Catch,
  type ExceptionFilter,
  UseFilters,
  getAllFiltersForMethod,
  getControllerFilters,
  getMethodFilters,
  getCatchTypes,
  shouldFilterCatch,
} from './filter';
import type {
  ArgumentMetadata,
  CallHandler,
  CanActivate,
  ExecutionContext,
  NestInterceptor,
  PipeTransform,
} from './types';
import {
  DefaultValuePipe,
  ParseBoolPipe,
  ParseFloatPipe,
  ParseIntPipe,
  RequiredPipe,
  ValidationError,
  ZodValidationPipe,
} from './validation.pipe';

// =============================================================================
// Test Utilities
// =============================================================================

/**
 * Simple pipe that uppercases strings
 */
class UpperCasePipe implements PipeTransform<string, string> {
  transform(value: string): string {
    return value?.toUpperCase();
  }
}

/**
 * Simple pipe that trims strings
 */
class TrimPipe implements PipeTransform<string, string> {
  transform(value: string): string {
    return value?.trim();
  }
}

/**
 * Pipe that tracks transform calls for testing
 */
class TrackerPipe implements PipeTransform {
  static calls: { value: unknown; metadata: ArgumentMetadata }[] = [];

  static reset() {
    TrackerPipe.calls = [];
  }

  transform(value: unknown, metadata: ArgumentMetadata): unknown {
    TrackerPipe.calls.push({ value, metadata });
    return value;
  }
}

// =============================================================================
// Tests: Built-in Pipes
// =============================================================================

describe('Built-in Pipes', () => {
  describe('ParseIntPipe', () => {
    const pipe = new ParseIntPipe();
    const metadata: ArgumentMetadata = { type: ParamType.PARAM, data: 'id' };

    test('should parse valid integer string', () => {
      expect(pipe.transform('42', metadata)).toBe(42);
      expect(pipe.transform('0', metadata)).toBe(0);
      expect(pipe.transform('-10', metadata)).toBe(-10);
    });

    test('should throw ValidationError for invalid integer', () => {
      expect(() => pipe.transform('abc', metadata)).toThrow(ValidationError);
      expect(() => pipe.transform('', metadata)).toThrow(ValidationError);
    });

    test('should truncate decimals (parseInt behavior)', () => {
      // parseInt('12.34', 10) returns 12 - this is expected JS behavior
      expect(pipe.transform('12.34', metadata)).toBe(12);
    });

    test('should include param name in error message', () => {
      try {
        pipe.transform('abc', metadata);
      } catch (e) {
        expect((e as Error).message).toContain('"id"');
      }
    });

    test('should throw ValidationError for null/undefined', () => {
      expect(() => pipe.transform(null as unknown as string, metadata)).toThrow(ValidationError);
      expect(() => pipe.transform(undefined as unknown as string, metadata)).toThrow(
        ValidationError
      );
    });
  });

  describe('ParseFloatPipe', () => {
    const pipe = new ParseFloatPipe();
    const metadata: ArgumentMetadata = { type: ParamType.PARAM, data: 'amount' };

    test('should parse valid float string', () => {
      expect(pipe.transform('3.14', metadata)).toBe(3.14);
      expect(pipe.transform('42', metadata)).toBe(42);
      expect(pipe.transform('-10.5', metadata)).toBe(-10.5);
    });

    test('should throw ValidationError for invalid float', () => {
      expect(() => pipe.transform('abc', metadata)).toThrow(ValidationError);
      expect(() => pipe.transform('', metadata)).toThrow(ValidationError);
    });

    test('should throw ValidationError for null/undefined', () => {
      expect(() => pipe.transform(null as unknown as string, metadata)).toThrow(ValidationError);
      expect(() => pipe.transform(undefined as unknown as string, metadata)).toThrow(
        ValidationError
      );
    });
  });

  describe('ParseBoolPipe', () => {
    const pipe = new ParseBoolPipe();
    const metadata: ArgumentMetadata = { type: ParamType.QUERY, data: 'active' };

    test('should parse truthy values', () => {
      expect(pipe.transform('true', metadata)).toBe(true);
      expect(pipe.transform('TRUE', metadata)).toBe(true);
      expect(pipe.transform('1', metadata)).toBe(true);
      expect(pipe.transform('yes', metadata)).toBe(true);
    });

    test('should parse falsy values', () => {
      expect(pipe.transform('false', metadata)).toBe(false);
      expect(pipe.transform('FALSE', metadata)).toBe(false);
      expect(pipe.transform('0', metadata)).toBe(false);
      expect(pipe.transform('no', metadata)).toBe(false);
    });

    test('should throw ValidationError for invalid boolean', () => {
      expect(() => pipe.transform('maybe', metadata)).toThrow(ValidationError);
      expect(() => pipe.transform('2', metadata)).toThrow(ValidationError);
    });

    test('should throw ValidationError for null/undefined', () => {
      expect(() => pipe.transform(null as unknown as string, metadata)).toThrow(ValidationError);
      expect(() => pipe.transform(undefined as unknown as string, metadata)).toThrow(
        ValidationError
      );
    });
  });

  describe('RequiredPipe', () => {
    const pipe = new RequiredPipe();
    const metadata: ArgumentMetadata = { type: ParamType.QUERY, data: 'search' };

    test('should pass through valid values', () => {
      expect(pipe.transform('hello', metadata)).toBe('hello');
      expect(pipe.transform(42, metadata)).toBe(42);
      expect(pipe.transform({ a: 1 }, metadata)).toEqual({ a: 1 });
    });

    test('should throw ValidationError for null/undefined/empty', () => {
      expect(() => pipe.transform(null, metadata)).toThrow(ValidationError);
      expect(() => pipe.transform(undefined, metadata)).toThrow(ValidationError);
      expect(() => pipe.transform('', metadata)).toThrow(ValidationError);
    });
  });

  describe('DefaultValuePipe', () => {
    const metadata: ArgumentMetadata = { type: ParamType.QUERY, data: 'page' };

    test('should return default for null/undefined/empty', () => {
      const pipe = new DefaultValuePipe(1);
      expect(pipe.transform(null, metadata)).toBe(1);
      expect(pipe.transform(undefined, metadata)).toBe(1);
      expect(pipe.transform('', metadata)).toBe(1);
    });

    test('should pass through valid values', () => {
      const pipe = new DefaultValuePipe(1);
      expect(pipe.transform('5', metadata)).toBe('5');
      expect(pipe.transform(0, metadata)).toBe(0);
    });

    test('should work with different default types', () => {
      expect(new DefaultValuePipe('default').transform(null, metadata)).toBe('default');
      expect(new DefaultValuePipe([1, 2, 3]).transform(undefined, metadata)).toEqual([1, 2, 3]);
    });
  });
});

// =============================================================================
// Tests: ZodValidationPipe
// =============================================================================

describe('ZodValidationPipe', () => {
  // Simple mock schema that mimics Zod's safeParse interface
  const createMockSchema = <T>(validator: (data: unknown) => { valid: boolean; data?: T }) => ({
    safeParse(data: unknown) {
      const result = validator(data);
      if (result.valid) {
        return { success: true as const, data: result.data as T };
      }
      return {
        success: false as const,
        error: {
          format: () => ({ _errors: ['Validation failed'] }),
          issues: [{ message: 'Validation failed' }],
        },
      };
    },
  });

  const metadata: ArgumentMetadata = { type: ParamType.BODY };

  test('should pass through valid data', () => {
    const schema = createMockSchema((data) => ({
      valid: typeof data === 'object' && data !== null,
      data: data as object,
    }));

    const pipe = new ZodValidationPipe(schema);
    const input = { name: 'John', age: 30 };

    expect(pipe.transform(input, metadata)).toEqual(input);
  });

  test('should throw ValidationError for invalid data', () => {
    const schema = createMockSchema((data) => ({
      valid: typeof data === 'object' && data !== null && 'name' in data,
    }));

    const pipe = new ZodValidationPipe(schema);

    expect(() => pipe.transform({}, metadata)).toThrow(ValidationError);
  });

  test('should include formatted errors in ValidationError', () => {
    const schema = createMockSchema(() => ({ valid: false }));
    const pipe = new ZodValidationPipe(schema);

    try {
      pipe.transform({}, metadata);
      throw new Error('Should have thrown');
    } catch (e) {
      expect(e).toBeInstanceOf(ValidationError);
      expect((e as ValidationError).errors).toBeDefined();
    }
  });
});

// =============================================================================
// Tests: @UsePipes Decorator
// =============================================================================

describe('@UsePipes Decorator', () => {
  beforeEach(() => {
    TrackerPipe.reset();
  });

  test('should store pipes on controller class', () => {
    @UsePipes(TrimPipe, UpperCasePipe)
    @Controller('/test')
    class TestController {}

    const pipes = getControllerPipes(TestController);

    expect(pipes).toHaveLength(2);
    expect(pipes[0]).toBe(TrimPipe);
    expect(pipes[1]).toBe(UpperCasePipe);
  });

  test('should store pipes on method', () => {
    @Controller('/test')
    class TestController {
      @UsePipes(ParseIntPipe)
      @Get('/:id')
      findOne() {
        return {};
      }
    }

    const methodPipes = getMethodPipes(TestController, 'findOne');

    expect(methodPipes).toHaveLength(1);
    expect(methodPipes[0]).toBe(ParseIntPipe);
  });

  test('should combine controller and method pipes', () => {
    @UsePipes(TrimPipe)
    @Controller('/test')
    class TestController {
      @UsePipes(UpperCasePipe)
      @Get()
      findAll() {
        return [];
      }
    }

    const allPipes = getAllPipesForMethod(TestController, 'findAll');

    expect(allPipes).toHaveLength(2);
    expect(allPipes[0]).toBe(TrimPipe); // Controller pipe first
    expect(allPipes[1]).toBe(UpperCasePipe); // Method pipe second
  });

  test('should work with pipe instances', () => {
    const defaultPipe = new DefaultValuePipe('default');

    @Controller('/test')
    class TestController {
      @UsePipes(defaultPipe)
      @Get()
      findAll() {
        return [];
      }
    }

    const pipes = getMethodPipes(TestController, 'findAll');

    expect(pipes[0]).toBe(defaultPipe);
  });
});

// =============================================================================
// Tests: Router Integration
// =============================================================================

describe('Router Pipe Integration', () => {
  let container: Container;
  let router: Router;

  beforeEach(() => {
    container = new Container();
    router = new Router(container);
    TrackerPipe.reset();
  });

  test('should execute global pipes on all routes', async () => {
    @Controller('/test')
    class TestController {
      @Get()
      findAll(@Query('name') name: string) {
        return { name };
      }
    }

    router.useGlobalPipes(new TrackerPipe());
    router.registerController(TestController);
    const app = router.build();

    const res = await app.request('/test?name=John');
    await res.json();

    expect(TrackerPipe.calls).toHaveLength(1);
    expect(TrackerPipe.calls[0].value).toBe('John');
  });

  test('should execute pipes in order: global -> controller -> method', async () => {
    const order: string[] = [];

    class GlobalPipe implements PipeTransform {
      transform(value: unknown): unknown {
        order.push('global');
        return value;
      }
    }

    class ControllerPipe implements PipeTransform {
      transform(value: unknown): unknown {
        order.push('controller');
        return value;
      }
    }

    class MethodPipe implements PipeTransform {
      transform(value: unknown): unknown {
        order.push('method');
        return value;
      }
    }

    @UsePipes(ControllerPipe)
    @Controller('/test')
    class TestController {
      @UsePipes(MethodPipe)
      @Get()
      findAll(@Query('q') q: string) {
        return { q };
      }
    }

    router.useGlobalPipes(new GlobalPipe());
    router.registerController(TestController);
    const app = router.build();

    await app.request('/test?q=search');

    expect(order).toEqual(['global', 'controller', 'method']);
  });

  test('should transform values through pipe chain', async () => {
    @Controller('/test')
    class TestController {
      @UsePipes(TrimPipe, UpperCasePipe)
      @Get()
      findAll(@Query('name') name: string) {
        return { name };
      }
    }

    router.registerController(TestController);
    const app = router.build();

    const res = await app.request('/test?name=%20hello%20');
    const body = await res.json();

    expect(body.name).toBe('HELLO');
  });

  test('should return 400 for ValidationError', async () => {
    @Controller('/test')
    class TestController {
      @UsePipes(ParseIntPipe)
      @Get('/:id')
      findOne(@Query('id') id: number) {
        return { id };
      }
    }

    router.registerController(TestController);
    const app = router.build();

    const res = await app.request('/test/abc?id=not-a-number');

    expect(res.status).toBe(400);
    const body = await res.json();
    expect(body.message).toBe('Validation failed: "id" is not a valid integer');
  });

  test('should work with ParseIntPipe on route params', async () => {
    @Controller('/users')
    class UserController {
      @Get('/:id')
      @UsePipes(ParseIntPipe)
      findOne(@Query('id') id: number) {
        return { id, type: typeof id };
      }
    }

    router.registerController(UserController);
    const app = router.build();

    const res = await app.request('/users/42?id=123');
    const body = await res.json();

    expect(body.id).toBe(123);
    expect(body.type).toBe('number');
  });

  test('should work with DefaultValuePipe', async () => {
    @Controller('/items')
    class ItemController {
      @Get()
      @UsePipes(new DefaultValuePipe('10'))
      findAll(@Query('limit') limit: string) {
        return { limit };
      }
    }

    router.registerController(ItemController);
    const app = router.build();

    // Without query param - should use default
    const res1 = await app.request('/items');
    const body1 = await res1.json();
    expect(body1.limit).toBe('10');

    // With query param - should use provided value
    const res2 = await app.request('/items?limit=20');
    const body2 = await res2.json();
    expect(body2.limit).toBe('20');
  });

  test('should apply pipes to body parameters', async () => {
    class BodyTransformPipe implements PipeTransform {
      transform(value: unknown): unknown {
        if (typeof value === 'object' && value !== null) {
          return { ...value, transformed: true };
        }
        return value;
      }
    }

    @Controller('/test')
    class TestController {
      @Post()
      @UsePipes(BodyTransformPipe)
      create(@Body() data: Record<string, unknown>) {
        return data;
      }
    }

    router.registerController(TestController);
    const app = router.build();

    const res = await app.request('/test', {
      method: 'POST',
      body: JSON.stringify({ name: 'test' }),
      headers: { 'Content-Type': 'application/json' },
    });
    const body = await res.json();

    expect(body.name).toBe('test');
    expect(body.transformed).toBe(true);
  });
});

// =============================================================================
// Guard Test Utilities
// =============================================================================

/**
 * Guard that always allows access
 */
class AllowGuard implements CanActivate {
  canActivate(): boolean {
    return true;
  }
}

/**
 * Guard that always denies access
 */
class DenyGuard implements CanActivate {
  canActivate(): boolean {
    return false;
  }
}

/**
 * Guard that tracks canActivate calls
 */
class TrackerGuard implements CanActivate {
  static calls: ExecutionContext[] = [];

  static reset() {
    TrackerGuard.calls = [];
  }

  canActivate(context: ExecutionContext): boolean {
    TrackerGuard.calls.push(context);
    return true;
  }
}

/**
 * Guard that checks for authorization header
 */
class AuthGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const request = context.getRequest();
    const authHeader = request.headers.get('authorization');
    return !!authHeader;
  }
}

/**
 * Async guard for testing Promise support
 */
class AsyncGuard implements CanActivate {
  async canActivate(): Promise<boolean> {
    await new Promise((resolve) => setTimeout(resolve, 10));
    return true;
  }
}

// =============================================================================
// Tests: @UseGuards Decorator
// =============================================================================

describe('@UseGuards Decorator', () => {
  beforeEach(() => {
    TrackerGuard.reset();
  });

  test('should store guards on controller class', () => {
    @UseGuards(AllowGuard, AuthGuard)
    @Controller('/test')
    class TestController {}

    const guards = getControllerGuards(TestController);

    expect(guards).toHaveLength(2);
    expect(guards[0]).toBe(AllowGuard);
    expect(guards[1]).toBe(AuthGuard);
  });

  test('should store guards on method', () => {
    @Controller('/test')
    class TestController {
      @UseGuards(AuthGuard)
      @Get()
      findAll() {
        return [];
      }
    }

    const methodGuards = getMethodGuards(TestController, 'findAll');

    expect(methodGuards).toHaveLength(1);
    expect(methodGuards[0]).toBe(AuthGuard);
  });

  test('should combine controller and method guards', () => {
    @UseGuards(AllowGuard)
    @Controller('/test')
    class TestController {
      @UseGuards(AuthGuard)
      @Get()
      findAll() {
        return [];
      }
    }

    const allGuards = getAllGuardsForMethod(TestController, 'findAll');

    expect(allGuards).toHaveLength(2);
    expect(allGuards[0]).toBe(AllowGuard); // Controller guard first
    expect(allGuards[1]).toBe(AuthGuard); // Method guard second
  });

  test('should work with guard instances', () => {
    const guardInstance = new AllowGuard();

    @Controller('/test')
    class TestController {
      @UseGuards(guardInstance)
      @Get()
      findAll() {
        return [];
      }
    }

    const guards = getMethodGuards(TestController, 'findAll');

    expect(guards[0]).toBe(guardInstance);
  });
});

// =============================================================================
// Tests: Router Guard Integration
// =============================================================================

describe('Router Guard Integration', () => {
  let container: Container;
  let router: Router;

  beforeEach(() => {
    container = new Container();
    router = new Router(container);
    TrackerGuard.reset();
  });

  test('should execute global guards on all routes', async () => {
    @Controller('/test')
    class TestController {
      @Get()
      findAll() {
        return { success: true };
      }
    }

    router.useGlobalGuards(new TrackerGuard());
    router.registerController(TestController);
    const app = router.build();

    await app.request('/test');

    expect(TrackerGuard.calls).toHaveLength(1);
  });

  test('should provide ExecutionContext to guards', async () => {
    @Controller('/test')
    class TestController {
      @Get()
      findAll() {
        return { success: true };
      }
    }

    router.useGlobalGuards(new TrackerGuard());
    router.registerController(TestController);
    const app = router.build();

    await app.request('/test');

    expect(TrackerGuard.calls).toHaveLength(1);
    const context = TrackerGuard.calls[0];

    expect(context.getClass()).toBe(TestController);
    expect(context.getHandler()).toBe('findAll');
    expect(context.getRequest()).toBeInstanceOf(Request);
    expect(context.getContext()).toBeDefined();
  });

  test('should return 403 when guard denies access', async () => {
    @Controller('/test')
    class TestController {
      @UseGuards(DenyGuard)
      @Get()
      findAll() {
        return { success: true };
      }
    }

    router.registerController(TestController);
    const app = router.build();

    const res = await app.request('/test');

    expect(res.status).toBe(403);
    const body = await res.json();
    expect(body.message).toBe('Forbidden');
  });

  test('should allow access when guard returns true', async () => {
    @Controller('/test')
    class TestController {
      @UseGuards(AllowGuard)
      @Get()
      findAll() {
        return { success: true };
      }
    }

    router.registerController(TestController);
    const app = router.build();

    const res = await app.request('/test');

    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.success).toBe(true);
  });

  test('should execute guards in order: global -> controller -> method', async () => {
    const order: string[] = [];

    class GlobalGuard implements CanActivate {
      canActivate(): boolean {
        order.push('global');
        return true;
      }
    }

    class ControllerGuard implements CanActivate {
      canActivate(): boolean {
        order.push('controller');
        return true;
      }
    }

    class MethodGuard implements CanActivate {
      canActivate(): boolean {
        order.push('method');
        return true;
      }
    }

    @UseGuards(ControllerGuard)
    @Controller('/test')
    class TestController {
      @UseGuards(MethodGuard)
      @Get()
      findAll() {
        return { success: true };
      }
    }

    router.useGlobalGuards(new GlobalGuard());
    router.registerController(TestController);
    const app = router.build();

    await app.request('/test');

    expect(order).toEqual(['global', 'controller', 'method']);
  });

  test('should stop execution on first guard that denies', async () => {
    const order: string[] = [];

    class FirstGuard implements CanActivate {
      canActivate(): boolean {
        order.push('first');
        return false; // Deny
      }
    }

    class SecondGuard implements CanActivate {
      canActivate(): boolean {
        order.push('second');
        return true;
      }
    }

    @Controller('/test')
    class TestController {
      @UseGuards(FirstGuard, SecondGuard)
      @Get()
      findAll() {
        order.push('handler');
        return { success: true };
      }
    }

    router.registerController(TestController);
    const app = router.build();

    const res = await app.request('/test');

    expect(res.status).toBe(403);
    expect(order).toEqual(['first']); // Second guard and handler not called
  });

  test('should work with AuthGuard checking headers', async () => {
    @Controller('/test')
    class TestController {
      @UseGuards(AuthGuard)
      @Get()
      findAll() {
        return { success: true };
      }
    }

    router.registerController(TestController);
    const app = router.build();

    // Without auth header - should fail
    const res1 = await app.request('/test');
    expect(res1.status).toBe(403);

    // With auth header - should succeed
    const res2 = await app.request('/test', {
      headers: { Authorization: 'Bearer token123' },
    });
    expect(res2.status).toBe(200);
  });

  test('should support async guards', async () => {
    @Controller('/test')
    class TestController {
      @UseGuards(AsyncGuard)
      @Get()
      findAll() {
        return { success: true };
      }
    }

    router.registerController(TestController);
    const app = router.build();

    const res = await app.request('/test');

    expect(res.status).toBe(200);
  });
});

// =============================================================================
// Interceptor Test Utilities
// =============================================================================

/**
 * Interceptor that tracks calls and passes through
 */
class TrackerInterceptor implements NestInterceptor {
  static beforeCalls: ExecutionContext[] = [];
  static afterCalls: unknown[] = [];

  static reset() {
    TrackerInterceptor.beforeCalls = [];
    TrackerInterceptor.afterCalls = [];
  }

  async intercept(context: ExecutionContext, next: CallHandler): Promise<unknown> {
    TrackerInterceptor.beforeCalls.push(context);
    const result = await next.handle();
    TrackerInterceptor.afterCalls.push(result);
    return result;
  }
}

/**
 * Interceptor that transforms the response
 */
class TransformInterceptor implements NestInterceptor {
  async intercept(_context: ExecutionContext, next: CallHandler): Promise<unknown> {
    const result = await next.handle();
    return { data: result, wrapped: true };
  }
}

/**
 * Interceptor that can short-circuit (not call next)
 */
class CacheInterceptor implements NestInterceptor {
  constructor(private cachedValue: unknown) {}

  async intercept(): Promise<unknown> {
    // Don't call next, return cached value
    return this.cachedValue;
  }
}

// =============================================================================
// Tests: @UseInterceptors Decorator
// =============================================================================

describe('@UseInterceptors Decorator', () => {
  beforeEach(() => {
    TrackerInterceptor.reset();
  });

  test('should store interceptors on controller class', () => {
    @UseInterceptors(TrackerInterceptor, TransformInterceptor)
    @Controller('/test')
    class TestController {}

    const interceptors = getControllerInterceptors(TestController);

    expect(interceptors).toHaveLength(2);
    expect(interceptors[0]).toBe(TrackerInterceptor);
    expect(interceptors[1]).toBe(TransformInterceptor);
  });

  test('should store interceptors on method', () => {
    @Controller('/test')
    class TestController {
      @UseInterceptors(TransformInterceptor)
      @Get()
      findAll() {
        return [];
      }
    }

    const methodInterceptors = getMethodInterceptors(TestController, 'findAll');

    expect(methodInterceptors).toHaveLength(1);
    expect(methodInterceptors[0]).toBe(TransformInterceptor);
  });

  test('should combine controller and method interceptors', () => {
    @UseInterceptors(TrackerInterceptor)
    @Controller('/test')
    class TestController {
      @UseInterceptors(TransformInterceptor)
      @Get()
      findAll() {
        return [];
      }
    }

    const allInterceptors = getAllInterceptorsForMethod(TestController, 'findAll');

    expect(allInterceptors).toHaveLength(2);
    expect(allInterceptors[0]).toBe(TrackerInterceptor); // Controller first
    expect(allInterceptors[1]).toBe(TransformInterceptor); // Method second
  });

  test('should work with interceptor instances', () => {
    const interceptorInstance = new TransformInterceptor();

    @Controller('/test')
    class TestController {
      @UseInterceptors(interceptorInstance)
      @Get()
      findAll() {
        return [];
      }
    }

    const interceptors = getMethodInterceptors(TestController, 'findAll');

    expect(interceptors[0]).toBe(interceptorInstance);
  });
});

// =============================================================================
// Tests: Router Interceptor Integration
// =============================================================================

describe('Router Interceptor Integration', () => {
  let container: Container;
  let router: Router;

  beforeEach(() => {
    container = new Container();
    router = new Router(container);
    TrackerInterceptor.reset();
  });

  test('should execute global interceptors on all routes', async () => {
    @Controller('/test')
    class TestController {
      @Get()
      findAll() {
        return { items: [1, 2, 3] };
      }
    }

    router.useGlobalInterceptors(new TrackerInterceptor());
    router.registerController(TestController);
    const app = router.build();

    await app.request('/test');

    expect(TrackerInterceptor.beforeCalls).toHaveLength(1);
    expect(TrackerInterceptor.afterCalls).toHaveLength(1);
  });

  test('should provide ExecutionContext to interceptors', async () => {
    @Controller('/test')
    class TestController {
      @Get()
      findAll() {
        return { success: true };
      }
    }

    router.useGlobalInterceptors(new TrackerInterceptor());
    router.registerController(TestController);
    const app = router.build();

    await app.request('/test');

    expect(TrackerInterceptor.beforeCalls).toHaveLength(1);
    const context = TrackerInterceptor.beforeCalls[0];

    expect(context.getClass()).toBe(TestController);
    expect(context.getHandler()).toBe('findAll');
    expect(context.getRequest()).toBeInstanceOf(Request);
  });

  test('should transform response with TransformInterceptor', async () => {
    @Controller('/test')
    class TestController {
      @UseInterceptors(TransformInterceptor)
      @Get()
      findAll() {
        return { items: [1, 2, 3] };
      }
    }

    router.registerController(TestController);
    const app = router.build();

    const res = await app.request('/test');
    const body = await res.json();

    expect(body.wrapped).toBe(true);
    expect(body.data).toEqual({ items: [1, 2, 3] });
  });

  test('should execute interceptors in onion order', async () => {
    const order: string[] = [];

    class OuterInterceptor implements NestInterceptor {
      async intercept(_ctx: ExecutionContext, next: CallHandler): Promise<unknown> {
        order.push('outer-before');
        const result = await next.handle();
        order.push('outer-after');
        return result;
      }
    }

    class InnerInterceptor implements NestInterceptor {
      async intercept(_ctx: ExecutionContext, next: CallHandler): Promise<unknown> {
        order.push('inner-before');
        const result = await next.handle();
        order.push('inner-after');
        return result;
      }
    }

    @Controller('/test')
    class TestController {
      @UseInterceptors(OuterInterceptor, InnerInterceptor)
      @Get()
      findAll() {
        order.push('handler');
        return { success: true };
      }
    }

    router.registerController(TestController);
    const app = router.build();

    await app.request('/test');

    expect(order).toEqual([
      'outer-before',
      'inner-before',
      'handler',
      'inner-after',
      'outer-after',
    ]);
  });

  test('should allow interceptor to short-circuit (cache)', async () => {
    let handlerCalled = false;

    @Controller('/test')
    class TestController {
      @UseInterceptors(new CacheInterceptor({ cached: true }))
      @Get()
      findAll() {
        handlerCalled = true;
        return { fresh: true };
      }
    }

    router.registerController(TestController);
    const app = router.build();

    const res = await app.request('/test');
    const body = await res.json();

    expect(body.cached).toBe(true);
    expect(handlerCalled).toBe(false);
  });

  test('should chain multiple transformations', async () => {
    class AddAInterceptor implements NestInterceptor {
      async intercept(_ctx: ExecutionContext, next: CallHandler): Promise<unknown> {
        const result = (await next.handle()) as object;
        return { ...result, a: true };
      }
    }

    class AddBInterceptor implements NestInterceptor {
      async intercept(_ctx: ExecutionContext, next: CallHandler): Promise<unknown> {
        const result = (await next.handle()) as object;
        return { ...result, b: true };
      }
    }

    @Controller('/test')
    class TestController {
      @UseInterceptors(AddAInterceptor, AddBInterceptor)
      @Get()
      findAll() {
        return { original: true };
      }
    }

    router.registerController(TestController);
    const app = router.build();

    const res = await app.request('/test');
    const body = await res.json();

    expect(body.original).toBe(true);
    expect(body.a).toBe(true);
    expect(body.b).toBe(true);
  });

  test('should execute interceptors in order: global -> controller -> method', async () => {
    const order: string[] = [];

    class GlobalInterceptor implements NestInterceptor {
      async intercept(_ctx: ExecutionContext, next: CallHandler): Promise<unknown> {
        order.push('global-before');
        const result = await next.handle();
        order.push('global-after');
        return result;
      }
    }

    class ControllerInterceptor implements NestInterceptor {
      async intercept(_ctx: ExecutionContext, next: CallHandler): Promise<unknown> {
        order.push('controller-before');
        const result = await next.handle();
        order.push('controller-after');
        return result;
      }
    }

    class MethodInterceptor implements NestInterceptor {
      async intercept(_ctx: ExecutionContext, next: CallHandler): Promise<unknown> {
        order.push('method-before');
        const result = await next.handle();
        order.push('method-after');
        return result;
      }
    }

    @UseInterceptors(ControllerInterceptor)
    @Controller('/test')
    class TestController {
      @UseInterceptors(MethodInterceptor)
      @Get()
      findAll() {
        order.push('handler');
        return { success: true };
      }
    }

    router.useGlobalInterceptors(new GlobalInterceptor());
    router.registerController(TestController);
    const app = router.build();

    await app.request('/test');

    expect(order).toEqual([
      'global-before',
      'controller-before',
      'method-before',
      'handler',
      'method-after',
      'controller-after',
      'global-after',
    ]);
  });
});

// =============================================================================
// Tests: Combined Guards + Interceptors + Pipes
// =============================================================================

describe('Combined Guards, Interceptors, and Pipes', () => {
  let container: Container;
  let router: Router;

  beforeEach(() => {
    container = new Container();
    router = new Router(container);
    TrackerGuard.reset();
    TrackerInterceptor.reset();
    TrackerPipe.reset();
  });

  test('should execute in order: pipes -> guards -> interceptors -> handler', async () => {
    const order: string[] = [];

    class OrderGuard implements CanActivate {
      canActivate(): boolean {
        order.push('guard');
        return true;
      }
    }

    class OrderInterceptor implements NestInterceptor {
      async intercept(_ctx: ExecutionContext, next: CallHandler): Promise<unknown> {
        order.push('interceptor-before');
        const result = await next.handle();
        order.push('interceptor-after');
        return result;
      }
    }

    class OrderPipe implements PipeTransform {
      transform(value: unknown): unknown {
        order.push('pipe');
        return value;
      }
    }

    @Controller('/test')
    class TestController {
      @UseGuards(OrderGuard)
      @UseInterceptors(OrderInterceptor)
      @UsePipes(OrderPipe)
      @Get()
      findAll(@Query('q') q: string) {
        order.push('handler');
        return { q };
      }
    }

    router.registerController(TestController);
    const app = router.build();

    await app.request('/test?q=test');

    expect(order).toEqual(['pipe', 'guard', 'interceptor-before', 'handler', 'interceptor-after']);
  });

  test('should run pipes but not interceptors if guard denies', async () => {
    const order: string[] = [];

    class DenyingGuard implements CanActivate {
      canActivate(): boolean {
        order.push('guard');
        return false;
      }
    }

    class OrderInterceptor implements NestInterceptor {
      async intercept(_ctx: ExecutionContext, next: CallHandler): Promise<unknown> {
        order.push('interceptor');
        return next.handle();
      }
    }

    class OrderPipe implements PipeTransform {
      transform(value: unknown): unknown {
        order.push('pipe');
        return value;
      }
    }

    @Controller('/test')
    class TestController {
      @UseGuards(DenyingGuard)
      @UseInterceptors(OrderInterceptor)
      @UsePipes(OrderPipe)
      @Get()
      findAll(@Query('q') q: string) {
        order.push('handler');
        return { q };
      }
    }

    router.registerController(TestController);
    const app = router.build();

    const res = await app.request('/test?q=test');

    expect(res.status).toBe(403);
    expect(order).toEqual(['pipe', 'guard']);
  });

  test('should work with global, controller, and method level decorators', async () => {
    const order: string[] = [];

    class GlobalGuard implements CanActivate {
      canActivate(): boolean {
        order.push('global-guard');
        return true;
      }
    }

    class ControllerGuard implements CanActivate {
      canActivate(): boolean {
        order.push('controller-guard');
        return true;
      }
    }

    class GlobalInterceptor implements NestInterceptor {
      async intercept(_ctx: ExecutionContext, next: CallHandler): Promise<unknown> {
        order.push('global-interceptor-before');
        const result = await next.handle();
        order.push('global-interceptor-after');
        return result;
      }
    }

    class MethodInterceptor implements NestInterceptor {
      async intercept(_ctx: ExecutionContext, next: CallHandler): Promise<unknown> {
        order.push('method-interceptor-before');
        const result = await next.handle();
        order.push('method-interceptor-after');
        return result;
      }
    }

    class GlobalPipe implements PipeTransform {
      transform(value: unknown): unknown {
        order.push('global-pipe');
        return value;
      }
    }

    @UseGuards(ControllerGuard)
    @Controller('/test')
    class TestController {
      @UseInterceptors(MethodInterceptor)
      @Get()
      findAll(@Query('q') q: string) {
        order.push('handler');
        return { q };
      }
    }

    router.useGlobalGuards(new GlobalGuard());
    router.useGlobalInterceptors(new GlobalInterceptor());
    router.useGlobalPipes(new GlobalPipe());
    router.registerController(TestController);
    const app = router.build();

    await app.request('/test?q=test');

    expect(order).toEqual([
      'global-pipe',
      'global-guard',
      'controller-guard',
      'global-interceptor-before',
      'method-interceptor-before',
      'handler',
      'method-interceptor-after',
      'global-interceptor-after',
    ]);
  });

  test('should handle interceptor transforming response with pipes applied', async () => {
    @Controller('/test')
    class TestController {
      @UseInterceptors(TransformInterceptor)
      @UsePipes(ParseIntPipe)
      @Get()
      findAll(@Query('id') id: number) {
        return { id, type: typeof id };
      }
    }

    router.registerController(TestController);
    const app = router.build();

    const res = await app.request('/test?id=42');
    const body = await res.json();

    expect(body.wrapped).toBe(true);
    expect(body.data.id).toBe(42);
    expect(body.data.type).toBe('number');
  });

  test('should return validation error even with interceptors', async () => {
    @Controller('/test')
    class TestController {
      @UseInterceptors(TransformInterceptor)
      @UsePipes(ParseIntPipe)
      @Get()
      findAll(@Query('id') id: number) {
        return { id };
      }
    }

    router.registerController(TestController);
    const app = router.build();

    const res = await app.request('/test?id=invalid');

    expect(res.status).toBe(400);
    const body = await res.json();
    expect(body.message).toContain('Validation failed');
  });

  test('param-level pipes: @Param("id", ParseIntPipe) applies ParseIntPipe after shared pipes', async () => {
    @Controller('/test')
    class TestController {
      @Get('/:id')
      findOne(@Param('id', ParseIntPipe) id: number) {
        return { id, type: typeof id };
      }
    }

    router.registerController(TestController);
    const app = router.build();

    const res = await app.request('/test/42');
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.id).toBe(42);
    expect(body.type).toBe('number');

    const badRes = await app.request('/test/abc');
    expect(badRes.status).toBe(400);
  });

  test('param-level pipes: execution order includes param pipes after method pipes', async () => {
    const order: string[] = [];

    class MethodPipe implements PipeTransform {
      transform(value: unknown): unknown {
        order.push('pipe:method');
        return value;
      }
    }

    class ParamPipe implements PipeTransform {
      transform(value: unknown): unknown {
        order.push('pipe:param');
        return value;
      }
    }

    @Controller('/test')
    class TestController {
      @UsePipes(MethodPipe)
      @Get('/:id')
      findOne(@Param('id', ParamPipe) id: string) {
        order.push('handler');
        return { id };
      }
    }

    router.registerController(TestController);
    const app = router.build();

    await app.request('/test/123');

    expect(order).toEqual(['pipe:method', 'pipe:param', 'handler']);
  });

  test('param-level pipes: multiple param pipes chain correctly', async () => {
    const order: string[] = [];
    class FirstPipe implements PipeTransform {
      transform(value: unknown): unknown {
        order.push('param-pipe-1');
        return value;
      }
    }
    class SecondPipe implements PipeTransform {
      transform(value: unknown): unknown {
        order.push('param-pipe-2');
        return value;
      }
    }

    @Controller('/test')
    class TestController {
      @Get('/:id')
      findOne(@Param('id', FirstPipe, SecondPipe, ParseIntPipe) id: number) {
        order.push('handler');
        return { id, type: typeof id };
      }
    }

    router.registerController(TestController);
    const app = router.build();

    const res = await app.request('/test/99');
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.id).toBe(99);
    expect(body.type).toBe('number');
    expect(order).toEqual(['param-pipe-1', 'param-pipe-2', 'handler']);
  });
});

// =============================================================================
// Tests: Exception Filters
// =============================================================================

describe('Exception Filters', () => {
  describe('@Catch decorator', () => {
    test('should store catch types on filter class', () => {
      @Catch(NotFoundException)
      class NotFoundFilter implements ExceptionFilter {
        catch(exception: NotFoundException) {
          return { error: exception.message };
        }
      }

      const types = getCatchTypes(NotFoundFilter);
      expect(types).toEqual([NotFoundException]);
    });

    test('should support multiple exception types', () => {
      @Catch(NotFoundException, BadRequestException)
      class MultiFilter implements ExceptionFilter {
        catch(exception: HttpException) {
          return { error: exception.message };
        }
      }

      const types = getCatchTypes(MultiFilter);
      expect(types).toEqual([NotFoundException, BadRequestException]);
    });

    test('should return empty array when catching all exceptions', () => {
      @Catch()
      class AllExceptionsFilter implements ExceptionFilter {
        catch() {
          return { error: 'Something went wrong' };
        }
      }

      const types = getCatchTypes(AllExceptionsFilter);
      expect(types).toEqual([]);
    });
  });

  describe('shouldFilterCatch', () => {
    test('should return true when filter catches the exception type', () => {
      @Catch(NotFoundException)
      class NotFoundFilter implements ExceptionFilter {
        catch() {
          return {};
        }
      }

      const filter = new NotFoundFilter();
      expect(shouldFilterCatch(filter, new NotFoundException())).toBe(true);
    });

    test('should return false when filter does not catch the exception type', () => {
      @Catch(NotFoundException)
      class NotFoundFilter implements ExceptionFilter {
        catch() {
          return {};
        }
      }

      const filter = new NotFoundFilter();
      expect(shouldFilterCatch(filter, new BadRequestException())).toBe(false);
    });

    test('should return true when filter catches all exceptions (empty @Catch)', () => {
      @Catch()
      class AllFilter implements ExceptionFilter {
        catch() {
          return {};
        }
      }

      const filter = new AllFilter();
      expect(shouldFilterCatch(filter, new NotFoundException())).toBe(true);
      expect(shouldFilterCatch(filter, new BadRequestException())).toBe(true);
      expect(shouldFilterCatch(filter, new Error('any error'))).toBe(true);
    });

    test('should work with filter class (not instance)', () => {
      @Catch(NotFoundException)
      class NotFoundFilter implements ExceptionFilter {
        catch() {
          return {};
        }
      }

      expect(shouldFilterCatch(NotFoundFilter, new NotFoundException())).toBe(true);
      expect(shouldFilterCatch(NotFoundFilter, new BadRequestException())).toBe(false);
    });
  });

  describe('@UseFilters decorator', () => {
    test('should store filters at method level', () => {
      class TestFilter implements ExceptionFilter {
        catch() {
          return {};
        }
      }

      @Controller('/test')
      class TestController {
        @UseFilters(TestFilter)
        @Get()
        findAll() {
          return [];
        }
      }

      const filters = getMethodFilters(TestController, 'findAll');
      expect(filters).toHaveLength(1);
      expect(filters[0]).toBe(TestFilter);
    });

    test('should store filters at controller level', () => {
      class TestFilter implements ExceptionFilter {
        catch() {
          return {};
        }
      }

      @UseFilters(TestFilter)
      @Controller('/test')
      class TestController {
        @Get()
        findAll() {
          return [];
        }
      }

      const filters = getControllerFilters(TestController);
      expect(filters).toHaveLength(1);
      expect(filters[0]).toBe(TestFilter);
    });

    test('should support filter instances', () => {
      class TestFilter implements ExceptionFilter {
        constructor(public message: string) {}
        catch() {
          return { message: this.message };
        }
      }

      const filterInstance = new TestFilter('custom message');

      @Controller('/test')
      class TestController {
        @UseFilters(filterInstance)
        @Get()
        findAll() {
          return [];
        }
      }

      const filters = getMethodFilters(TestController, 'findAll');
      expect(filters).toHaveLength(1);
      expect(filters[0]).toBe(filterInstance);
      expect((filters[0] as TestFilter).message).toBe('custom message');
    });

    test('should support multiple filters', () => {
      class Filter1 implements ExceptionFilter {
        catch() {
          return {};
        }
      }
      class Filter2 implements ExceptionFilter {
        catch() {
          return {};
        }
      }

      @Controller('/test')
      class TestController {
        @UseFilters(Filter1, Filter2)
        @Get()
        findAll() {
          return [];
        }
      }

      const filters = getMethodFilters(TestController, 'findAll');
      expect(filters).toHaveLength(2);
      expect(filters[0]).toBe(Filter1);
      expect(filters[1]).toBe(Filter2);
    });
  });

  describe('getAllFiltersForMethod', () => {
    test('should return method filters first, then controller filters', () => {
      class MethodFilter implements ExceptionFilter {
        catch() {
          return {};
        }
      }
      class ControllerFilter implements ExceptionFilter {
        catch() {
          return {};
        }
      }

      @UseFilters(ControllerFilter)
      @Controller('/test')
      class TestController {
        @UseFilters(MethodFilter)
        @Get()
        findAll() {
          return [];
        }
      }

      const filters = getAllFiltersForMethod(TestController, 'findAll');
      expect(filters).toHaveLength(2);
      // Method filters first (closest to handler)
      expect(filters[0]).toBe(MethodFilter);
      expect(filters[1]).toBe(ControllerFilter);
    });
  });
});

// =============================================================================
// Tests: Exception Filter HTTP Integration
// =============================================================================

describe('Exception Filter HTTP Integration', () => {
  let container: Container;
  let router: Router;

  beforeEach(() => {
    container = new Container();
    router = new Router(container);
  });

  test('should handle HttpException with default handler', async () => {
    @Controller('/test')
    class TestController {
      @Get()
      findAll() {
        throw new NotFoundException('Resource not found');
      }
    }

    router.registerController(TestController);
    const app = router.build();

    const res = await app.request('/test');
    const body = await res.json();

    expect(res.status).toBe(404);
    expect(body.statusCode).toBe(404);
    expect(body.message).toBe('Resource not found');
  });

  test('should handle BadRequestException', async () => {
    @Controller('/test')
    class TestController {
      @Get()
      findAll() {
        throw new BadRequestException('Invalid input');
      }
    }

    router.registerController(TestController);
    const app = router.build();

    const res = await app.request('/test');
    const body = await res.json();

    expect(res.status).toBe(400);
    expect(body.statusCode).toBe(400);
    expect(body.message).toBe('Invalid input');
  });

  test('should handle HttpException with custom response', async () => {
    @Controller('/test')
    class TestController {
      @Get()
      findAll() {
        throw new BadRequestException('Validation failed', {
          statusCode: 400,
          message: 'Validation failed',
          errors: ['email is required', 'name is too short'],
        });
      }
    }

    router.registerController(TestController);
    const app = router.build();

    const res = await app.request('/test');
    const body = await res.json();

    expect(res.status).toBe(400);
    expect(body.errors).toEqual(['email is required', 'name is too short']);
  });

  test('should use exception filter to catch HttpException', async () => {
    @Catch(NotFoundException)
    class NotFoundFilter implements ExceptionFilter<NotFoundException> {
      catch(exception: NotFoundException) {
        return {
          status: 404,
          error: 'Custom not found',
          originalMessage: exception.message,
        };
      }
    }

    @Controller('/test')
    class TestController {
      @UseFilters(NotFoundFilter)
      @Get()
      findAll() {
        throw new NotFoundException('User not found');
      }
    }

    router.registerController(TestController);
    const app = router.build();

    const res = await app.request('/test');
    const body = await res.json();

    expect(res.status).toBe(404);
    expect(body.error).toBe('Custom not found');
    expect(body.originalMessage).toBe('User not found');
  });

  test('should use controller-level filter', async () => {
    @Catch(HttpException)
    class HttpExceptionFilter implements ExceptionFilter<HttpException> {
      catch(exception: HttpException) {
        return {
          status: exception.getStatus(),
          customError: true,
          message: exception.message,
        };
      }
    }

    @UseFilters(HttpExceptionFilter)
    @Controller('/test')
    class TestController {
      @Get()
      findAll() {
        throw new NotFoundException('Not found');
      }

      @Get('/other')
      other() {
        throw new BadRequestException('Bad request');
      }
    }

    router.registerController(TestController);
    const app = router.build();

    const res1 = await app.request('/test');
    const body1 = await res1.json();
    expect(res1.status).toBe(404);
    expect(body1.customError).toBe(true);
    expect(body1.message).toBe('Not found');

    const res2 = await app.request('/test/other');
    const body2 = await res2.json();
    expect(res2.status).toBe(400);
    expect(body2.customError).toBe(true);
    expect(body2.message).toBe('Bad request');
  });

  test('should use global filter', async () => {
    @Catch()
    class GlobalFilter implements ExceptionFilter {
      catch(exception: unknown) {
        const httpException = exception instanceof HttpException ? exception : null;
        return {
          status: httpException?.getStatus() ?? 500,
          globallyHandled: true,
          message: httpException?.message ?? 'Unknown error',
        };
      }
    }

    @Controller('/test')
    class TestController {
      @Get()
      findAll() {
        throw new NotFoundException('Not found');
      }
    }

    router.useGlobalFilters(new GlobalFilter());
    router.registerController(TestController);
    const app = router.build();

    const res = await app.request('/test');
    const body = await res.json();

    expect(res.status).toBe(404);
    expect(body.globallyHandled).toBe(true);
    expect(body.message).toBe('Not found');
  });

  test('should execute filters in order: method -> controller -> global', async () => {
    const order: string[] = [];

    @Catch(BadRequestException)
    class MethodFilter implements ExceptionFilter {
      catch(_exception: BadRequestException) {
        order.push('method');
        return { status: 400, handledBy: 'method' };
      }
    }

    @Catch(NotFoundException)
    class ControllerFilter implements ExceptionFilter {
      catch(_exception: NotFoundException) {
        order.push('controller');
        return { status: 404, handledBy: 'controller' };
      }
    }

    @Catch()
    class GlobalFilter implements ExceptionFilter {
      catch() {
        order.push('global');
        return { status: 500, handledBy: 'global' };
      }
    }

    @UseFilters(ControllerFilter)
    @Controller('/test')
    class TestController {
      @UseFilters(MethodFilter)
      @Get('/bad')
      badRequest() {
        throw new BadRequestException();
      }

      @UseFilters(MethodFilter)
      @Get('/notfound')
      notFound() {
        throw new NotFoundException();
      }

      @Get('/other')
      other() {
        throw new ForbiddenException();
      }
    }

    router.useGlobalFilters(new GlobalFilter());
    router.registerController(TestController);
    const app = router.build();

    // Method filter should handle BadRequestException
    order.length = 0;
    const res1 = await app.request('/test/bad');
    const body1 = await res1.json();
    expect(body1.handledBy).toBe('method');
    expect(order).toEqual(['method']);

    // Controller filter should handle NotFoundException (method filter doesn't catch it)
    order.length = 0;
    const res2 = await app.request('/test/notfound');
    const body2 = await res2.json();
    expect(body2.handledBy).toBe('controller');
    expect(order).toEqual(['controller']);

    // Global filter should handle ForbiddenException (no method/controller filter catches it)
    order.length = 0;
    const res3 = await app.request('/test/other');
    const body3 = await res3.json();
    expect(body3.handledBy).toBe('global');
    expect(order).toEqual(['global']);
  });

  test('should throw ForbiddenException when guard returns false', async () => {
    class DenyGuard implements CanActivate {
      canActivate(): boolean {
        return false;
      }
    }

    @Catch(ForbiddenException)
    class ForbiddenFilter implements ExceptionFilter<ForbiddenException> {
      catch(exception: ForbiddenException) {
        return {
          status: 403,
          customForbidden: true,
          message: exception.message,
        };
      }
    }

    @Controller('/test')
    class TestController {
      @UseFilters(ForbiddenFilter)
      @UseGuards(DenyGuard)
      @Get()
      findAll() {
        return { data: 'secret' };
      }
    }

    router.registerController(TestController);
    const app = router.build();

    const res = await app.request('/test');
    const body = await res.json();

    expect(res.status).toBe(403);
    expect(body.customForbidden).toBe(true);
    expect(body.message).toBe('Forbidden');
  });

  test('should return 500 for unhandled errors when no filter catches', async () => {
    @Controller('/test')
    class TestController {
      @Get()
      findAll() {
        throw new Error('Unexpected error');
      }
    }

    router.registerController(TestController);
    const app = router.build();

    const res = await app.request('/test');
    const body = await res.json();

    expect(res.status).toBe(500);
    expect(body.statusCode).toBe(500);
    expect(body.message).toBe('Internal Server Error');
  });

  test('should still handle ValidationError from pipes', async () => {
    @Controller('/test')
    class TestController {
      @UsePipes(ParseIntPipe)
      @Get()
      findAll(@Query('id') id: number) {
        return { id };
      }
    }

    router.registerController(TestController);
    const app = router.build();

    const res = await app.request('/test?id=invalid');
    const body = await res.json();

    expect(res.status).toBe(400);
    expect(body.message).toContain('Validation failed');
  });

  test('should handle error thrown by filter itself', async () => {
    @Catch(NotFoundException)
    class BrokenFilter implements ExceptionFilter {
      catch(): never {
        throw new Error('Filter crashed!');
      }
    }

    @Controller('/test')
    class TestController {
      @UseFilters(BrokenFilter)
      @Get()
      findAll() {
        throw new NotFoundException('Not found');
      }
    }

    router.registerController(TestController);
    const app = router.build();

    const res = await app.request('/test');
    const body = await res.json();

    // When filter throws, fall through to default HttpException handler
    // The original NotFoundException still gets handled properly
    expect(res.status).toBe(404);
    expect(body.statusCode).toBe(404);
    expect(body.message).toBe('Not found');
  });

  test('should return 500 when filter throws and original error is not HttpException', async () => {
    @Catch(Error)
    class BrokenFilter implements ExceptionFilter {
      catch(): never {
        throw new Error('Filter crashed!');
      }
    }

    @Controller('/test')
    class TestController {
      @UseFilters(BrokenFilter)
      @Get()
      findAll() {
        throw new Error('Random error');
      }
    }

    router.registerController(TestController);
    const app = router.build();

    const res = await app.request('/test');
    const body = await res.json();

    // When filter throws and original error is not HttpException,
    // fall through to default 500 handler
    expect(res.status).toBe(500);
    expect(body.statusCode).toBe(500);
    expect(body.message).toBe('Internal Server Error');
  });

  test('should resolve filter from DI container when registered', async () => {
    // A service that the filter depends on
    class LogService {
      logs: string[] = [];
      log(msg: string) {
        this.logs.push(msg);
      }
    }

    @Catch(NotFoundException)
    class LoggingFilter implements ExceptionFilter {
      constructor(private logService: LogService) {}

      catch(exception: NotFoundException) {
        this.logService.log(`Caught: ${exception.message}`);
        return {
          status: 404,
          logged: true,
          message: exception.message,
        };
      }
    }

    @Controller('/test')
    class TestController {
      @UseFilters(LoggingFilter)
      @Get()
      findAll() {
        throw new NotFoundException('Resource missing');
      }
    }

    // Register the service and filter with the container
    const logService = new LogService();
    container.register({ token: LogService, useValue: logService });
    container.register(LoggingFilter);

    router.registerController(TestController);
    const app = router.build();

    const res = await app.request('/test');
    const body = await res.json();

    expect(res.status).toBe(404);
    expect(body.logged).toBe(true);
    expect(body.message).toBe('Resource missing');
    expect(logService.logs).toContain('Caught: Resource missing');
  });
});
