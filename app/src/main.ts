import 'reflect-metadata';
import {
  BadRequestException,
  Body,
  type CallHandler,
  type CanActivate,
  Catch,
  Controller,
  DefaultValuePipe,
  Delete,
  type ExceptionFilter,
  type ExecutionContext,
  Get,
  Headers,
  HttpException,
  Inject,
  Injectable,
  InjectionToken,
  Module,
  NestFactory,
  type NestInterceptor,
  NotFoundException,
  type OnApplicationBootstrap,
  type OnApplicationShutdown,
  type OnModuleDestroy,
  type OnModuleInit,
  Param,
  ParseIntPipe,
  Patch,
  type PipeTransform,
  Post,
  Put,
  Query,
  UseFilters,
  UseGuards,
  UseInterceptors,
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
 * Logger service - demonstrates lifecycle hooks
 */
@Injectable()
class Logger
  implements OnModuleInit, OnApplicationBootstrap, OnModuleDestroy, OnApplicationShutdown
{
  private prefix = '[App]';

  onModuleInit(): void {
    console.log('[Logger] onModuleInit - Logger initialized');
  }

  onApplicationBootstrap(): void {
    console.log('[Logger] onApplicationBootstrap - Application ready');
  }

  onModuleDestroy(): void {
    console.log('[Logger] onModuleDestroy - Cleaning up...');
  }

  onApplicationShutdown(signal?: string): void {
    console.log(`[Logger] onApplicationShutdown - Shutdown complete (signal: ${signal ?? 'none'})`);
  }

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
// Exception Filters - Custom error handling
// =============================================================================

/**
 * Exception filter for NotFoundException.
 * Demonstrates custom error response formatting.
 */
@Catch(NotFoundException)
class NotFoundExceptionFilter implements ExceptionFilter<NotFoundException> {
  catch(exception: NotFoundException, _context: ExecutionContext) {
    return {
      status: 404,
      error: 'Resource Not Found',
      message: exception.message,
      timestamp: new Date().toISOString(),
    };
  }
}

/**
 * Exception filter that catches all HttpExceptions.
 * Provides a consistent error response format.
 */
@Catch(HttpException)
class HttpExceptionFilter implements ExceptionFilter<HttpException> {
  catch(exception: HttpException, context: ExecutionContext) {
    const request = context.getRequest();

    return {
      status: exception.getStatus(),
      error: exception.name,
      message: exception.message,
      path: new URL(request.url).pathname,
      timestamp: new Date().toISOString(),
    };
  }
}

// =============================================================================
// Guards - Authentication and Authorization
// =============================================================================

/**
 * Guard that checks for Authorization header.
 * When denied, throws ForbiddenException which can be caught by filters.
 */
class AuthGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const request = context.getRequest();
    const authHeader = request.headers.get('authorization');

    if (!authHeader) {
      console.log('[AuthGuard] No authorization header - access denied');
      return false; // This will throw ForbiddenException
    }

    console.log('[AuthGuard] Authorization header present - access granted');
    return true;
  }
}

/**
 * Guard that checks for admin role.
 * In a real app, this would validate JWT claims or check a database.
 */
class AdminGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const request = context.getRequest();
    const authHeader = request.headers.get('authorization');

    // Simplified: check if header contains 'admin'
    const isAdmin = authHeader?.toLowerCase().includes('admin');

    if (!isAdmin) {
      console.log('[AdminGuard] Not an admin - access denied');
      return false; // This will throw ForbiddenException
    }

    console.log('[AdminGuard] Admin access granted');
    return true;
  }
}

// =============================================================================
// Interceptors - Logging and Response Transformation
// =============================================================================

/**
 * Interceptor that logs request timing.
 * Demonstrates before/after handler execution.
 */
class LoggingInterceptor implements NestInterceptor {
  async intercept(context: ExecutionContext, next: CallHandler): Promise<unknown> {
    const request = context.getRequest();
    const method = request.method;
    const url = request.url;
    const start = Date.now();

    console.log(`[LoggingInterceptor] --> ${method} ${url}`);

    const result = await next.handle();

    const duration = Date.now() - start;
    console.log(`[LoggingInterceptor] <-- ${method} ${url} (${duration}ms)`);

    return result;
  }
}

/**
 * Interceptor that wraps response in a standard format.
 * Demonstrates response transformation.
 */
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

/**
 * Interceptor that adds timing information to the response.
 */
