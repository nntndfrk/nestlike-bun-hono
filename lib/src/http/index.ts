// Re-export Hono as App for consumers who don't want to import hono directly
export { Hono as App } from 'hono';
export {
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
} from './decorators';
export { Router } from './router';
export type {
  ControllerMetadata,
  ControllerOptions,
  ControllerRegistration,
  ParamMetadata,
  RouteHandler,
  RouteMetadata,
} from './types';
