import 'reflect-metadata';
import {
  Body,
  Controller,
  Delete,
  Get,
  Inject,
  Injectable,
  InjectionToken,
  Module,
  NestFactory,
  Param,
  Patch,
  Post,
  Put,
  Query,
} from '@nest-bun/core';

// =============================================================================
// Demo: HTTP Layer with Controllers, DI, and Module System
// =============================================================================

/**
 * User entity
 */
interface User {
  id: number;
  name: string;
  email: string;
}

/**
 * Configuration token
 */
const APP_CONFIG = new InjectionToken<{ port: number }>('APP_CONFIG', {
  factory: () => ({ port: 3000 }),
});

// =============================================================================
// Shared Module - Provides common services
// =============================================================================

/**
 * Logger service
 */
@Injectable()
class Logger {
  private prefix = '[App]';

  log(message: string): void {
    console.log(`${this.prefix} ${new Date().toISOString()} - ${message}`);
  }
}

@Module({
  providers: [Logger],
  exports: [Logger],
})
class SharedModule {}

// =============================================================================
// User Module - User management feature
// =============================================================================

/**
 * User repository (simulates database)
 */
@Injectable()
class UserRepository {
  private users: User[] = [
    { id: 1, name: 'John Doe', email: 'john@example.com' },
    { id: 2, name: 'Jane Smith', email: 'jane@example.com' },
  ];
  private nextId = 3;

  constructor(private logger: Logger) {}

  findAll(): User[] {
    this.logger.log('Finding all users');
    return this.users;
  }

  findById(id: number): User | undefined {
    this.logger.log(`Finding user by id: ${id}`);
    return this.users.find((u) => u.id === id);
  }

  create(data: Omit<User, 'id'>): User {
    this.logger.log(`Creating user: ${data.name}`);
    const user = { id: this.nextId++, ...data };
    this.users.push(user);
    return user;
  }

  update(id: number, data: Partial<User>): User | undefined {
    this.logger.log(`Updating user: ${id}`);
    const user = this.findById(id);
    if (user) {
      Object.assign(user, data);
    }
    return user;
  }

  delete(id: number): boolean {
    this.logger.log(`Deleting user: ${id}`);
    const index = this.users.findIndex((u) => u.id === id);
    if (index >= 0) {
      this.users.splice(index, 1);
      return true;
    }
    return false;
  }
}

/**
 * User service
 */
@Injectable()
class UserService {
  constructor(private userRepo: UserRepository) {}

  getUsers(): User[] {
    return this.userRepo.findAll();
  }

  getUser(id: number): User | undefined {
    return this.userRepo.findById(id);
  }

  createUser(data: Omit<User, 'id'>): User {
    return this.userRepo.create(data);
  }

  updateUser(id: number, data: Partial<User>): User | undefined {
    return this.userRepo.update(id, data);
  }

  deleteUser(id: number): boolean {
    return this.userRepo.delete(id);
  }
}

/**
 * User controller - handles HTTP requests
 */
@Controller('/users')
@Injectable()
class UserController {
  constructor(private userService: UserService) {}

  @Get()
  findAll(@Query('limit') limit?: string) {
    const users = this.userService.getUsers();
    if (limit) {
      return users.slice(0, Number.parseInt(limit, 10));
    }
    return users;
  }

  @Get('/:id')
  findOne(@Param('id') id: string) {
    const user = this.userService.getUser(Number.parseInt(id, 10));
    if (!user) {
      return { error: 'User not found', status: 404 };
    }
    return user;
  }

  @Post()
  create(@Body() data: Omit<User, 'id'>) {
    return this.userService.createUser(data);
  }

  @Put('/:id')
  update(@Param('id') id: string, @Body() data: Partial<User>) {
    const user = this.userService.updateUser(Number.parseInt(id, 10), data);
    if (!user) {
      return { error: 'User not found', status: 404 };
    }
    return user;
  }

  @Patch('/:id')
  partialUpdate(@Param('id') id: string, @Body() data: Partial<User>) {
    const user = this.userService.updateUser(Number.parseInt(id, 10), data);
    if (!user) {
      return { error: 'User not found', status: 404 };
    }
    return user;
  }

  @Delete('/:id')
  remove(@Param('id') id: string) {
    const deleted = this.userService.deleteUser(Number.parseInt(id, 10));
    if (!deleted) {
      return { error: 'User not found', status: 404 };
    }
    return null; // 204 No Content
  }
}

@Module({
  imports: [SharedModule],
  providers: [UserRepository, UserService],
  controllers: [UserController],
})
class UserModule {}

// =============================================================================
// Health Module - Health check endpoint
// =============================================================================

/**
 * Health controller
 */
@Controller('/health')
@Injectable()
class HealthController {
  constructor(@Inject(APP_CONFIG) private config: { port: number }) {}

  @Get()
  check() {
    return {
      status: 'ok',
      timestamp: new Date().toISOString(),
      port: this.config.port,
    };
  }
}

@Module({
  providers: [{ token: APP_CONFIG, useFactory: () => ({ port: 3000 }) }],
  controllers: [HealthController],
})
class HealthModule {}

// =============================================================================
// App Module - Root module
// =============================================================================

@Module({
  imports: [UserModule, HealthModule],
})
class AppModule {}

// =============================================================================
// Bootstrap
// =============================================================================

async function main() {
  console.log('\n🚀 NestBun HTTP Demo (with Modules)\n');
  console.log('='.repeat(50));

  // Create app using NestFactory
  const { app, container, router } = await NestFactory.createWithContainer(AppModule);

  // Get config
  const config = container.resolve(APP_CONFIG);

  console.log('\n📦 Registered controllers:');
  router.getControllers().forEach((ctrl) => {
    console.log(`   - ${ctrl.controller.name} (${ctrl.metadata.prefix})`);
    ctrl.routes.forEach((route) => {
      console.log(`       ${route.method.toUpperCase()} ${ctrl.metadata.prefix}${route.path}`);
    });
  });

  console.log(`\n🌐 Starting server on http://localhost:${config.port}\n`);

  // Start server
  Bun.serve({
    port: config.port,
    fetch: app.fetch,
  });

  console.log('Available endpoints:');
  console.log('  GET    /health       - Health check');
  console.log('  GET    /users        - List all users');
  console.log('  GET    /users/:id    - Get user by ID');
  console.log('  POST   /users        - Create user');
  console.log('  PUT    /users/:id    - Update user');
  console.log('  PATCH  /users/:id    - Partial update');
  console.log('  DELETE /users/:id    - Delete user');
  console.log('\nTry: curl http://localhost:3000/users\n');
}

main().catch(console.error);
