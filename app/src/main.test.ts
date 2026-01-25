import { beforeEach, describe, expect, test } from 'bun:test';
import 'reflect-metadata';
import type { App } from '@nest-bun/core';
import {
  BadRequestException,
  Body,
  Catch,
  Container,
  Controller,
  Delete,
  type ExceptionFilter,
  type ExecutionContext,
  Get,
  Inject,
  Injectable,
  InjectionToken,
  NotFoundException,
  Param,
  Patch,
  Post,
  Put,
  Query,
  Router,
  UseFilters,
} from '@nest-bun/core';

// =============================================================================
// E2E Tests for Demo Application
// =============================================================================

// Re-create the app structure for isolated testing
interface User {
  id: number;
  name: string;
  email: string;
}

const APP_CONFIG = new InjectionToken<{ port: number }>('APP_CONFIG', {
  factory: () => ({ port: 3000 }),
});

@Injectable()
class Logger {
  log(_message: string): void {
    // Silent in tests
  }
}

@Injectable()
class UserRepository {
  private users: User[] = [];
  private nextId = 1;

  constructor(private logger: Logger) {}

  reset(initialUsers: User[] = []) {
    // Deep clone to avoid shared references between tests
    this.users = initialUsers.map((u) => ({ ...u }));
    this.nextId = initialUsers.length > 0 ? Math.max(...initialUsers.map((u) => u.id)) + 1 : 1;
  }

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
    return null;
  }
}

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

// =============================================================================
// Test Suite
// =============================================================================

