import type { CallHandler, ExecutionContext, NestInterceptor } from '@nest-bun/core';

/**
 * Interceptor that adds timing information to the response.
 */
export class TimingInterceptor implements NestInterceptor {
  async intercept(_context: ExecutionContext, next: CallHandler): Promise<unknown> {
    const start = Date.now();
    const result = await next.handle();
    const duration = Date.now() - start;

    // If result is an object, add timing info
    if (typeof result === 'object' && result !== null) {
      return { ...result, _meta: { duration: `${duration}ms` } };
    }

    return result;
  }
}
