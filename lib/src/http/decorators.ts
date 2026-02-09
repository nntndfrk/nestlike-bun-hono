import 'reflect-metadata';
import { HttpMethod, METADATA_KEYS, ParamType, Scope } from '../constants';
import type { PipeType } from '../pipeline/types';
import type { ControllerOptions, ParamMetadata, RouteMetadata } from './types';

/**
 * Marks a class as a controller.
 * Controllers handle incoming HTTP requests and return responses.
 *
 * This decorator automatically marks the class as injectable (like @Injectable()),
 * so you don't need to use both decorators together.
 *
 * @param prefixOrOptions - Route prefix string or options object
 *
 * @example
 * ```typescript
 * @Controller('/users')
 * class UserController {
 *   constructor(private userService: UserService) {}
 *
 *   @Get()
 *   findAll() { return this.userService.findAll(); }
 *
 *   @Get('/:id')
 *   findOne(@Param('id') id: string) { return this.userService.findOne(id); }
 * }
 * ```
 */
export function Controller(prefixOrOptions?: string | ControllerOptions): ClassDecorator {
  return (target: object) => {
    const prefix =
      typeof prefixOrOptions === 'string' ? prefixOrOptions : (prefixOrOptions?.prefix ?? '');

    // Normalize prefix - ensure it starts with / if not empty
    const normalizedPrefix = prefix && !prefix.startsWith('/') ? `/${prefix}` : prefix;

    // Mark as controller
    Reflect.defineMetadata(METADATA_KEYS.CONTROLLER, { prefix: normalizedPrefix }, target);

    // Also mark as injectable so DI works without needing @Injectable()
    // Controllers are always singletons (one instance per module)
    Reflect.defineMetadata(METADATA_KEYS.INJECTABLE, true, target);
    Reflect.defineMetadata(METADATA_KEYS.SCOPE, Scope.SINGLETON, target);
  };
}

/**
 * Creates an HTTP method decorator
 */
function createMethodDecorator(method: HttpMethod) {
  return (path = ''): MethodDecorator => {
    return (target: object, propertyKey: string | symbol, _descriptor: PropertyDescriptor) => {
      // Normalize path
      const normalizedPath = path && !path.startsWith('/') ? `/${path}` : path;

      // Get existing routes or create new array
      const routes: RouteMetadata[] =
        Reflect.getMetadata(METADATA_KEYS.ROUTES, target.constructor) || [];

      // Add this route
      routes.push({
        method,
        path: normalizedPath,
        methodName: propertyKey,
      });

      // Store routes on the class (not the prototype)
      Reflect.defineMetadata(METADATA_KEYS.ROUTES, routes, target.constructor);
    };
  };
}

/**
 * Marks a method as a GET endpoint.
 *
 * @param path - Route path (default: '')
 *
 * @example
 * ```typescript
 * @Get()
 * findAll() { return []; }
 *
 * @Get('/:id')
 * findOne() { return {}; }
 * ```
 */
export const Get = createMethodDecorator(HttpMethod.GET);

/**
 * Marks a method as a POST endpoint.
 *
 * @param path - Route path (default: '')
 *
 * @example
 * ```typescript
 * @Post()
 * create() { return {}; }
 * ```
 */
export const Post = createMethodDecorator(HttpMethod.POST);

/**
 * Marks a method as a PUT endpoint.
 *
 * @param path - Route path (default: '')
 *
 * @example
 * ```typescript
 * @Put('/:id')
 * update() { return {}; }
 * ```
 */
export const Put = createMethodDecorator(HttpMethod.PUT);

/**
 * Marks a method as a PATCH endpoint.
 *
 * @param path - Route path (default: '')
 *
 * @example
 * ```typescript
 * @Patch('/:id')
 * partialUpdate() { return {}; }
 * ```
 */
export const Patch = createMethodDecorator(HttpMethod.PATCH);

/**
 * Marks a method as a DELETE endpoint.
 *
 * @param path - Route path (default: '')
 *
 * @example
 * ```typescript
 * @Delete('/:id')
 * remove() { return {}; }
 * ```
 */
export const Delete = createMethodDecorator(HttpMethod.DELETE);

/**
 * Marks a method as an OPTIONS endpoint.
 *
 * @param path - Route path (default: '')
 */
export const Options = createMethodDecorator(HttpMethod.OPTIONS);

/**
 * Marks a method as a HEAD endpoint.
 *
 * @param path - Route path (default: '')
 */
export const Head = createMethodDecorator(HttpMethod.HEAD);

/**
 * Helper to check if a class is decorated with @Controller
 */
export function isController(target: object): boolean {
  return Reflect.hasMetadata(METADATA_KEYS.CONTROLLER, target);
}