describe('E2E: Demo Application', () => {
  let app: App;
  let container: Container;
  let userRepository: UserRepository;

  const defaultUsers: User[] = [
    { id: 1, name: 'John Doe', email: 'john@example.com' },
    { id: 2, name: 'Jane Smith', email: 'jane@example.com' },
  ];

  beforeEach(() => {
    // Fresh container and router for each test
    container = new Container();
    const router = new Router(container);

    // Register services
    container.register(Logger);
    container.register(UserRepository);
    container.register(UserService);

    // Register controllers
    router.registerController(UserController);
    router.registerController(HealthController);

    // Build app
    app = router.build();

    // Reset repository with default data
    userRepository = container.resolve(UserRepository);
    userRepository.reset(defaultUsers);
  });

  // ===========================================================================
  // Health Controller Tests
  // ===========================================================================

  describe('GET /health', () => {
    test('should return health status with port', async () => {
      const res = await app.request('/health');

      expect(res.status).toBe(200);
      const data = await res.json();
      expect(data.status).toBe('ok');
      expect(data.port).toBe(3000);
      expect(data.timestamp).toBeDefined();
    });

    test('should return valid ISO timestamp', async () => {
      const res = await app.request('/health');
      const data = await res.json();

      const timestamp = new Date(data.timestamp);
      expect(timestamp.toISOString()).toBe(data.timestamp);
    });
  });

  // ===========================================================================
  // User Controller - GET /users
  // ===========================================================================

  describe('GET /users', () => {
    test('should return all users', async () => {
      const res = await app.request('/users');

      expect(res.status).toBe(200);
      const users = await res.json();
      expect(users).toHaveLength(2);
      expect(users[0]).toEqual({ id: 1, name: 'John Doe', email: 'john@example.com' });
      expect(users[1]).toEqual({ id: 2, name: 'Jane Smith', email: 'jane@example.com' });
    });

    test('should return empty array when no users exist', async () => {
      userRepository.reset([]);

      const res = await app.request('/users');

      expect(res.status).toBe(200);
      const users = await res.json();
      expect(users).toEqual([]);
    });

    test('should limit results with query parameter', async () => {
      const res = await app.request('/users?limit=1');

      expect(res.status).toBe(200);
      const users = await res.json();
      expect(users).toHaveLength(1);
      expect(users[0].id).toBe(1);
    });

    test('should return all users if limit is greater than count', async () => {
      const res = await app.request('/users?limit=100');

      expect(res.status).toBe(200);
      const users = await res.json();
      expect(users).toHaveLength(2);
    });

    test('should return empty array if limit is 0', async () => {
      const res = await app.request('/users?limit=0');

      expect(res.status).toBe(200);
      const users = await res.json();
      expect(users).toHaveLength(0);
    });
  });

  // ===========================================================================
  // User Controller - GET /users/:id
  // ===========================================================================

  describe('GET /users/:id', () => {
    test('should return user by ID', async () => {
      const res = await app.request('/users/1');

      expect(res.status).toBe(200);
      const user = await res.json();
      expect(user).toEqual({ id: 1, name: 'John Doe', email: 'john@example.com' });
    });

    test('should return second user by ID', async () => {
      const res = await app.request('/users/2');

      expect(res.status).toBe(200);
      const user = await res.json();
      expect(user).toEqual({ id: 2, name: 'Jane Smith', email: 'jane@example.com' });
    });

    test('should return 404 for non-existent user', async () => {
      const res = await app.request('/users/999');

      expect(res.status).toBe(404);
      const data = await res.json();
      expect(data).toEqual({ error: 'User not found' });
    });

    test('should return 404 for ID 0', async () => {
      const res = await app.request('/users/0');

      expect(res.status).toBe(404);
      const data = await res.json();
      expect(data.error).toBe('User not found');
    });
  });

  // ===========================================================================
  // User Controller - POST /users
  // ===========================================================================

  describe('POST /users', () => {
    test('should create a new user', async () => {
      const newUser = { name: 'Alice Wonder', email: 'alice@example.com' };

      const res = await app.request('/users', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(newUser),
      });

      expect(res.status).toBe(200);
      const user = await res.json();
      expect(user.id).toBe(3);
      expect(user.name).toBe('Alice Wonder');
      expect(user.email).toBe('alice@example.com');
    });

    test('should increment IDs for multiple creates', async () => {
      const user1 = { name: 'User One', email: 'one@example.com' };
      const user2 = { name: 'User Two', email: 'two@example.com' };

      const res1 = await app.request('/users', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(user1),
      });
      const created1 = await res1.json();

      const res2 = await app.request('/users', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(user2),
      });
      const created2 = await res2.json();

      expect(created1.id).toBe(3);
      expect(created2.id).toBe(4);
    });

    test('should persist created user', async () => {
      const newUser = { name: 'Bob Builder', email: 'bob@example.com' };

      await app.request('/users', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(newUser),
      });

      // Verify user exists
      const res = await app.request('/users/3');
      expect(res.status).toBe(200);
      const user = await res.json();
      expect(user.name).toBe('Bob Builder');
    });

    test('should increase total user count after create', async () => {
      const newUser = { name: 'Charlie', email: 'charlie@example.com' };

      await app.request('/users', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(newUser),
      });

      const res = await app.request('/users');
      const users = await res.json();
      expect(users).toHaveLength(3);
    });
  });

  // ===========================================================================
  // User Controller - PUT /users/:id
  // ===========================================================================

  describe('PUT /users/:id', () => {
    test('should fully update a user', async () => {
      const updateData = { name: 'John Updated', email: 'john.updated@example.com' };

      const res = await app.request('/users/1', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(updateData),
      });

      expect(res.status).toBe(200);
      const user = await res.json();
      expect(user).toEqual({ id: 1, name: 'John Updated', email: 'john.updated@example.com' });
    });

    test('should persist updates', async () => {
      const updateData = { name: 'Jane Updated', email: 'jane.updated@example.com' };

      await app.request('/users/2', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(updateData),
      });

      // Verify update persisted
      const res = await app.request('/users/2');
      const user = await res.json();
      expect(user.name).toBe('Jane Updated');
      expect(user.email).toBe('jane.updated@example.com');
    });

    test('should return 404 for non-existent user', async () => {
      const updateData = { name: 'Nobody', email: 'nobody@example.com' };

      const res = await app.request('/users/999', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(updateData),
      });

      expect(res.status).toBe(404);
      const data = await res.json();
      expect(data.error).toBe('User not found');
    });

    test('should allow partial data in PUT (overwrites fields)', async () => {
      const updateData = { name: 'Only Name' };

      const res = await app.request('/users/1', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(updateData),
      });

      expect(res.status).toBe(200);
      const user = await res.json();
      expect(user.name).toBe('Only Name');
      expect(user.email).toBe('john@example.com'); // Original email preserved
    });
  });

  // ===========================================================================
  // User Controller - PATCH /users/:id
  // ===========================================================================

  describe('PATCH /users/:id', () => {
    test('should partially update user name', async () => {
      const patchData = { name: 'John Patched' };

      const res = await app.request('/users/1', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(patchData),
      });

      expect(res.status).toBe(200);
      const user = await res.json();
      expect(user.name).toBe('John Patched');
      expect(user.email).toBe('john@example.com'); // Unchanged
    });

    test('should partially update user email', async () => {
      const patchData = { email: 'john.patched@example.com' };

      const res = await app.request('/users/1', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(patchData),
      });

      expect(res.status).toBe(200);
      const user = await res.json();
      expect(user.name).toBe('John Doe'); // Unchanged
      expect(user.email).toBe('john.patched@example.com');
    });

    test('should update multiple fields with PATCH', async () => {
      const patchData = { name: 'Jane Patched', email: 'jane.patched@example.com' };

      const res = await app.request('/users/2', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(patchData),
      });

      expect(res.status).toBe(200);
      const user = await res.json();
      expect(user).toEqual({ id: 2, name: 'Jane Patched', email: 'jane.patched@example.com' });
    });

    test('should return 404 for non-existent user', async () => {
      const patchData = { name: 'Ghost' };

      const res = await app.request('/users/999', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(patchData),
      });

      expect(res.status).toBe(404);
      const data = await res.json();
      expect(data.error).toBe('User not found');
    });
  });

  // ===========================================================================
  // User Controller - DELETE /users/:id
  // ===========================================================================

  describe('DELETE /users/:id', () => {
    test('should delete a user and return 204', async () => {
      const res = await app.request('/users/1', { method: 'DELETE' });

      expect(res.status).toBe(204);
    });

    test('should remove user from collection', async () => {
      await app.request('/users/1', { method: 'DELETE' });

      // User should no longer exist
      const res = await app.request('/users/1');
      expect(res.status).toBe(404);
    });

    test('should decrease total user count after delete', async () => {
      await app.request('/users/1', { method: 'DELETE' });

      const res = await app.request('/users');
      const users = await res.json();
      expect(users).toHaveLength(1);
      expect(users[0].id).toBe(2);
    });

    test('should return 404 for non-existent user', async () => {
      const res = await app.request('/users/999', { method: 'DELETE' });

      expect(res.status).toBe(404);
      const data = await res.json();
      expect(data.error).toBe('User not found');
    });

    test('should return 404 when deleting same user twice', async () => {
      await app.request('/users/1', { method: 'DELETE' });
      const res = await app.request('/users/1', { method: 'DELETE' });

      expect(res.status).toBe(404);
    });
  });

  // ===========================================================================
  // Integration Scenarios
  // ===========================================================================

  describe('Integration Scenarios', () => {
    test('full CRUD workflow', async () => {
      // 1. Create a new user
      const createRes = await app.request('/users', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: 'Test User', email: 'test@example.com' }),
      });
      const created = await createRes.json();
      expect(created.id).toBe(3);

      // 2. Read the user
      const readRes = await app.request(`/users/${created.id}`);
      const read = await readRes.json();
      expect(read.name).toBe('Test User');

      // 3. Update the user
      const updateRes = await app.request(`/users/${created.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: 'Updated User', email: 'updated@example.com' }),
      });
      const updated = await updateRes.json();
      expect(updated.name).toBe('Updated User');

      // 4. Delete the user
      const deleteRes = await app.request(`/users/${created.id}`, { method: 'DELETE' });
      expect(deleteRes.status).toBe(204);

      // 5. Verify deletion
      const verifyRes = await app.request(`/users/${created.id}`);
      expect(verifyRes.status).toBe(404);
    });

    test('multiple users with different operations', async () => {
      // Create two users
      await app.request('/users', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: 'User A', email: 'a@example.com' }),
      });
      await app.request('/users', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: 'User B', email: 'b@example.com' }),
      });

      // Verify we now have 4 users
      let listRes = await app.request('/users');
      let users = await listRes.json();
      expect(users).toHaveLength(4);

      // Delete original user
      await app.request('/users/1', { method: 'DELETE' });

      // Update one of the new users
      await app.request('/users/3', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: 'User A Modified' }),
      });

      // Verify final state
      listRes = await app.request('/users');
      users = await listRes.json();
      expect(users).toHaveLength(3);

      const userA = users.find((u: User) => u.id === 3);
      expect(userA.name).toBe('User A Modified');
    });

    test('pagination with limit query parameter', async () => {
      // Add more users
      for (let i = 0; i < 5; i++) {
        await app.request('/users', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ name: `User ${i}`, email: `user${i}@example.com` }),
        });
      }

      // Total should be 7 users
      const allRes = await app.request('/users');
      const allUsers = await allRes.json();
      expect(allUsers).toHaveLength(7);

      // Get first 3
      const limitedRes = await app.request('/users?limit=3');
      const limitedUsers = await limitedRes.json();
      expect(limitedUsers).toHaveLength(3);
      expect(limitedUsers[0].id).toBe(1);
      expect(limitedUsers[2].id).toBe(3);
    });
  });

  // ===========================================================================
  // Edge Cases
  // ===========================================================================

  describe('Edge Cases', () => {
    test('should handle special characters in user data', async () => {
      const userData = {
        name: "O'Brien & Co.",
        email: 'test+special@example.com',
      };

      const res = await app.request('/users', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(userData),
      });

      expect(res.status).toBe(200);
      const user = await res.json();
      expect(user.name).toBe("O'Brien & Co.");
      expect(user.email).toBe('test+special@example.com');
    });

    test('should handle unicode characters', async () => {
      const userData = {
        name: '日本語ユーザー',
        email: 'unicode@example.com',
      };

      const res = await app.request('/users', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(userData),
      });

      expect(res.status).toBe(200);
      const user = await res.json();
      expect(user.name).toBe('日本語ユーザー');
    });

    test('should handle empty string values', async () => {
      const userData = { name: '', email: '' };

      const res = await app.request('/users', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(userData),
      });

      expect(res.status).toBe(200);
      const user = await res.json();
      expect(user.name).toBe('');
      expect(user.email).toBe('');
    });
  });
});

// =============================================================================
// E2E Tests for Exception Handling
// =============================================================================

describe('E2E: Exception Handling', () => {
  let app: App;
  let container: Container;

  // Custom exception filter for testing
  @Catch(NotFoundException)
  class TestNotFoundFilter implements ExceptionFilter<NotFoundException> {
    catch(exception: NotFoundException, _context: ExecutionContext) {
      return {
        status: 404,
        customError: true,
        message: exception.message,
      };
    }
  }

  // Controller that uses HttpExceptions
  @Controller('/items')
  @Injectable()
  @UseFilters(TestNotFoundFilter)
  class ItemController {
    private items = [
      { id: 1, name: 'Item One' },
      { id: 2, name: 'Item Two' },
    ];

    @Get()
    findAll() {
      return this.items;
    }

    @Get('/:id')
    findOne(@Param('id') id: string) {
      const item = this.items.find((i) => i.id === Number.parseInt(id, 10));
      if (!item) {
        throw new NotFoundException(`Item with id ${id} not found`);
      }
      return item;
    }

    @Post()
    create(@Body() data: { name: string }) {
      if (!data.name) {
        throw new BadRequestException('Name is required');
      }
      const item = { id: this.items.length + 1, name: data.name };
      this.items.push(item);
      return item;
    }
  }

  beforeEach(() => {
    container = new Container();
    const router = new Router(container);
    router.registerController(ItemController);
    app = router.build();
  });

  describe('NotFoundException', () => {
    test('should return custom 404 response from filter', async () => {
      const res = await app.request('/items/999');

      expect(res.status).toBe(404);
      const body = await res.json();
      expect(body.customError).toBe(true);
      expect(body.message).toBe('Item with id 999 not found');
    });

    test('should return successful response for existing item', async () => {
      const res = await app.request('/items/1');

      expect(res.status).toBe(200);
      const body = await res.json();
      expect(body.id).toBe(1);
      expect(body.name).toBe('Item One');
    });
  });

  describe('BadRequestException', () => {
    test('should return 400 for BadRequestException', async () => {
      const res = await app.request('/items', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({}),
      });

      expect(res.status).toBe(400);
      const body = await res.json();
      expect(body.statusCode).toBe(400);
      expect(body.message).toBe('Name is required');
    });

    test('should create item with valid data', async () => {
      const res = await app.request('/items', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: 'New Item' }),
      });

      expect(res.status).toBe(200);
      const body = await res.json();
      expect(body.name).toBe('New Item');
    });
  });

  describe('Default Error Handling', () => {
    // Controller that throws generic errors
    @Controller('/errors')
    @Injectable()
    class ErrorController {
      @Get('/generic')
      throwGeneric() {
        throw new Error('Something went wrong');
      }

      @Get('/not-found')
      throwNotFound() {
        throw new NotFoundException('Resource not found');
      }

      @Get('/bad-request')
      throwBadRequest() {
        throw new BadRequestException('Invalid input');
      }
    }

    beforeEach(() => {
      container = new Container();
      const router = new Router(container);
      router.registerController(ErrorController);
      app = router.build();
    });

    test('should return 500 for generic errors', async () => {
      const res = await app.request('/errors/generic');

      expect(res.status).toBe(500);
      const body = await res.json();
      expect(body.statusCode).toBe(500);
      expect(body.message).toBe('Internal Server Error');
    });

    test('should return 404 for NotFoundException with default handler', async () => {
      const res = await app.request('/errors/not-found');

      expect(res.status).toBe(404);
      const body = await res.json();
      expect(body.statusCode).toBe(404);
      expect(body.message).toBe('Resource not found');
    });

    test('should return 400 for BadRequestException with default handler', async () => {
      const res = await app.request('/errors/bad-request');

      expect(res.status).toBe(400);
      const body = await res.json();
      expect(body.statusCode).toBe(400);
      expect(body.message).toBe('Invalid input');
    });
  });
});
