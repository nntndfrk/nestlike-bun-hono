import { Injectable } from '@nest-bun/core';
import { Logger } from '../shared';
import type { CreateUserDto, UpdateUserDto, User } from './dto';

/**
 * User repository - simulates database operations.
 */
@Injectable()
export class UserRepository {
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

  create(data: CreateUserDto): User {
    this.logger.log(`Creating user: ${data.name}`);
    const user: User = { id: this.nextId++, ...data };
    this.users.push(user);
    return user;
  }

  update(id: number, data: UpdateUserDto): User | undefined {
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
