import 'reflect-metadata';
import { Container, Inject, Injectable, InjectionToken } from '@nest-bun/core';

// =============================================================================
// Demo: IoC Container with @Injectable, @Inject, and InjectionToken
// =============================================================================

/**
 * Simple logger service
 */
@Injectable()
class Logger {
  private prefix: string;

  constructor() {
    this.prefix = '[App]';
  }

  log(message: string): void {
    console.log(`${this.prefix} ${new Date().toISOString()} - ${message}`);
  }

  error(message: string): void {
    console.error(`${this.prefix} ERROR: ${message}`);
  }
}

/**
 * Configuration interface and type-safe token
 */
interface AppConfig {
  dbUrl: string;
  port: number;
}

/**
 * Type-safe InjectionToken with default factory
 */
const APP_CONFIG = new InjectionToken<AppConfig>('APP_CONFIG', {
  factory: () => ({
    dbUrl: 'postgres://localhost:5432/default',
    port: 3000,
  }),
});

/**
 * Database service - depends on Logger and Config
 */
@Injectable()
class DatabaseService {
  constructor(
    private logger: Logger,
    @Inject(APP_CONFIG) private config: AppConfig
  ) {}

  async connect(): Promise<void> {
    this.logger.log(`Connecting to database at ${this.config.dbUrl}...`);
    // Simulate connection
    await new Promise((resolve) => setTimeout(resolve, 100));
    this.logger.log('Database connected!');
  }

  async query(sql: string): Promise<unknown[]> {
    this.logger.log(`Executing query: ${sql}`);
    return [{ id: 1, name: 'Test' }];
  }
}

/**
 * User repository - depends on DatabaseService and Logger
 */
@Injectable()
class UserRepository {
  constructor(
    private db: DatabaseService,
    private logger: Logger
  ) {}

  async findAll(): Promise<unknown[]> {
    this.logger.log('Finding all users');
    return this.db.query('SELECT * FROM users');
  }

  async findById(id: number): Promise<unknown> {
    this.logger.log(`Finding user by id: ${id}`);
    const results = await this.db.query(`SELECT * FROM users WHERE id = ${id}`);
    return results[0];
  }
}

/**
 * User service - depends on UserRepository
 */
@Injectable()
class UserService {
  constructor(private userRepo: UserRepository) {}

  async getUsers(): Promise<unknown[]> {
    return this.userRepo.findAll();
  }

  async getUser(id: number): Promise<unknown> {
    return this.userRepo.findById(id);
  }
}

// =============================================================================
// Bootstrap
// =============================================================================

async function main() {
  console.log('\n🚀 NestBun IoC Container Demo\n');
  console.log('='.repeat(50));

  // Create container
  const container = new Container();

  // Override the default config (optional - could also rely on default factory)
  container.register({
    token: APP_CONFIG,
    useValue: {
      dbUrl: 'postgres://localhost:5432/mydb',
      port: 8080,
    } satisfies AppConfig,
  });

  // Register class providers
  container.register(Logger);
  container.register(DatabaseService);
  container.register(UserRepository);
  container.register(UserService);

  console.log('\n📦 Registered providers:');
  container.getTokens().forEach((token) => {
    const name = typeof token === 'function' ? token.name : String(token);
    console.log(`   - ${name}`);
  });

  // Demonstrate InjectionToken with default factory
  const DEFAULT_CONFIG = new InjectionToken<{ feature: string }>('DEFAULT_CONFIG', {
    factory: () => ({ feature: 'enabled' }),
  });
  console.log('\n🔧 InjectionToken with default factory:');
  console.log(`   ${DEFAULT_CONFIG.toString()} resolved to:`, container.resolve(DEFAULT_CONFIG));

  // Resolve UserService (will automatically resolve all transitive dependencies)
  console.log('\n🔗 Resolving UserService and its dependencies...\n');

  const userService = container.resolve(UserService);

  // Connect to database
  const dbService = container.resolve(DatabaseService);
  await dbService.connect();

  // Use the service
  console.log('\n📊 Fetching users...\n');
  const users = await userService.getUsers();
  console.log('Results:', users);

  // Demonstrate singleton behavior
  console.log('\n🔄 Singleton verification:');
  const logger1 = container.resolve(Logger);
  const logger2 = container.resolve(Logger);
  console.log(`   Same instance? ${logger1 === logger2}`); // Should be true

  console.log('\n✅ Demo complete!\n');
}

main().catch(console.error);
