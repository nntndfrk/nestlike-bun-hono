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
