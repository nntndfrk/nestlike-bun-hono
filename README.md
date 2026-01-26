# NestBun

A minimal NestJS-like framework built with Bun and Hono, featuring IoC/DI, decorators, HTTP routing, and a modular architecture.

## Features

### IoC Container
- **Dependency Injection** - Automatic constructor injection with `@Injectable()`
- **InjectionToken** - Type-safe tokens for interface injection
- **Scopes** - Singleton (default) and Transient lifetime management
- **Provider Types** - Class, value, factory, and alias providers
- **Circular Detection** - Automatic circular dependency detection

### HTTP Layer
- **Controllers** - `@Controller()` decorator with route prefixes
- **Route Decorators** - `@Get()`, `@Post()`, `@Put()`, `@Patch()`, `@Delete()`, `@Head()`, `@Options()`
- **Parameter Decorators** - `@Body()`, `@Param()`, `@Query()`, `@Headers()`, `@Req()`
- **Hono Integration** - Built on the fast Hono framework

### Module System
- **Modules** - `@Module()` decorator for organizing providers and controllers
- **Module Imports** - Share providers between modules with imports/exports
- **NestFactory** - Clean bootstrap API with `NestFactory.create()`
- **Circular Module Detection** - Prevents circular module dependencies

### Pipes
- **Validation Pipes** - `@UsePipes()` decorator for method/controller/global levels
- **Built-in Pipes** - `ParseIntPipe`, `ParseFloatPipe`, `ParseBoolPipe`, `RequiredPipe`, `DefaultValuePipe`
- **Zod Integration** - `ZodValidationPipe` for schema-based validation
- **Custom Pipes** - Implement `PipeTransform` interface for custom logic
- **Execution Order** - Global → Controller → Method pipe chain

### Guards
- **Access Control** - `@UseGuards()` decorator for authentication/authorization
- **CanActivate Interface** - Return `true` to allow, `false` to deny (403 Forbidden)
- **ExecutionContext** - Access request, handler, and controller info
- **Execution Order** - Global → Controller → Method (fail-fast on first deny)

### Interceptors
- **Request/Response Interception** - `@UseInterceptors()` decorator
- **NestInterceptor Interface** - Execute code before and after handler
- **Response Transformation** - Wrap, modify, or cache responses
- **Onion Pattern** - Interceptors wrap each other in execution order

### Exception Handling
- **HttpException Hierarchy** - `HttpException`, `NotFoundException`, `BadRequestException`, etc.
- **Exception Filters** - `@UseFilters()` decorator with `ExceptionFilter` interface
- **@Catch Decorator** - Specify which exceptions a filter handles
- **Built-in Filter** - `AllExceptionsFilter` for consistent error responses
- **Filter Execution Order** - Method → Controller → Global

### Application & Lifecycle
- **NestApplication** - Application wrapper with `app.listen()`, `app.close()`, `app.get()`
- **Lifecycle Hooks** - `OnModuleInit`, `OnApplicationBootstrap`, `OnModuleDestroy`, `OnApplicationShutdown`
- **Graceful Shutdown** - `app.enableShutdownHooks()` for SIGTERM/SIGINT handling
- **Global Middleware** - `app.useGlobalPipes()`, `app.useGlobalGuards()`, etc.

## Project Structure

```
nest-bun/
├── lib/                    # @nest-bun/core framework
│   └── src/
│       ├── container/      # IoC container & DI decorators
│       ├── http/           # Router, controllers & route decorators
│       ├── module/         # Module system & loader
│       ├── pipeline/       # Pipes, guards, interceptors, filters
│       ├── lifecycle/      # Lifecycle hook interfaces & guards
│       ├── application.ts  # NestApplication wrapper
│       ├── factory.ts      # NestFactory bootstrap
│       ├── constants.ts    # Metadata keys, enums
│       └── index.ts        # Public exports
├── app/                    # Demo application (NestJS-style structure)
│   └── src/
│       ├── main.ts         # Bootstrap entry point
│       ├── app.module.ts   # Root module
│       ├── common/         # Shared utilities
│       │   ├── guards/     # AuthGuard, AdminGuard
│       │   ├── interceptors/ # Logging, Transform, Timing
│       │   ├── filters/    # Exception filters
│       │   └── pipes/      # Custom pipes (TrimPipe)
│       ├── shared/         # Shared services module
│       │   ├── shared.module.ts
│       │   └── logger.service.ts
│       ├── users/          # Users feature module
│       │   ├── users.module.ts
│       │   ├── users.controller.ts
│       │   ├── users.service.ts
│       │   ├── users.repository.ts
│       │   └── dto/
│       ├── products/       # Products feature module
│       │   ├── products.module.ts
│       │   ├── products.controller.ts
│       │   ├── products.service.ts
│       │   └── dto/
│       ├── admin/          # Admin feature module
│       │   ├── admin.module.ts
│       │   ├── admin.controller.ts
│       │   └── admin.service.ts
│       ├── health/         # Health check module
│       │   ├── health.module.ts
│       │   └── health.controller.ts
│       └── main.test.ts    # E2E tests
├── biome.json              # Linter/formatter config
└── lefthook.yml            # Git hooks (pre-commit)
```

