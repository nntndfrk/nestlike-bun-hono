# NestBun

A minimal NestJS-like framework built with Bun and Hono, featuring IoC/DI, decorators, and a modular architecture.

## Features

- **IoC Container** - Dependency injection with automatic resolution
- **Decorators** - `@Injectable()`, `@Inject()` for clean DI syntax
- **InjectionToken** - Type-safe tokens for interface injection
- **Scopes** - Singleton (default) and Transient lifetime management
- **Provider Types** - Class, value, factory, and alias providers
- **Circular Detection** - Automatic circular dependency detection

## Project Structure

```
nest-bun/
├── lib/                    # @nest-bun/core framework
│   └── src/
│       ├── container/      # IoC container & decorators
│       ├── constants.ts    # Metadata keys, enums
│       └── index.ts        # Public exports
├── app/                    # Demo application
│   └── src/
│       └── main.ts         # Usage example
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

### Basic DI

```typescript
import 'reflect-metadata';
import { Container, Injectable, Inject } from '@nest-bun/core';

@Injectable()
class Logger {
  log(message: string) {
    console.log(`[LOG] ${message}`);
  }
}

@Injectable()
class UserService {
  constructor(private logger: Logger) {}

  getUsers() {
    this.logger.log('Fetching users');
    return [{ id: 1, name: 'John' }];
  }
}

const container = new Container();
container.register(Logger);
container.register(UserService);

const userService = container.resolve(UserService);
userService.getUsers();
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
// Value provider
container.register({
  token: 'API_URL',
  useValue: 'https://api.example.com',
});

// Factory provider with dependencies
container.register({
  token: 'DB_CONNECTION',
  useFactory: (config: AppConfig) => createConnection(config),
  inject: [APP_CONFIG],
});

// Alias provider
container.register({
  token: 'LOGGER',
  useExisting: Logger,
});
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
- **HTTP** (planned): [Hono](https://hono.dev)
- **Decorators**: TypeScript experimental decorators + reflect-metadata
- **Linter**: [Biome](https://biomejs.dev)
- **Git Hooks**: [Lefthook](https://github.com/evilmartians/lefthook)

## Roadmap

- [x] HTTP Layer (`@Controller`, `@Get`, `@Post`, etc.)
- [x] Parameter decorators (`@Body`, `@Param`, `@Query`, `@Headers`, `@Req`)
- [ ] Module system (`@Module`)
- [ ] Pipes and validation (`@UsePipe`, `ZodValidationPipe`)
- [ ] Guards and interceptors
- [ ] Exception filters
- [ ] `NestFactory.create()` bootstrap

## License

MIT
