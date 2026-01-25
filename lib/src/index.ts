import 'reflect-metadata';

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
// Re-export factory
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
// Re-export module system
export type { ModuleMetadata, ModuleOptions } from './module';
export { getModuleMetadata, isModule, Module, ModuleLoader } from './module';
// Re-export pipeline (pipes)
// Re-export pipeline (guards)
// Re-export pipeline (interceptors)
export type {
  ArgumentMetadata,
  CallHandler,
  CanActivate,
  ExecutionContext,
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
  DefaultValuePipe,
  getAllGuardsForMethod,
  getAllInterceptorsForMethod,
  getAllPipesForMethod,
  getControllerGuards,
  getControllerInterceptors,
  getControllerPipes,
  getMethodGuards,
  getMethodInterceptors,
  getMethodPipes,
  ParseBoolPipe,
  ParseFloatPipe,
  ParseIntPipe,
  RequiredPipe,
  UseGuards,
  UseInterceptors,
  UsePipes,
  ValidationError,
  ZodValidationPipe,
} from './pipeline';