## Quick Start

```bash
# Install dependencies
bun install

# Run demo app
bun run dev

# Run tests
bun test

# Lint & format
bun run lint
bun run lint:fix
```

## Usage

### Module-Based Application (Recommended)

```typescript
import {
  Module,
  Controller,
  Get,
  Post,
  Body,
  Param,
  Injectable,
  NestFactory,
} from '@nest-bun/core';

// Service
@Injectable()
class UserService {
  private users = [{ id: 1, name: 'John' }];

  findAll() {
    return this.users;
  }

  create(data: { name: string }) {
    const user = { id: this.users.length + 1, ...data };
    this.users.push(user);
    return user;
  }
}

// Controller
@Controller('/users')
@Injectable()
class UserController {
  constructor(private userService: UserService) {}

  @Get()
  findAll() {
    return this.userService.findAll();
  }

  @Post()
  create(@Body() data: { name: string }) {
    return this.userService.create(data);
  }

  @Get('/:id')
  findOne(@Param('id') id: string) {
    return { id: Number(id) };
  }
}

// Module
@Module({
  providers: [UserService],
  controllers: [UserController],
})
class AppModule {}

// Bootstrap
const app = await NestFactory.create(AppModule);

// Enable graceful shutdown (optional)
app.enableShutdownHooks();

// Start the server
await app.listen(3000);
console.log(`Server running at ${app.getUrl()}`);
```

### Module Imports & Exports

```typescript
// Shared module with exported provider
@Module({
  providers: [Logger],
  exports: [Logger], // Make Logger available to importing modules
})
class SharedModule {}

// Feature module importing SharedModule
@Module({
  imports: [SharedModule],
  providers: [UserService], // Can inject Logger here
  controllers: [UserController],
})
class UserModule {}

// Root module
@Module({
  imports: [UserModule],
})
class AppModule {}
```

### InjectionToken for Interfaces

```typescript
import { InjectionToken, Injectable, Inject } from '@nest-bun/core';

interface AppConfig {
  port: number;
  host: string;
}

// Type-safe token with optional default factory
const APP_CONFIG = new InjectionToken<AppConfig>('APP_CONFIG', {
  factory: () => ({ port: 3000, host: 'localhost' }),
});

@Injectable()
class Server {
  constructor(@Inject(APP_CONFIG) private config: AppConfig) {}

  start() {
    console.log(`Starting on ${this.config.host}:${this.config.port}`);
  }
}
```

### Provider Types

```typescript
@Module({
  providers: [
    // Class provider (standard)
    UserService,

    // Value provider
    { token: 'API_URL', useValue: 'https://api.example.com' },

    // Factory provider with dependencies
    {
      token: 'DB_CONNECTION',
      useFactory: (config: AppConfig) => createConnection(config),
      inject: [APP_CONFIG],
    },

    // Alias provider
    { token: 'LOGGER', useExisting: Logger },
  ],
})
class AppModule {}
```

### Scopes

```typescript
import { Injectable, Scope } from '@nest-bun/core';

// Singleton (default) - one instance shared
@Injectable()
class SingletonService {}

// Transient - new instance each time
@Injectable({ scope: Scope.TRANSIENT })
class TransientService {}
```

### Parameter Decorators

```typescript
@Controller('/api')
@Injectable()
class ApiController {
  @Post('/data')
  handleData(
    @Body() body: any,           // Request body (JSON)
    @Query('page') page: string, // Query parameter
    @Headers('auth') auth: string // Header value
  ) {
    return { body, page, auth };
  }

  @Get('/items/:id')
  getItem(
    @Param('id') id: string,     // Route parameter
    @Req() ctx: Context          // Raw Hono context
  ) {
    return { id };
  }
}
```

