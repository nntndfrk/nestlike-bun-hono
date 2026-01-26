import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  Injectable,
  NotFoundException,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Put,
  Query,
  UseFilters,
  UsePipes,
  ZodValidationPipe,
} from '@nest-bun/core';
import { NotFoundExceptionFilter } from '../common';
import { CreateUserSchema, type UpdateUserDto, type User } from './dto';
import { UserService } from './users.service';

/**
 * User controller - handles HTTP requests for user management.
 * Demonstrates CRUD operations, validation, and exception handling.
 */
@Controller('/users')
@Injectable()
@UseFilters(NotFoundExceptionFilter)
export class UserController {
  constructor(private userService: UserService) {}

  /**
   * GET /users?limit=10
   * Returns all users, optionally limited.
   */
  @Get()
  findAll(@Query('limit') limit?: string): User[] {
    const users = this.userService.getUsers();
    if (limit) {
      return users.slice(0, Number.parseInt(limit, 10));
    }
    return users;
  }

  /**
   * GET /users/:id
   * Returns a single user by ID.
   * @throws NotFoundException if user doesn't exist
   */
  @Get('/:id')
  @UsePipes(ParseIntPipe)
  findOne(@Param('id') id: number): User {
    const user = this.userService.getUser(id);
    if (!user) {
      throw new NotFoundException(`User with id ${id} not found`);
    }
    return user;
  }

  /**
   * POST /users
   * Creates a new user with Zod validation.
   * @throws BadRequestException if validation fails
   */
  @Post()
  @UsePipes(new ZodValidationPipe(CreateUserSchema))
  create(@Body() data: Omit<User, 'id'>): User {
    if (!data.name || !data.email) {
      throw new BadRequestException('Name and email are required');
    }
    return this.userService.createUser(data);
  }

  /**
   * PUT /users/:id
   * Fully updates a user.
   * @throws NotFoundException if user doesn't exist
   */
  @Put('/:id')
  update(@Param('id') id: string, @Body() data: UpdateUserDto): User {
    const user = this.userService.updateUser(Number.parseInt(id, 10), data);
    if (!user) {
      throw new NotFoundException(`User with id ${id} not found`);
    }
    return user;
  }

  /**
   * PATCH /users/:id
   * Partially updates a user.
   * @throws NotFoundException if user doesn't exist
   */
  @Patch('/:id')
  partialUpdate(@Param('id') id: string, @Body() data: UpdateUserDto): User {
    const user = this.userService.updateUser(Number.parseInt(id, 10), data);
    if (!user) {
      throw new NotFoundException(`User with id ${id} not found`);
    }
    return user;
  }

  /**
   * DELETE /users/:id
   * Deletes a user.
   * @throws NotFoundException if user doesn't exist
   */
  @Delete('/:id')
  remove(@Param('id') id: string): null {
    const deleted = this.userService.deleteUser(Number.parseInt(id, 10));
    if (!deleted) {
      throw new NotFoundException(`User with id ${id} not found`);
    }
    return null; // 204 No Content
  }
}
