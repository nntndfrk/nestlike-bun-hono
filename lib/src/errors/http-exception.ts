/**
 * Base HTTP exception class.
 * All framework HTTP exceptions extend this class.
 *
 * @example
 * ```typescript
 * // Throw with just a message
 * throw new HttpException('Something went wrong', 500);
 *
 * // Throw with custom response body
 * throw new HttpException('Validation failed', 400, {
 *   statusCode: 400,
 *   message: 'Validation failed',
 *   errors: ['email is required', 'name must be at least 2 characters']
 * });
 * ```
 */
export class HttpException extends Error {
  constructor(
    message: string,
    public readonly statusCode: number,
    public readonly response?: unknown
  ) {
    super(message);
    this.name = 'HttpException';
    // Maintain proper prototype chain for instanceof checks
    Object.setPrototypeOf(this, new.target.prototype);
  }

  /**
   * Get the HTTP status code.
   */
  getStatus(): number {
    return this.statusCode;
  }

  /**
   * Get the response body to send to the client.
   * If a custom response was provided, returns that.
   * Otherwise, returns a default response object.
   */
  getResponse(): unknown {
    return (
      this.response ?? {
        statusCode: this.statusCode,
        message: this.message,
      }
    );
  }
}

// =============================================================================
// 4xx Client Error Exceptions
// =============================================================================

/**
 * Exception for 400 Bad Request errors.
 * Used when the server cannot process the request due to client error.
 *
 * @example
 * ```typescript
 * throw new BadRequestException('Invalid input');
 * throw new BadRequestException('Validation failed', { errors: ['email is required'] });
 * ```
 */
export class BadRequestException extends HttpException {
  constructor(message = 'Bad Request', response?: unknown) {
    super(message, 400, response);
    this.name = 'BadRequestException';
  }
}

/**
 * Exception for 401 Unauthorized errors.
 * Used when authentication is required but missing or invalid.
 *
 * @example
 * ```typescript
 * throw new UnauthorizedException('Invalid credentials');
 * throw new UnauthorizedException('Token expired');
 * ```
 */
export class UnauthorizedException extends HttpException {
  constructor(message = 'Unauthorized', response?: unknown) {
    super(message, 401, response);
    this.name = 'UnauthorizedException';
  }
}

/**
 * Exception for 403 Forbidden errors.
 * Used when the user is authenticated but lacks permission.
 *
 * @example
 * ```typescript
 * throw new ForbiddenException('Access denied');
 * throw new ForbiddenException('Insufficient permissions');
 * ```
 */
export class ForbiddenException extends HttpException {
  constructor(message = 'Forbidden', response?: unknown) {
    super(message, 403, response);
    this.name = 'ForbiddenException';
  }
}

/**
 * Exception for 404 Not Found errors.
 * Used when the requested resource does not exist.
 *
 * @example
 * ```typescript
 * throw new NotFoundException('User not found');
 * throw new NotFoundException(`Product with id ${id} not found`);
 * ```
 */
export class NotFoundException extends HttpException {
  constructor(message = 'Not Found', response?: unknown) {
    super(message, 404, response);
    this.name = 'NotFoundException';
  }
}

/**
 * Exception for 405 Method Not Allowed errors.
 * Used when the HTTP method is not supported for the resource.
 *
 * @example
 * ```typescript
 * throw new MethodNotAllowedException('DELETE is not allowed on this resource');
 * ```
 */
export class MethodNotAllowedException extends HttpException {
  constructor(message = 'Method Not Allowed', response?: unknown) {
    super(message, 405, response);
    this.name = 'MethodNotAllowedException';
  }
}

/**
 * Exception for 406 Not Acceptable errors.
 * Used when the server cannot produce a response matching the Accept headers.
 *
 * @example
 * ```typescript
 * throw new NotAcceptableException('Cannot produce application/xml');
 * ```
 */
export class NotAcceptableException extends HttpException {
  constructor(message = 'Not Acceptable', response?: unknown) {
    super(message, 406, response);
    this.name = 'NotAcceptableException';
  }
}

/**
 * Exception for 408 Request Timeout errors.
 * Used when the server times out waiting for the request.
 *
 * @example
 * ```typescript
 * throw new RequestTimeoutException('Request took too long');
 * ```
 */
export class RequestTimeoutException extends HttpException {
  constructor(message = 'Request Timeout', response?: unknown) {
    super(message, 408, response);
    this.name = 'RequestTimeoutException';
  }
}

/**
 * Exception for 409 Conflict errors.
 * Used when the request conflicts with the current state of the resource.
 *
 * @example
 * ```typescript
 * throw new ConflictException('Email already exists');
 * throw new ConflictException('Resource version mismatch');
 * ```
 */
