import type { CallHandler, ExecutionContext, NestInterceptor } from '@nest-bun/core';

/**
 * Interceptor that wraps response in a standard format.
 * Demonstrates response transformation.
 */
export class TransformInterceptor implements NestInterceptor {
  async intercept(_context: ExecutionContext, next: CallHandler): Promise<unknown> {
    const result = await next.handle();

    return {
      success: true,
      data: result,
      timestamp: new Date().toISOString(),
    };
  }
}