### Pipes (Validation & Transformation)

```typescript
import {
  UsePipes,
  ParseIntPipe,
  ParseBoolPipe,
  DefaultValuePipe,
  ZodValidationPipe,
  PipeTransform,
  ArgumentMetadata,
} from '@nest-bun/core';
import { z } from 'zod';

// Using built-in pipes
@Controller('/products')
@Injectable()
class ProductController {
  @Get()
  @UsePipes(new DefaultValuePipe('10'))
  findAll(@Query('limit') limit: string) {
    return { limit }; // defaults to '10' if not provided
  }

  @Get('/:id')
  @UsePipes(ParseIntPipe)
  findOne(@Param('id') id: number) {
    return { id, type: typeof id }; // id is now a number
  }

  @Get('/active')
  @UsePipes(ParseBoolPipe)
  findActive(@Query('active') active: boolean) {
    return { active }; // 'true'/'1'/'yes' → true
  }
}

// Using ZodValidationPipe
const CreateProductSchema = z.object({
  name: z.string().min(1),
  price: z.number().positive(),
  category: z.string().optional(),
});

@Controller('/products')
@Injectable()
class ProductController {
  @Post()
  @UsePipes(new ZodValidationPipe(CreateProductSchema))
  create(@Body() data: z.infer<typeof CreateProductSchema>) {
    return data; // validated and typed!
  }
}

// Custom pipe
class TrimPipe implements PipeTransform<string, string> {
  transform(value: string, metadata: ArgumentMetadata): string {
    return value?.trim();
  }
}

// Controller-level pipes (apply to all methods)
@Controller('/items')
@UsePipes(TrimPipe)
@Injectable()
class ItemController {
  @Get()
  find(@Query('q') query: string) {
    return { query }; // automatically trimmed
  }
}
```

### Guards (Authentication & Authorization)

```typescript
import {
  UseGuards,
  CanActivate,
  ExecutionContext,
  Controller,
  Get,
  Injectable,
} from '@nest-bun/core';

// Custom guard - checks for Authorization header
class AuthGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const request = context.getRequest();
    const authHeader = request.headers.get('authorization');
    return !!authHeader; // Return false to deny (403 Forbidden)
  }
}

// Guard that checks for admin role
class AdminGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const request = context.getRequest();
    const authHeader = request.headers.get('authorization');
    return authHeader?.includes('admin') ?? false;
  }
}

// Apply guards to controller (all routes require auth)
@Controller('/admin')
@UseGuards(AuthGuard)
@Injectable()
class AdminController {
  @Get('/stats')
  getStats() {
    return { users: 100 };
  }

  // Stack guards - requires both AuthGuard AND AdminGuard
  @Get('/secrets')
  @UseGuards(AdminGuard)
  getSecrets() {
    return { secret: 'classified' };
  }
}

// Async guards are supported
class AsyncAuthGuard implements CanActivate {
  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.getRequest();
    const token = request.headers.get('authorization');
    return await this.validateToken(token);
  }

  private async validateToken(token: string | null): Promise<boolean> {
    // Validate token against database/API
    return !!token;
  }
}
```

### Interceptors (Logging & Transformation)

```typescript
import {
  UseInterceptors,
  NestInterceptor,
  ExecutionContext,
  CallHandler,
  Controller,
  Get,
  Injectable,
} from '@nest-bun/core';

// Logging interceptor - before/after handler execution
class LoggingInterceptor implements NestInterceptor {
  async intercept(context: ExecutionContext, next: CallHandler): Promise<unknown> {
    const request = context.getRequest();
    console.log(`--> ${request.method} ${request.url}`);

    const start = Date.now();
    const result = await next.handle(); // Call the handler
    const duration = Date.now() - start;

    console.log(`<-- ${request.method} ${request.url} (${duration}ms)`);
    return result;
  }
}

// Transform response - wrap in standard format
class TransformInterceptor implements NestInterceptor {
  async intercept(_context: ExecutionContext, next: CallHandler): Promise<unknown> {
    const result = await next.handle();
    return {
      success: true,
      data: result,
      timestamp: new Date().toISOString(),
    };
  }
}

// Cache interceptor - short-circuit handler
class CacheInterceptor implements NestInterceptor {
  private cache = new Map<string, unknown>();

  async intercept(context: ExecutionContext, next: CallHandler): Promise<unknown> {
    const request = context.getRequest();
    const key = request.url;

    if (this.cache.has(key)) {
      return this.cache.get(key); // Return cached, don't call handler
    }

    const result = await next.handle();
    this.cache.set(key, result);
    return result;
  }
}

// Apply interceptors
@Controller('/api')
@UseInterceptors(LoggingInterceptor)
@Injectable()
class ApiController {
  @Get('/data')
  @UseInterceptors(TransformInterceptor)
  getData() {
    return { items: [1, 2, 3] };
    // Response: { success: true, data: { items: [1, 2, 3] }, timestamp: '...' }
  }
}
```

