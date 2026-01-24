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

## Project Structure

```
nest-bun/
├── lib/                    # @nest-bun/core framework
│   └── src/
│       ├── container/      # IoC container & DI decorators
│       ├── http/           # Router, controllers & route decorators
│       ├── module/         # Module system & loader
│       ├── pipeline/       # Pipes for validation & transformation
│       ├── factory.ts      # NestFactory bootstrap
│       ├── constants.ts    # Metadata keys, enums
│       └── index.ts        # Public exports
├── app/                    # Demo application
│   └── src/
│       ├── main.ts         # App with modules & pipes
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
import 'reflect-metadata';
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

Bun.serve({
  port: 3000,
  fetch: app.fetch,
});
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
- [ ] Guards (`@UseGuard`, `CanActivate`)
- [ ] Interceptors (`@UseInterceptor`)
- [ ] Exception filters (`@Catch`)

## License

MIT
