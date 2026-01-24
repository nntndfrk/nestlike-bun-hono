import type { ParamType } from '../constants';
import type { Type } from '../container/types';

/**
 * Metadata about the argument being processed by a pipe.
 * Provides context for the transformation.
 */
export interface ArgumentMetadata {
  /**
   * Type of the parameter (body, query, param, etc.)
   */
  type: ParamType;

  /**
   * The metatype (class) of the parameter, if available.
   * This is the TypeScript type reflected at runtime.
   */
  metatype?: Type;

  /**
   * The name of the parameter (e.g., 'id' for @Param('id')).
   * Undefined when extracting the entire object.
   */
  data?: string;
}

/**
 * Interface that must be implemented by all pipes.
 *
 * Pipes transform input data before it reaches the route handler.
 * They can be used for validation, transformation, or any preprocessing.
 *
 * @example
 * ```typescript
 * class ParseIntPipe implements PipeTransform<string, number> {
 *   transform(value: string, metadata: ArgumentMetadata): number {
 *     const parsed = parseInt(value, 10);
 *     if (isNaN(parsed)) {
 *       throw new BadRequestException('Validation failed');
 *     }
 *     return parsed;
 *   }
 * }
 * ```
 */
export interface PipeTransform<T = unknown, R = unknown> {
  /**
   * Transform the input value.
   *
   * @param value - The value to transform
   * @param metadata - Metadata about the argument
   * @returns The transformed value (can be a Promise for async pipes)
   */
  transform(value: T, metadata: ArgumentMetadata): R | Promise<R>;
}

/**
 * A pipe can be either a class (to be instantiated) or an instance.
 */
export type PipeType = Type<PipeTransform> | PipeTransform;

/**
 * Metadata stored by @UsePipes decorator
 */
export interface PipeMetadata {
  /**
   * Array of pipes to apply (classes or instances)
   */
  pipes: PipeType[];
}
