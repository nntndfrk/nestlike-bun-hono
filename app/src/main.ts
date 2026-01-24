import 'reflect-metadata';
import {
  Body,
  Controller,
  DefaultValuePipe,
  Delete,
  Get,
  Inject,
  Injectable,
  InjectionToken,
  Module,
  NestFactory,
  Param,
  ParseIntPipe,
  Patch,
  type PipeTransform,
  Post,
  Put,
  Query,
  UsePipes,
  ZodValidationPipe,
} from '@nest-bun/core';
import { z } from 'zod';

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
// Products Module - Demonstrates Pipes feature
// =============================================================================

/**
 * Custom pipe that trims string values
 */
class TrimPipe implements PipeTransform<string, string> {
  transform(value: string): string {
    return typeof value === 'string' ? value.trim() : value;
  }
}

/**
 * Zod schema for product creation
 */
const CreateProductSchema = z.object({
  name: z.string().min(1, 'Name is required'),
  price: z.number().positive('Price must be positive'),
  category: z.string().optional(),
});

type CreateProductDto = z.infer<typeof CreateProductSchema>;

/**
 * Product entity
 */
interface Product {
  id: number;
  name: string;
  price: number;
  category?: string;
}

/**
 * Product service
 */
@Injectable()
class ProductService {
  private products: Product[] = [
    { id: 1, name: 'Laptop', price: 999.99, category: 'Electronics' },
    { id: 2, name: 'Coffee Mug', price: 12.99, category: 'Kitchen' },
  ];
  private nextId = 3;

  constructor(private logger: Logger) {}

  findAll(limit?: number): Product[] {
    this.logger.log(`Finding products (limit: ${limit ?? 'none'})`);
    return limit ? this.products.slice(0, limit) : this.products;
  }

  findById(id: number): Product | undefined {
    this.logger.log(`Finding product by id: ${id}`);
    return this.products.find((p) => p.id === id);
  }

  create(data: CreateProductDto): Product {
    this.logger.log(`Creating product: ${data.name}`);
    const product: Product = { id: this.nextId++, ...data };
    this.products.push(product);
    return product;
  }

  search(query: string): Product[] {
    this.logger.log(`Searching products: "${query}"`);
    const q = query.toLowerCase();
    return this.products.filter(
      (p) => p.name.toLowerCase().includes(q) || p.category?.toLowerCase().includes(q)
    );
  }
}

/**
 * Product controller - demonstrates pipes
 */
@Controller('/products')
@Injectable()
class ProductController {
  constructor(private productService: ProductService) {}

  /**
   * GET /products?limit=10
   * Uses DefaultValuePipe to provide default limit
   * Uses ParseIntPipe to convert limit to number
   */
  @Get()
  @UsePipes(new DefaultValuePipe('10'), ParseIntPipe)
  findAll(@Query('limit') limit: number) {
    return this.productService.findAll(limit);
  }

  /**
   * GET /products/:id
   * Uses ParseIntPipe to convert id to number
   */
  @Get('/:id')
  @UsePipes(ParseIntPipe)
  findOne(@Param('id') id: number) {
    const product = this.productService.findById(id);
    if (!product) {
      return { error: 'Product not found', status: 404 };
    }
    return product;
  }

  /**
   * POST /products
   * Uses ZodValidationPipe to validate request body
   */
  @Post()
  @UsePipes(new ZodValidationPipe(CreateProductSchema))
  create(@Body() data: CreateProductDto) {
    return this.productService.create(data);
  }

  /**
   * GET /products/search?q=laptop
   * Uses TrimPipe to clean up search query
   */
  @Get('/search')
  @UsePipes(TrimPipe)
  search(@Query('q') query: string) {
    if (!query) {
      return { error: 'Search query required', status: 400 };
    }
    return this.productService.search(query);
  }
}

@Module({
  imports: [SharedModule],
  providers: [ProductService],
  controllers: [ProductController],
})
class ProductModule {}

// =============================================================================
// App Module - Root module
// =============================================================================

@Module({
  imports: [UserModule, HealthModule, ProductModule],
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
  console.log('  GET    /health            - Health check');
  console.log('  GET    /users             - List all users');
  console.log('  GET    /users/:id         - Get user by ID');
  console.log('  POST   /users             - Create user');
  console.log('  PUT    /users/:id         - Update user');
  console.log('  PATCH  /users/:id         - Partial update');
  console.log('  DELETE /users/:id         - Delete user');
  console.log('  GET    /products          - List products (with pipes)');
  console.log('  GET    /products/:id      - Get product by ID (ParseIntPipe)');
  console.log('  POST   /products          - Create product (ZodValidationPipe)');
  console.log('  GET    /products/search   - Search products (TrimPipe)');
  console.log('\nTry:');
  console.log('  curl http://localhost:3000/users');
  console.log('  curl http://localhost:3000/products?limit=5');
  console.log(
    '  curl -X POST http://localhost:3000/products -H "Content-Type: application/json" -d \'{"name":"Widget","price":29.99}\'\n'
  );
}

main().catch(console.error);
