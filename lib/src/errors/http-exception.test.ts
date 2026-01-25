import { describe, expect, test } from 'bun:test';
import {
  BadGatewayException,
  BadRequestException,
  ConflictException,
  ForbiddenException,
  GatewayTimeoutException,
  GoneException,
  HttpException,
  InternalServerErrorException,
  MethodNotAllowedException,
  NotAcceptableException,
  NotFoundException,
  NotImplementedException,
  PayloadTooLargeException,
  RequestTimeoutException,
  ServiceUnavailableException,
  TooManyRequestsException,
  UnauthorizedException,
  UnprocessableEntityException,
  UnsupportedMediaTypeException,
} from './http-exception';

describe('HttpException', () => {
  describe('base class', () => {
    test('should create exception with message and status code', () => {
      const exception = new HttpException('Something went wrong', 500);

      expect(exception.message).toBe('Something went wrong');
      expect(exception.statusCode).toBe(500);
      expect(exception.getStatus()).toBe(500);
      expect(exception.name).toBe('HttpException');
    });

    test('should create exception with custom response', () => {
      const customResponse = {
        statusCode: 400,
        message: 'Validation failed',
        errors: ['email is required'],
      };

      const exception = new HttpException('Validation failed', 400, customResponse);

      expect(exception.getResponse()).toEqual(customResponse);
    });

    test('should return default response when no custom response provided', () => {
      const exception = new HttpException('Not found', 404);

      expect(exception.getResponse()).toEqual({
        statusCode: 404,
        message: 'Not found',
      });
    });

    test('should be instance of Error', () => {
      const exception = new HttpException('Error', 500);

      expect(exception).toBeInstanceOf(Error);
      expect(exception).toBeInstanceOf(HttpException);
    });

    test('should maintain proper prototype chain', () => {
      const exception = new HttpException('Error', 500);

      expect(exception instanceof HttpException).toBe(true);
    });
  });

  describe('4xx Client Error Exceptions', () => {
    test('BadRequestException - 400', () => {
      const exception = new BadRequestException();

      expect(exception.getStatus()).toBe(400);
      expect(exception.message).toBe('Bad Request');
      expect(exception.name).toBe('BadRequestException');
      expect(exception).toBeInstanceOf(HttpException);
    });

    test('BadRequestException with custom message', () => {
      const exception = new BadRequestException('Invalid input');

      expect(exception.message).toBe('Invalid input');
      expect(exception.getResponse()).toEqual({
        statusCode: 400,
        message: 'Invalid input',
      });
    });

    test('BadRequestException with custom response', () => {
      const response = { errors: ['email is required'] };
      const exception = new BadRequestException('Validation failed', response);

      expect(exception.getResponse()).toBe(response);
    });

    test('UnauthorizedException - 401', () => {
      const exception = new UnauthorizedException();

      expect(exception.getStatus()).toBe(401);
      expect(exception.message).toBe('Unauthorized');
      expect(exception.name).toBe('UnauthorizedException');
      expect(exception).toBeInstanceOf(HttpException);
    });

    test('ForbiddenException - 403', () => {
      const exception = new ForbiddenException();

      expect(exception.getStatus()).toBe(403);
      expect(exception.message).toBe('Forbidden');
      expect(exception.name).toBe('ForbiddenException');
      expect(exception).toBeInstanceOf(HttpException);
    });

    test('NotFoundException - 404', () => {
      const exception = new NotFoundException();

      expect(exception.getStatus()).toBe(404);
      expect(exception.message).toBe('Not Found');
      expect(exception.name).toBe('NotFoundException');
      expect(exception).toBeInstanceOf(HttpException);
    });

    test('NotFoundException with custom message', () => {
      const exception = new NotFoundException('User not found');

      expect(exception.message).toBe('User not found');
    });

    test('MethodNotAllowedException - 405', () => {
      const exception = new MethodNotAllowedException();

      expect(exception.getStatus()).toBe(405);
      expect(exception.message).toBe('Method Not Allowed');
      expect(exception.name).toBe('MethodNotAllowedException');
      expect(exception).toBeInstanceOf(HttpException);
    });

    test('NotAcceptableException - 406', () => {
      const exception = new NotAcceptableException();

      expect(exception.getStatus()).toBe(406);
      expect(exception.message).toBe('Not Acceptable');
      expect(exception.name).toBe('NotAcceptableException');
      expect(exception).toBeInstanceOf(HttpException);
    });

    test('RequestTimeoutException - 408', () => {
      const exception = new RequestTimeoutException();

      expect(exception.getStatus()).toBe(408);
      expect(exception.message).toBe('Request Timeout');
      expect(exception.name).toBe('RequestTimeoutException');
      expect(exception).toBeInstanceOf(HttpException);
    });

    test('ConflictException - 409', () => {
      const exception = new ConflictException();

      expect(exception.getStatus()).toBe(409);
      expect(exception.message).toBe('Conflict');
      expect(exception.name).toBe('ConflictException');
      expect(exception).toBeInstanceOf(HttpException);
    });

    test('GoneException - 410', () => {
      const exception = new GoneException();

      expect(exception.getStatus()).toBe(410);
      expect(exception.message).toBe('Gone');
      expect(exception.name).toBe('GoneException');
      expect(exception).toBeInstanceOf(HttpException);
    });

    test('PayloadTooLargeException - 413', () => {
      const exception = new PayloadTooLargeException();

      expect(exception.getStatus()).toBe(413);
      expect(exception.message).toBe('Payload Too Large');
      expect(exception.name).toBe('PayloadTooLargeException');
      expect(exception).toBeInstanceOf(HttpException);
    });

    test('UnsupportedMediaTypeException - 415', () => {
      const exception = new UnsupportedMediaTypeException();

      expect(exception.getStatus()).toBe(415);
      expect(exception.message).toBe('Unsupported Media Type');
      expect(exception.name).toBe('UnsupportedMediaTypeException');
      expect(exception).toBeInstanceOf(HttpException);
    });

    test('UnprocessableEntityException - 422', () => {
      const exception = new UnprocessableEntityException();

      expect(exception.getStatus()).toBe(422);
      expect(exception.message).toBe('Unprocessable Entity');
      expect(exception.name).toBe('UnprocessableEntityException');
      expect(exception).toBeInstanceOf(HttpException);
    });

    test('TooManyRequestsException - 429', () => {
      const exception = new TooManyRequestsException();

      expect(exception.getStatus()).toBe(429);
      expect(exception.message).toBe('Too Many Requests');
      expect(exception.name).toBe('TooManyRequestsException');
      expect(exception).toBeInstanceOf(HttpException);
    });
  });

  describe('5xx Server Error Exceptions', () => {
    test('InternalServerErrorException - 500', () => {
      const exception = new InternalServerErrorException();

      expect(exception.getStatus()).toBe(500);
      expect(exception.message).toBe('Internal Server Error');
      expect(exception.name).toBe('InternalServerErrorException');
      expect(exception).toBeInstanceOf(HttpException);
    });

    test('NotImplementedException - 501', () => {
      const exception = new NotImplementedException();

      expect(exception.getStatus()).toBe(501);
      expect(exception.message).toBe('Not Implemented');
      expect(exception.name).toBe('NotImplementedException');
      expect(exception).toBeInstanceOf(HttpException);
    });

    test('BadGatewayException - 502', () => {
      const exception = new BadGatewayException();

      expect(exception.getStatus()).toBe(502);
      expect(exception.message).toBe('Bad Gateway');
      expect(exception.name).toBe('BadGatewayException');
      expect(exception).toBeInstanceOf(HttpException);
    });

    test('ServiceUnavailableException - 503', () => {
      const exception = new ServiceUnavailableException();

      expect(exception.getStatus()).toBe(503);
      expect(exception.message).toBe('Service Unavailable');
      expect(exception.name).toBe('ServiceUnavailableException');
      expect(exception).toBeInstanceOf(HttpException);
    });

    test('GatewayTimeoutException - 504', () => {
      const exception = new GatewayTimeoutException();

      expect(exception.getStatus()).toBe(504);
      expect(exception.message).toBe('Gateway Timeout');
      expect(exception.name).toBe('GatewayTimeoutException');
      expect(exception).toBeInstanceOf(HttpException);
    });
  });

  describe('inheritance', () => {
    test('all exceptions should be instances of HttpException and Error', () => {
      const exceptions = [
        new BadRequestException(),
        new UnauthorizedException(),
        new ForbiddenException(),
        new NotFoundException(),
        new MethodNotAllowedException(),
        new NotAcceptableException(),
        new RequestTimeoutException(),
        new ConflictException(),
        new GoneException(),
        new PayloadTooLargeException(),
        new UnsupportedMediaTypeException(),
        new UnprocessableEntityException(),
        new TooManyRequestsException(),
        new InternalServerErrorException(),
        new NotImplementedException(),
        new BadGatewayException(),
        new ServiceUnavailableException(),
        new GatewayTimeoutException(),
      ];

      for (const exception of exceptions) {
        expect(exception).toBeInstanceOf(Error);
        expect(exception).toBeInstanceOf(HttpException);
      }
    });
  });
});
