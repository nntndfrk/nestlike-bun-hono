// biome-ignore assist/source/organizeImports: ignore
import 'reflect-metadata';

import { beforeEach, describe, expect, test } from 'bun:test';

import { ParamType } from '../constants';
import { Container } from '../container';
import { Body, Controller, Get, Post, Query } from '../http/decorators';
import { Router } from '../http/router';
import { UsePipes, getAllPipesForMethod, getControllerPipes, getMethodPipes } from './decorators';
import type { ArgumentMetadata, PipeTransform } from './types';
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
