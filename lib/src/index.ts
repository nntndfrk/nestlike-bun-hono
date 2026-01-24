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
export type {
  ArgumentMetadata,
  PipeMetadata,
  PipeTransform,
  PipeType,
  ZodLikeSchema,
} from './pipeline';
export {
  DefaultValuePipe,
  getAllPipesForMethod,
  getControllerPipes,
  getMethodPipes,
  ParseBoolPipe,
  ParseFloatPipe,
  ParseIntPipe,
  RequiredPipe,
  UsePipes,
  ValidationError,
  ZodValidationPipe,
} from './pipeline';
