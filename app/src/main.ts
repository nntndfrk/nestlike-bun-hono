import { NestFactory } from '@nest-bun/core';
import { AppModule } from './app.module';
import { APP_CONFIG } from './health';

// =============================================================================
// Bootstrap
// =============================================================================

async function main() {
  console.log('\n🚀 NestBun Demo Application\n');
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

  // Start server using app.listen()
  await app.listen(config.port);

  console.log(`\n🌐 Server running at ${app.getUrl()}\n`);

  printEndpoints();
}

function printEndpoints() {
  console.log('='.repeat(50));
  console.log('Available endpoints:\n');

  console.log('Health:');
  console.log('  GET    /health            - Health check');

  console.log('\nUsers (CRUD with validation):');
  console.log('  GET    /users             - List all users');
  console.log('  GET    /users/:id         - Get user by ID');
  console.log('  POST   /users             - Create user (Zod validation)');
  console.log('  PUT    /users/:id         - Update user');
  console.log('  PATCH  /users/:id         - Partial update');
  console.log('  DELETE /users/:id         - Delete user');

  console.log('\nProducts (with Pipes):');
  console.log('  GET    /products          - List products (DefaultValuePipe + ParseIntPipe)');
  console.log('  GET    /products/:id      - Get product by ID (ParseIntPipe)');
  console.log('  POST   /products          - Create product (ZodValidationPipe)');
  console.log('  GET    /products/search   - Search products (TrimPipe)');

  console.log('\nAdmin (with Guards & Interceptors):');
  console.log('  GET    /admin/stats       - Stats (AuthGuard + TransformInterceptor)');
  console.log('  GET    /admin/secrets     - Secrets (AuthGuard + AdminGuard + TimingInterceptor)');
  console.log('  GET    /admin/profile     - Profile (AuthGuard)');

  console.log(`\n${'='.repeat(50)}`);
  console.log('Example requests:\n');

  console.log('# Users CRUD');
  console.log('curl http://localhost:3000/users');
  console.log('curl http://localhost:3000/users/1');
  console.log(
    'curl -X POST http://localhost:3000/users -H "Content-Type: application/json" -d \'{"name":"Alice","email":"alice@example.com"}\''
  );
  console.log(
    'curl -X PUT http://localhost:3000/users/1 -H "Content-Type: application/json" -d \'{"name":"John Updated"}\''
  );
  console.log('curl -X DELETE http://localhost:3000/users/2');

  console.log('\n# Products with Pipes');
  console.log('curl http://localhost:3000/products');
  console.log('curl http://localhost:3000/products?limit=1');
  console.log('curl "http://localhost:3000/products/search?q=laptop"');
  console.log(
    'curl -X POST http://localhost:3000/products -H "Content-Type: application/json" -d \'{"name":"Widget","price":29.99}\''
  );

  console.log('\n# Validation errors');
  console.log('curl http://localhost:3000/users/999                    # NotFoundException');
  console.log('curl http://localhost:3000/products/search              # BadRequestException');
  console.log(
    'curl -X POST http://localhost:3000/products -H "Content-Type: application/json" -d \'{}\'  # ValidationError'
  );

  console.log('\n# Guards & Interceptors');
  console.log('curl http://localhost:3000/admin/stats                  # 403 Forbidden (no auth)');
  console.log(
    'curl -H "Authorization: Bearer token" http://localhost:3000/admin/stats   # 200 + wrapped response'
  );
  console.log(
    'curl -H "Authorization: Bearer token" http://localhost:3000/admin/secrets # 403 (not admin)'
  );
  console.log(
    'curl -H "Authorization: Bearer admin" http://localhost:3000/admin/secrets # 200 + timing'
  );

  console.log('\n# Lifecycle hooks');
  console.log('Press Ctrl+C to trigger graceful shutdown hooks\n');
}

main().catch(console.error);