### Exception Handling

```typescript
import {
  UseFilters,
  Catch,
  ExceptionFilter,
  ExecutionContext,
  HttpException,
  NotFoundException,
  BadRequestException,
  ForbiddenException,
  AllExceptionsFilter,
  Controller,
  Get,
  Injectable,
} from '@nest-bun/core';

// Custom exception filter for NotFoundException
@Catch(NotFoundException)
class NotFoundFilter implements ExceptionFilter<NotFoundException> {
  catch(exception: NotFoundException, context: ExecutionContext) {
    const request = context.getRequest();
    return {
      statusCode: 404,
      error: 'Not Found',
      message: exception.message,
      path: new URL(request.url).pathname,
      timestamp: new Date().toISOString(),
    };
  }
}

// Filter that catches all HttpExceptions
@Catch(HttpException)
class HttpExceptionFilter implements ExceptionFilter<HttpException> {
  catch(exception: HttpException, context: ExecutionContext) {
    return {
      statusCode: exception.getStatus(),
      message: exception.message,
    };
  }
}

// Filter that catches all exceptions (no arguments to @Catch)
@Catch()
class AllExceptionsFilter implements ExceptionFilter {
  catch(exception: unknown, context: ExecutionContext) {
    if (exception instanceof HttpException) {
      return exception.getResponse();
    }
    return { statusCode: 500, message: 'Internal Server Error' };
  }
}

// Apply filters to controller
@Controller('/users')
@UseFilters(NotFoundFilter)
@Injectable()
class UserController {
  @Get('/:id')
  findOne(@Param('id') id: string) {
    const user = this.findUser(id);
    if (!user) {
      throw new NotFoundException(`User ${id} not found`);
    }
    return user;
  }

  @Post()
  create(@Body() data: CreateUserDto) {
    if (!data.email) {
      throw new BadRequestException('Email is required');
    }
    return this.createUser(data);
  }
}

// Available HTTP exceptions:
// - BadRequestException (400)
// - UnauthorizedException (401)
// - ForbiddenException (403)
// - NotFoundException (404)
// - MethodNotAllowedException (405)
// - ConflictException (409)
// - UnprocessableEntityException (422)
// - InternalServerErrorException (500)
// - ServiceUnavailableException (503)
// ... and more

// Guards that return false throw ForbiddenException automatically
class AuthGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const request = context.getRequest();
    const token = request.headers.get('authorization');
    return !!token; // Returns false → throws ForbiddenException
  }
}

// Global filters via router
const { router } = await NestFactory.createWithContainer(AppModule);
router.useGlobalFilters(new AllExceptionsFilter());

// Or via application instance
const app = await NestFactory.create(AppModule);
app.useGlobalFilters(new AllExceptionsFilter());
```

### Lifecycle Hooks

