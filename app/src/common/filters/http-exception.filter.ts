import { Catch, type ExceptionFilter, type ExecutionContext, HttpException } from '@nest-bun/core';

/**
 * Exception filter that catches all HttpExceptions.
 * Provides a consistent error response format.
 */
@Catch(HttpException)
export class HttpExceptionFilter implements ExceptionFilter<HttpException> {
  catch(exception: HttpException, context: ExecutionContext) {
    const request = context.getRequest();

    return {
      status: exception.getStatus(),
      error: exception.name,
      message: exception.message,
      path: new URL(request.url).pathname,
      timestamp: new Date().toISOString(),
    };
  }
}
