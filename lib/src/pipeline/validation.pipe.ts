import type { ArgumentMetadata, PipeTransform } from './types';

/**
 * Error thrown when validation fails.
 * This will be caught by the framework's error handling layer.
 */
export class ValidationError extends Error {
  constructor(
    message: string,
    public readonly errors: unknown
  ) {
    super(message);
    this.name = 'ValidationError';
  }
}

/**
 * Minimal Zod schema interface.
 * This allows the pipe to work without a hard dependency on Zod.
 * Any schema implementing safeParse() will work.
 */
export interface ZodLikeSchema<T = unknown> {
  safeParse(data: unknown):
    | {
        success: true;
        data: T;
      }
    | {
        success: false;
        error: {
          format(): unknown;
          issues?: unknown[];
        };
      };
}

/**
 * Validation pipe that uses Zod schemas for validation and transformation.
 *
 * This pipe validates input data against a Zod schema and returns
 * the parsed/transformed data. If validation fails, it throws a
 * ValidationError with detailed error information.
 *
 * @example
 * ```typescript
 * import { z } from 'zod';
 *
 * const CreateUserSchema = z.object({
 *   name: z.string().min(1),
 *   email: z.string().email(),
 *   age: z.number().optional(),
 * });
 *
 * @Controller('/users')
 * class UserController {
 *   @Post()
 *   @UsePipes(new ZodValidationPipe(CreateUserSchema))
 *   create(@Body() dto: z.infer<typeof CreateUserSchema>) {
 *     return this.userService.create(dto);
 *   }
 * }
 * ```
 */
export class ZodValidationPipe<T = unknown> implements PipeTransform<unknown, T> {
  constructor(private readonly schema: ZodLikeSchema<T>) {}

  transform(value: unknown, _metadata: ArgumentMetadata): T {
    const result = this.schema.safeParse(value);

    if (!result.success) {
      throw new ValidationError('Validation failed', result.error.format());
    }

    return result.data;
  }
}

/**
 * Pipe that parses string values to integers.
 * Commonly used for route parameters.
 *
 * @example
 * ```typescript
 * @Controller('/users')
 * class UserController {
 *   @Get('/:id')
 *   findOne(@Param('id', ParseIntPipe) id: number) {
 *     return this.userService.findOne(id);
 *   }
 * }
 * ```
 */
export class ParseIntPipe implements PipeTransform<string, number> {
  transform(value: string, metadata: ArgumentMetadata): number {
    const parsed = Number.parseInt(value, 10);

    if (Number.isNaN(parsed)) {
      const paramName = metadata.data ? `"${metadata.data}"` : 'value';
      throw new ValidationError(`Validation failed: ${paramName} is not a valid integer`, {
        value,
        expected: 'integer',
      });
    }

    return parsed;
  }
}

/**
 * Pipe that parses string values to floats.
 *
 * @example
 * ```typescript
 * @Get('/price/:amount')
 * getPrice(@Param('amount', ParseFloatPipe) amount: number) { ... }
 * ```
 */
export class ParseFloatPipe implements PipeTransform<string, number> {
  transform(value: string, metadata: ArgumentMetadata): number {
    const parsed = Number.parseFloat(value);

    if (Number.isNaN(parsed)) {
      const paramName = metadata.data ? `"${metadata.data}"` : 'value';
      throw new ValidationError(`Validation failed: ${paramName} is not a valid number`, {
        value,
        expected: 'number',
      });
    }

    return parsed;
  }
}

/**
 * Pipe that parses string values to booleans.
 * Accepts: 'true', '1', 'yes' → true
 *          'false', '0', 'no' → false
 *
 * @example
 * ```typescript
 * @Get()
 * findAll(@Query('active', ParseBoolPipe) active: boolean) { ... }
 * ```
 */
export class ParseBoolPipe implements PipeTransform<string, boolean> {
  private readonly trueValues = ['true', '1', 'yes'];
  private readonly falseValues = ['false', '0', 'no'];

  transform(value: string, metadata: ArgumentMetadata): boolean {
    if (value === null || value === undefined) {
      const paramName = metadata.data ? `"${metadata.data}"` : 'value';
      throw new ValidationError(`Validation failed: ${paramName} is not a valid boolean`, {
        value,
        expected: 'boolean (true/false, 1/0, yes/no)',
      });
    }

    const normalized = value.toLowerCase();

    if (this.trueValues.includes(normalized)) {
      return true;
    }

    if (this.falseValues.includes(normalized)) {
      return false;
    }

    const paramName = metadata.data ? `"${metadata.data}"` : 'value';
    throw new ValidationError(`Validation failed: ${paramName} is not a valid boolean`, {
      value,
      expected: 'boolean (true/false, 1/0, yes/no)',
    });
  }
}

/**
 * Pipe that ensures a value is not null or undefined.
 * Useful for required parameters.
 *
 * @example
 * ```typescript
 * @Get()
 * search(@Query('q', RequiredPipe) query: string) { ... }
 * ```
 */
export class RequiredPipe implements PipeTransform {
  transform(value: unknown, metadata: ArgumentMetadata): unknown {
    if (value === null || value === undefined || value === '') {
      const paramName = metadata.data ? `"${metadata.data}"` : 'value';
      throw new ValidationError(`Validation failed: ${paramName} is required`, {
        expected: 'non-empty value',
      });
    }

    return value;
  }
}

/**
 * Pipe that provides a default value when the input is null or undefined.
 *
 * @example
 * ```typescript
 * @Get()
 * findAll(@Query('page', new DefaultValuePipe(1)) page: number) { ... }
 * ```
 */
export class DefaultValuePipe<T = unknown> implements PipeTransform {
  constructor(private readonly defaultValue: T) {}

  transform(value: unknown, _metadata: ArgumentMetadata): unknown {
    if (value === null || value === undefined || value === '') {
      return this.defaultValue;
    }

    return value;
  }
}