/**
 * Helper to get controller metadata
 */
export function getControllerMetadata(target: object): { prefix: string } | undefined {
  return Reflect.getMetadata(METADATA_KEYS.CONTROLLER, target);
}

/**
 * Helper to get route metadata for a controller
 */
export function getRoutes(target: object): RouteMetadata[] {
  return Reflect.getMetadata(METADATA_KEYS.ROUTES, target) || [];
}

// =============================================================================
// Parameter Decorators
// =============================================================================

/**
 * Creates a parameter decorator for extracting values from the request.
 * Accepts optional name and/or param-level pipes: @Param('id', ParseIntPipe), @Body(ZodValidationPipe).
 *
 * @param type - Type of parameter extraction (BODY, QUERY, PARAM, etc.)
 */
function createParamDecorator(type: ParamType) {
  return (nameOrPipe?: string | PipeType, ...pipes: PipeType[]): ParameterDecorator => {
    return (target: object, propertyKey: string | symbol | undefined, parameterIndex: number) => {
      if (propertyKey === undefined) {
        throw new Error('Parameter decorators can only be used on method parameters');
      }

      // Determine name vs pipe from first argument
      let name: string | undefined;
      let allPipes: PipeType[];

      if (typeof nameOrPipe === 'string') {
        name = nameOrPipe;
        allPipes = pipes;
      } else if (nameOrPipe !== undefined) {
        name = undefined;
        allPipes = [nameOrPipe, ...pipes];
      } else {
        name = undefined;
        allPipes = pipes;
      }

      const metadataKey = `${METADATA_KEYS.PARAMS}:${String(propertyKey)}`;
      const existingParams: ParamMetadata[] =
        Reflect.getMetadata(metadataKey, target.constructor) || [];

      existingParams.push({
        index: parameterIndex,
        type,
        name,
        ...(allPipes.length > 0 ? { pipes: allPipes } : {}),
      });

      Reflect.defineMetadata(metadataKey, existingParams, target.constructor);
    };
  };
}

/**
 * Extracts a route parameter from the request.
 *
 * @param name - Parameter name to extract. If not provided, returns all params.
 *
 * @example
 * ```typescript
 * @Get('/:id')
 * findOne(@Param('id') id: string) {
 *   return this.service.findOne(id);
 * }
 *
 * @Get('/:category/:id')
 * find(@Param() params: { category: string; id: string }) {
 *   return this.service.find(params.category, params.id);
 * }
 * ```
 */
export const Param = createParamDecorator(ParamType.PARAM);

/**
 * Extracts query parameters from the request URL.
 *
 * @param name - Query parameter name to extract. If not provided, returns all query params.
 *
 * @example
 * ```typescript
 * @Get()
 * findAll(@Query('page') page: string, @Query('limit') limit: string) {
 *   return this.service.findAll({ page, limit });
 * }
 *
 * @Get()
 * search(@Query() query: { q: string; page?: string }) {
 *   return this.service.search(query);
 * }
 * ```
 */
export const Query = createParamDecorator(ParamType.QUERY);

/**
 * Extracts the request body (parsed as JSON).
 *
 * @example
 * ```typescript
 * @Post()
 * create(@Body() data: CreateUserDto) {
 *   return this.service.create(data);
 * }
 * ```
 */
export const Body = createParamDecorator(ParamType.BODY);

/**
 * Extracts headers from the request.
 *
 * @param name - Header name to extract. If not provided, returns all headers.
 *
 * @example
 * ```typescript
 * @Get()
 * check(@Headers('authorization') auth: string) {
 *   return this.service.verify(auth);
 * }
 *
 * @Get()
 * inspect(@Headers() headers: Record<string, string>) {
 *   return headers;
 * }
 * ```
 */
export const Headers = createParamDecorator(ParamType.HEADERS);

/**
 * Injects the raw Hono context object.
 *
 * @example
 * ```typescript
 * @Get()
 * handle(@Req() ctx: Context) {
 *   return ctx.json({ url: ctx.req.url });
 * }
 * ```
 */
export const Req = createParamDecorator(ParamType.REQUEST);

/**
 * Helper to get parameter metadata for a specific method
 *
 * @param target - Controller class
 * @param methodName - Method name
 * @returns Array of parameter metadata sorted by index
 */
export function getParamMetadata(target: object, methodName: string | symbol): ParamMetadata[] {
  const metadataKey = `${METADATA_KEYS.PARAMS}:${String(methodName)}`;
  const params: ParamMetadata[] = Reflect.getMetadata(metadataKey, target) || [];

  // Sort by parameter index to ensure correct order
  return params.sort((a, b) => a.index - b.index);
}
