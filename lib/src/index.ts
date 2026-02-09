import 'reflect-metadata';

export type { INestApplication, ListenOptions } from './application';
export { NestApplication } from './application';
// Re-export constants
export { HttpMethod, METADATA_KEYS, ParamType, Scope } from './constants';
// Re-export container
export type {
  InjectableOptions,
  InjectionTokenOptions,
  InjectMetadata,
  ProviderOptions,
  Token,
  Type,
} from './container';
export {
  Container,
  getScope,
  Inject,
  Injectable,
  InjectionToken,
  isInjectable,
} from './container';
// Re-export errors (HTTP exceptions)
export {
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
} from './errors';
// Re-export factory and application
export { NestFactory } from './factory';
// Re-export HTTP
export type {
  ControllerMetadata,
  ControllerOptions,
  ControllerRegistration,
  ParamMetadata,
  RouteHandler,
  RouteMetadata,
} from './http';
export {
  App,
  Body,
  Controller,
  Delete,
  Get,
  getControllerMetadata,
  getParamMetadata,
  getRoutes,
  Head,
  Headers,
  isController,
  Options,
  Param,
  Patch,
  Post,
  Put,
  Query,
  Req,
  Router,
} from './http';
// Re-export lifecycle hooks
export type {
  BeforeApplicationShutdown,
  OnApplicationBootstrap,
  OnApplicationShutdown,
  OnModuleDestroy,
  OnModuleInit,
} from './lifecycle';
export {
  hasBeforeApplicationShutdown,
  hasOnApplicationBootstrap,
  hasOnApplicationShutdown,
  hasOnModuleDestroy,
  hasOnModuleInit,
} from './lifecycle';

// Re-export module system
export type { ModuleMetadata, ModuleOptions } from './module';
export { getModuleMetadata, isModule, Module, ModuleLoader } from './module';

// Re-export pipeline (pipes, guards, interceptors, filters)
export type {
  ArgumentMetadata,
  CallHandler,
  CanActivate,
  ExceptionFilter,
  ExecutionContext,
  FilterMetadata,
  FilterType,
  GuardMetadata,
  GuardType,
  InterceptorMetadata,
  InterceptorType,
  NestInterceptor,
  PipeMetadata,
  PipeTransform,
  PipeType,
  ZodLikeSchema,
} from './pipeline';
export {
  AllExceptionsFilter,
  Catch,
  DefaultValuePipe,
  getAllFiltersForMethod,
  getAllGuardsForMethod,
  getAllInterceptorsForMethod,
  getAllPipesForMethod,
  getCatchTypes,
  getControllerFilters,
  getControllerGuards,
  getControllerInterceptors,
  getControllerPipes,
  getMethodFilters,
  getMethodGuards,
  getMethodInterceptors,
  getMethodPipes,
  instantiateFilter,
  ParseBoolPipe,
  ParseFloatPipe,
  ParseIntPipe,
  RequiredPipe,
  shouldFilterCatch,
  UseFilters,
  UseGuards,
  UseInterceptors,
  UsePipe,
  UsePipes,
  ValidationError,
  ZodValidationPipe,
} from './pipeline';
