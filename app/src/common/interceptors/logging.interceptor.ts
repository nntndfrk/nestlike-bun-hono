import type { CallHandler, ExecutionContext, NestInterceptor } from '@nest-bun/core';

/**
 * Interceptor that logs request timing.
 * Demonstrates before/after handler execution.
 */
export class LoggingInterceptor implements NestInterceptor {
  async intercept(context: ExecutionContext, next: CallHandler): Promise<unknown> {
    const request = context.getRequest();
    const method = request.method;
    const url = request.url;
    const start = Date.now();

    console.log(`[LoggingInterceptor] --> ${method} ${url}`);

    const result = await next.handle();

    const duration = Date.now() - start;
    console.log(`[LoggingInterceptor] <-- ${method} ${url} (${duration}ms)`);

    return result;
  }
}
