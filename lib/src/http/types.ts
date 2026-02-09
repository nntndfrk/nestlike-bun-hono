import type { Context } from 'hono';
import type { HttpMethod, ParamType } from '../constants';
import type { Type } from '../container';
import type { PipeType } from '../pipeline/types';

/**
 * Route metadata stored by HTTP method decorators
 */
export interface RouteMetadata {
  /** HTTP method (get, post, put, patch, delete) */
  method: HttpMethod;
  /** Route path (e.g., '/', '/:id') */
  path: string;
  /** Method name on the controller class */
  methodName: string | symbol;
}

/**
 * Controller metadata stored by @Controller decorator
 */
export interface ControllerMetadata {
  /** Route prefix for all routes in this controller */
  prefix: string;
}

/**
 * Options for @Controller decorator
 */
export interface ControllerOptions {
  /** Route prefix (default: '') */
  prefix?: string;
}

/**
 * Handler function signature
 */
export type RouteHandler = (c: Context) => Response | Promise<Response>;

/**
 * Registered controller with its metadata
 */
export interface ControllerRegistration {
  /** Controller class */
  controller: Type;
  /** Controller metadata */
  metadata: ControllerMetadata;
  /** Route metadata for each decorated method */
  routes: RouteMetadata[];
}

/**
 * Parameter metadata stored by parameter decorators (@Param, @Query, @Body, etc.)
 */
export interface ParamMetadata {
  /** Parameter index in the method signature */
  index: number;
  /** Type of parameter extraction */
  type: ParamType;
  /** Optional: specific key to extract (e.g., 'id' for @Param('id')) */
  name?: string;
  /** Optional: param-level pipes (run after global/controller/method pipes) */
  pipes?: PipeType[];
}
