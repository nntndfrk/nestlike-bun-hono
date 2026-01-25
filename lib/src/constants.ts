/**
 * Metadata keys used by decorators throughout the framework.
 * These keys are used with Reflect.defineMetadata and Reflect.getMetadata.
 */
export const METADATA_KEYS = {
  // IoC / DI
  INJECTABLE: 'nestbun:injectable',
  INJECT: 'nestbun:inject',
  SCOPE: 'nestbun:scope',

  // Module system
  MODULE: 'nestbun:module',
  MODULE_PROVIDERS: 'nestbun:module:providers',
  MODULE_CONTROLLERS: 'nestbun:module:controllers',
  MODULE_IMPORTS: 'nestbun:module:imports',
  MODULE_EXPORTS: 'nestbun:module:exports',

  // HTTP layer
  CONTROLLER: 'nestbun:controller',
  ROUTES: 'nestbun:routes',
  ROUTE_METHOD: 'nestbun:route:method',
  ROUTE_PATH: 'nestbun:route:path',

  // Parameter decorators
  PARAMS: 'nestbun:params',
  PARAM_TYPE: 'nestbun:param:type',

  // Pipeline
  PIPES: 'nestbun:pipes',
  GUARDS: 'nestbun:guards',
  INTERCEPTORS: 'nestbun:interceptors',
  FILTERS: 'nestbun:filters',
  CATCH: 'nestbun:catch',
} as const;

/**
 * Provider scope options
 */
export enum Scope {
  /** Single instance shared across the entire application (default) */
  SINGLETON = 'singleton',
  /** New instance created for each injection */
  TRANSIENT = 'transient',
  /** New instance created for each request */
  REQUEST = 'request',
}

/**
 * HTTP methods supported by the framework
 */
export enum HttpMethod {
  GET = 'get',
  POST = 'post',
  PUT = 'put',
  PATCH = 'patch',
  DELETE = 'delete',
  OPTIONS = 'options',
  HEAD = 'head',
}

/**
 * Parameter types for extraction
 */
export enum ParamType {
  BODY = 'body',
  QUERY = 'query',
  PARAM = 'param',
  HEADERS = 'headers',
  REQUEST = 'request',
  RESPONSE = 'response',
}