export class ConflictException extends HttpException {
  constructor(message = 'Conflict', response?: unknown) {
    super(message, 409, response);
    this.name = 'ConflictException';
  }
}

/**
 * Exception for 410 Gone errors.
 * Used when the resource is no longer available and will not be available again.
 *
 * @example
 * ```typescript
 * throw new GoneException('This API version has been retired');
 * ```
 */
export class GoneException extends HttpException {
  constructor(message = 'Gone', response?: unknown) {
    super(message, 410, response);
    this.name = 'GoneException';
  }
}

/**
 * Exception for 413 Payload Too Large errors.
 * Used when the request payload exceeds the server's limits.
 *
 * @example
 * ```typescript
 * throw new PayloadTooLargeException('File size exceeds 10MB limit');
 * ```
 */
export class PayloadTooLargeException extends HttpException {
  constructor(message = 'Payload Too Large', response?: unknown) {
    super(message, 413, response);
    this.name = 'PayloadTooLargeException';
  }
}

/**
 * Exception for 415 Unsupported Media Type errors.
 * Used when the Content-Type is not supported by the server.
 *
 * @example
 * ```typescript
 * throw new UnsupportedMediaTypeException('Only application/json is supported');
 * ```
 */
export class UnsupportedMediaTypeException extends HttpException {
  constructor(message = 'Unsupported Media Type', response?: unknown) {
    super(message, 415, response);
    this.name = 'UnsupportedMediaTypeException';
  }
}

/**
 * Exception for 422 Unprocessable Entity errors.
 * Used when the request is well-formed but contains semantic errors.
 *
 * @example
 * ```typescript
 * throw new UnprocessableEntityException('Cannot process this entity');
 * throw new UnprocessableEntityException('Validation failed', { errors: validationErrors });
 * ```
 */
export class UnprocessableEntityException extends HttpException {
  constructor(message = 'Unprocessable Entity', response?: unknown) {
    super(message, 422, response);
    this.name = 'UnprocessableEntityException';
  }
}

/**
 * Exception for 429 Too Many Requests errors.
 * Used for rate limiting.
 *
 * @example
 * ```typescript
 * throw new TooManyRequestsException('Rate limit exceeded. Try again in 60 seconds.');
 * ```
 */
export class TooManyRequestsException extends HttpException {
  constructor(message = 'Too Many Requests', response?: unknown) {
    super(message, 429, response);
    this.name = 'TooManyRequestsException';
  }
}

// =============================================================================
// 5xx Server Error Exceptions
// =============================================================================

/**
 * Exception for 500 Internal Server Error.
 * Used for unexpected server-side errors.
 *
 * @example
 * ```typescript
 * throw new InternalServerErrorException('An unexpected error occurred');
 * ```
 */
export class InternalServerErrorException extends HttpException {
  constructor(message = 'Internal Server Error', response?: unknown) {
    super(message, 500, response);
    this.name = 'InternalServerErrorException';
  }
}

/**
 * Exception for 501 Not Implemented errors.
 * Used when the server does not support the functionality required to fulfill the request.
 *
 * @example
 * ```typescript
 * throw new NotImplementedException('This feature is not yet implemented');
 * ```
 */
export class NotImplementedException extends HttpException {
  constructor(message = 'Not Implemented', response?: unknown) {
    super(message, 501, response);
    this.name = 'NotImplementedException';
  }
}

/**
 * Exception for 502 Bad Gateway errors.
 * Used when the server received an invalid response from an upstream server.
 *
 * @example
 * ```typescript
 * throw new BadGatewayException('Upstream service unavailable');
 * ```
 */
export class BadGatewayException extends HttpException {
  constructor(message = 'Bad Gateway', response?: unknown) {
    super(message, 502, response);
    this.name = 'BadGatewayException';
  }
}

/**
 * Exception for 503 Service Unavailable errors.
 * Used when the server is temporarily unable to handle the request.
 *
 * @example
 * ```typescript
 * throw new ServiceUnavailableException('Server is under maintenance');
 * ```
 */
export class ServiceUnavailableException extends HttpException {
  constructor(message = 'Service Unavailable', response?: unknown) {
    super(message, 503, response);
    this.name = 'ServiceUnavailableException';
  }
}

/**
 * Exception for 504 Gateway Timeout errors.
 * Used when the server did not receive a timely response from an upstream server.
 *
 * @example
 * ```typescript
 * throw new GatewayTimeoutException('Upstream service timed out');
 * ```
 */
export class GatewayTimeoutException extends HttpException {
  constructor(message = 'Gateway Timeout', response?: unknown) {
    super(message, 504, response);
    this.name = 'GatewayTimeoutException';
  }
}