class TimingInterceptor implements NestInterceptor {
  async intercept(_context: ExecutionContext, next: CallHandler): Promise<unknown> {
    const start = Date.now();
    const result = await next.handle();
    const duration = Date.now() - start;

    // If result is an object, add timing info
    if (typeof result === 'object' && result !== null) {
      return { ...result, _meta: { duration: `${duration}ms` } };
    }

    return result;
  }
}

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
 * User controller - handles HTTP requests.
 * Demonstrates HttpException usage for error handling.
 */
@Controller('/users')
@Injectable()
@UseFilters(NotFoundExceptionFilter)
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
      throw new NotFoundException(`User with id ${id} not found`);
    }
    return user;
  }

  @Post()
  create(@Body() data: Omit<User, 'id'>) {
    if (!data.name || !data.email) {
      throw new BadRequestException('Name and email are required');
    }
    return this.userService.createUser(data);
  }

  @Put('/:id')
  update(@Param('id') id: string, @Body() data: Partial<User>) {
    const user = this.userService.updateUser(Number.parseInt(id, 10), data);
    if (!user) {
      throw new NotFoundException(`User with id ${id} not found`);
    }
    return user;
  }

  @Patch('/:id')
  partialUpdate(@Param('id') id: string, @Body() data: Partial<User>) {
    const user = this.userService.updateUser(Number.parseInt(id, 10), data);
    if (!user) {
      throw new NotFoundException(`User with id ${id} not found`);
    }
    return user;
  }

  @Delete('/:id')
  remove(@Param('id') id: string) {
    const deleted = this.userService.deleteUser(Number.parseInt(id, 10));
    if (!deleted) {
      throw new NotFoundException(`User with id ${id} not found`);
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
 * Product controller - demonstrates pipes and exception handling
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
   * Throws NotFoundException if product doesn't exist
   */
  @Get('/:id')
  @UsePipes(ParseIntPipe)
  findOne(@Param('id') id: number) {
    const product = this.productService.findById(id);
    if (!product) {
      throw new NotFoundException(`Product with id ${id} not found`);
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
   * Throws BadRequestException if query is missing
   */
  @Get('/search')
  @UsePipes(TrimPipe)
  search(@Query('q') query: string) {
    if (!query) {
      throw new BadRequestException('Search query is required');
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
// Admin Module - Demonstrates Guards and Interceptors
// =============================================================================

/**
 * Admin stats data
 */
interface AdminStats {
  totalUsers: number;
  totalProducts: number;
  serverUptime: number;
}

/**
 * Admin service
 */
@Injectable()
class AdminService {
  private startTime = Date.now();

  constructor(private logger: Logger) {}

  getStats(): AdminStats {
    this.logger.log('Getting admin stats');
    return {
      totalUsers: 2,
      totalProducts: 2,
      serverUptime: Math.floor((Date.now() - this.startTime) / 1000),
    };
  }

  getSecrets(): { apiKey: string; dbPassword: string } {
    this.logger.log('Getting secrets (admin only)');
    return {
      apiKey: 'sk_test_abc123',
      dbPassword: '********',
    };
  }
}

/**
 * Admin controller - demonstrates guards, interceptors, and exception filters.
 *
 * - All routes require authentication (AuthGuard on controller)
 * - All routes are logged (LoggingInterceptor on controller)
 * - All HttpExceptions are formatted by HttpExceptionFilter
 * - /admin/secrets requires admin role (AdminGuard on method)
 * - /admin/stats wraps response (TransformInterceptor on method)
 */
@Controller('/admin')
@Injectable()
@UseGuards(AuthGuard)
@UseInterceptors(LoggingInterceptor)
@UseFilters(HttpExceptionFilter)
class AdminController {
  constructor(private adminService: AdminService) {}

  /**
   * GET /admin/stats
   * Requires: Authorization header
   * Response is wrapped by TransformInterceptor
   */
  @Get('/stats')
  @UseInterceptors(TransformInterceptor)
  getStats() {
    return this.adminService.getStats();
  }

  /**
   * GET /admin/secrets
   * Requires: Authorization header with 'admin'
   * Demonstrates stacking guards: AuthGuard + AdminGuard
   * Guard failure throws ForbiddenException, caught by HttpExceptionFilter
   */
  @Get('/secrets')
  @UseGuards(AdminGuard)
  @UseInterceptors(TimingInterceptor)
  getSecrets() {
    return this.adminService.getSecrets();
  }

  /**
   * GET /admin/profile
   * Requires: Authorization header
   * Shows the authorization header value
   */
  @Get('/profile')
  getProfile(@Headers('authorization') auth: string) {
    return {
      authenticated: true,
      token: `${auth?.substring(0, 20)}...`,
    };
  }
}

@Module({
  imports: [SharedModule],
  providers: [AdminService],
  controllers: [AdminController],
})
class AdminModule {}

// =============================================================================
// App Module - Root module
// =============================================================================

@Module({
  imports: [UserModule, HealthModule, ProductModule, AdminModule],
})
class AppModule {}

// =============================================================================
// Bootstrap
// =============================================================================

async function main() {
  console.log('\n🚀 NestBun HTTP Demo (with Modules & Lifecycle Hooks)\n');
  console.log('='.repeat(50));

  // Create app using NestFactory - this will call OnModuleInit and OnApplicationBootstrap hooks
  const app = await NestFactory.create(AppModule);

  // Enable graceful shutdown - will call OnModuleDestroy and OnApplicationShutdown on SIGTERM/SIGINT
  app.enableShutdownHooks();

  // Get config from container
  const config = app.get(APP_CONFIG);

  // Get router for introspection
  const router = app.getRouter();

  console.log('\n📦 Registered controllers:');
  router.getControllers().forEach((ctrl) => {
    console.log(`   - ${ctrl.controller.name} (${ctrl.metadata.prefix})`);
    ctrl.routes.forEach((route) => {
      console.log(`       ${route.method.toUpperCase()} ${ctrl.metadata.prefix}${route.path}`);
    });
  });

  // Start server using app.listen() - the new API!
  await app.listen(config.port);

  console.log(`\n🌐 Server running at ${app.getUrl()}\n`);

  console.log('Available endpoints:');
  console.log('  GET    /health            - Health check');
  console.log('  GET    /users             - List all users');
  console.log('  GET    /users/:id         - Get user by ID (throws NotFoundException)');
  console.log('  POST   /users             - Create user (throws BadRequestException)');
  console.log('  PUT    /users/:id         - Update user');
  console.log('  PATCH  /users/:id         - Partial update');
  console.log('  DELETE /users/:id         - Delete user');
  console.log('  GET    /products          - List products (with pipes)');
  console.log('  GET    /products/:id      - Get product by ID (ParseIntPipe)');
  console.log('  POST   /products          - Create product (ZodValidationPipe)');
  console.log('  GET    /products/search   - Search products (TrimPipe)');
  console.log('  GET    /admin/stats       - Admin stats (AuthGuard + TransformInterceptor)');
  console.log('  GET    /admin/secrets     - Admin secrets (AuthGuard + AdminGuard)');
  console.log('  GET    /admin/profile     - Admin profile (AuthGuard)');
  console.log('\nTry:');
  console.log('  curl http://localhost:3000/users');
  console.log('  curl http://localhost:3000/products?limit=5');
  console.log(
    '  curl -X POST http://localhost:3000/products -H "Content-Type: application/json" -d \'{"name":"Widget","price":29.99}\''
  );
  console.log('\nException handling demo:');
  console.log('  # NotFoundException with custom filter (404):');
  console.log('  curl http://localhost:3000/users/999');
  console.log('  # BadRequestException (400):');
  console.log('  curl http://localhost:3000/products/search');
  console.log('  # ValidationError from ZodValidationPipe (400):');
  console.log(
    '  curl -X POST http://localhost:3000/products -H "Content-Type: application/json" -d \'{}\''
  );
  console.log('\nGuards & Interceptors demo:');
  console.log('  # Without auth (403 Forbidden via ForbiddenException):');
  console.log('  curl http://localhost:3000/admin/stats');
  console.log('  # With auth (200 OK + transformed response):');
  console.log('  curl -H "Authorization: Bearer token123" http://localhost:3000/admin/stats');
  console.log('  # Admin-only route (403 without admin token):');
  console.log('  curl -H "Authorization: Bearer token123" http://localhost:3000/admin/secrets');
  console.log('  # Admin-only route (200 with admin token):');
  console.log('  curl -H "Authorization: Bearer admin-token" http://localhost:3000/admin/secrets');
  console.log('\nLifecycle hooks demo:');
  console.log(
    '  Press Ctrl+C to trigger graceful shutdown and see OnModuleDestroy/OnApplicationShutdown\n'
  );
}

main().catch(console.error);
