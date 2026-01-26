import { Injectable } from '@nest-bun/core';
import type { CreateUserDto, UpdateUserDto, User } from './dto';
import { UserRepository } from './users.repository';

/**
 * User service - business logic layer.
 */
@Injectable()
export class UserService {
  constructor(private userRepo: UserRepository) {}

  getUsers(): User[] {
    return this.userRepo.findAll();
  }

  getUser(id: number): User | undefined {
    return this.userRepo.findById(id);
  }

  createUser(data: CreateUserDto): User {
    return this.userRepo.create(data);
  }

  updateUser(id: number, data: UpdateUserDto): User | undefined {
    return this.userRepo.update(id, data);
  }

  deleteUser(id: number): boolean {
    return this.userRepo.delete(id);
  }
}