```typescript
import {
  Injectable,
  Module,
  NestFactory,
  OnModuleInit,
  OnApplicationBootstrap,
  OnModuleDestroy,
  OnApplicationShutdown,
} from '@nest-bun/core';

// Service with lifecycle hooks
@Injectable()
class DatabaseService
  implements OnModuleInit, OnApplicationBootstrap, OnModuleDestroy, OnApplicationShutdown
{
  private connection: Connection | null = null;

  // Called when the module is initialized
  async onModuleInit() {
    console.log('Connecting to database...');
    this.connection = await createConnection();
  }

  // Called after all modules are initialized, before listening
  onApplicationBootstrap() {
    console.log('Application ready, database connected');
  }

  // Called when close() is triggered (before server stops)
  async onModuleDestroy() {
    console.log('Closing database connection...');
    await this.connection?.close();
  }

  // Called after server has stopped
  onApplicationShutdown(signal?: string) {
    console.log(`Shutdown complete (signal: ${signal ?? 'none'})`);
  }
}

@Module({
  providers: [DatabaseService],
})
class AppModule {}

// Bootstrap with graceful shutdown
const app = await NestFactory.create(AppModule);

// Enable shutdown hooks - triggers lifecycle on SIGTERM/SIGINT
app.enableShutdownHooks();

await app.listen(3000);
console.log(`Server at ${app.getUrl()}`);

// Lifecycle execution order:
// Startup (NestFactory.create):
//   1. Modules loaded (depth-first)
//   2. Providers registered
//   3. OnModuleInit hooks called (registration order)
//   4. OnApplicationBootstrap hooks called
//
// Startup (app.listen):
//   5. Global middleware applied (pipes, guards, interceptors, filters)
//   6. Routes built
//   7. Server starts listening
//
// Shutdown (SIGTERM/SIGINT or app.close()):
//   1. BeforeApplicationShutdown hooks (reverse order)
//   2. OnModuleDestroy hooks (reverse order)
//   3. Server stops accepting connections
//   4. Wait for in-flight requests to complete
//   5. OnApplicationShutdown hooks (reverse order)
```

### Application API

```typescript
const app = await NestFactory.create(AppModule);

// Configure global middleware (must be called BEFORE listen)
// Routes are built lazily at listen() time, so global middleware
// registered after create() but before listen() will be applied
app.useGlobalPipes(new ValidationPipe());
app.useGlobalGuards(new AuthGuard());
app.useGlobalInterceptors(new LoggingInterceptor());
app.useGlobalFilters(new AllExceptionsFilter());

// Enable graceful shutdown on SIGTERM/SIGINT
app.enableShutdownHooks(['SIGTERM', 'SIGINT']);

// Resolve providers from the container
const config = app.get(APP_CONFIG);
const userService = app.get(UserService);

// Start the server
await app.listen(3000);
console.log(`Server running at ${app.getUrl()}`);

// Access internal components
const honoApp = app.getHonoApp();  // Underlying Hono instance
const container = app.getContainer(); // DI container
const router = app.getRouter();    // Router instance

// Programmatic shutdown
await app.close();
```

### Execution Order

The complete request pipeline executes in this order:

```
Request
  → Guards (global → controller → method) - fail-fast on deny (throws ForbiddenException)
  → Interceptors before (global → controller → method)
  → Pipes (global → controller → method)
  → Handler
  → Interceptors after (method → controller → global)
  → Exception Filters (method → controller → global) - if error thrown
  → Response
```

## Development

```bash
# Run tests with coverage
bun test

# Build packages
bun run build

# Lint check
bun run lint

# Auto-fix lint issues
bun run lint:fix
```

## Tech Stack

- **Runtime**: [Bun](https://bun.sh)
- **HTTP**: [Hono](https://hono.dev)
- **Decorators**: TypeScript experimental decorators + reflect-metadata
- **Linter**: [Biome](https://biomejs.dev)
- **Git Hooks**: [Lefthook](https://github.com/evilmartians/lefthook)

## Roadmap

- [x] IoC Container with DI
- [x] HTTP Layer (`@Controller`, `@Get`, `@Post`, etc.)
- [x] Parameter decorators (`@Body`, `@Param`, `@Query`, `@Headers`, `@Req`)
- [x] Module system (`@Module`, imports/exports)
- [x] `NestFactory.create()` bootstrap
- [x] Pipes and validation (`@UsePipes`, `ZodValidationPipe`, built-in pipes)
- [x] Guards (`@UseGuards`, `CanActivate`, `ExecutionContext`)
- [x] Interceptors (`@UseInterceptors`, `NestInterceptor`, `CallHandler`)
- [x] Exception filters (`@UseFilters`, `@Catch`, `ExceptionFilter`, `HttpException`)
- [x] Application wrapper (`NestApplication`, `app.listen()`, `app.close()`)
- [x] Lifecycle hooks (`OnModuleInit`, `OnApplicationBootstrap`, `OnModuleDestroy`, `OnApplicationShutdown`)
- [x] Graceful shutdown (`app.enableShutdownHooks()`)

## License

MIT
