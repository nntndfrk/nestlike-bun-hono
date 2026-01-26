import {
  Catch,
  type ExceptionFilter,
  type ExecutionContext,
  NotFoundException,
} from '@nest-bun/core';

/**
 * Exception filter for NotFoundException.
 * Demonstrates custom error response formatting.
 */
@Catch(NotFoundException)
export class NotFoundExceptionFilter implements ExceptionFilter<NotFoundException> {
  catch(exception: NotFoundException, _context: ExecutionContext) {
    return {
      status: 404,
      error: 'Resource Not Found',
      message: exception.message,
      timestamp: new Date().toISOString(),
    };
  }
}
