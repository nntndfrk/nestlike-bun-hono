import { Module } from '@nest-bun/core';
import { SharedModule } from '../shared';
import { UserController } from './users.controller';
import { UserRepository } from './users.repository';
import { UserService } from './users.service';

/**
 * Users module - encapsulates user management feature.
 */
@Module({
  imports: [SharedModule],
  providers: [UserRepository, UserService],
  controllers: [UserController],
})
export class UserModule {}
