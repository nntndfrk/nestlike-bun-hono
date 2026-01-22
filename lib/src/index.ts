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
  RouteHandler,
  RouteMetadata,
} from './http';
export {
  Controller,
  Delete,
  Get,
  getControllerMetadata,
  getRoutes,
  Head,
  isController,
  Options,
  Patch,
  Post,
  Put,
  Router,
} from './http';
