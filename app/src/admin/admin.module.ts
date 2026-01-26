import { Module } from '@nest-bun/core';
import { SharedModule } from '../shared';
import { AdminController } from './admin.controller';
import { AdminService } from './admin.service';

/**
 * Admin module - encapsulates administrative functionality.
 * Demonstrates guards and interceptors.
 */
@Module({
  imports: [SharedModule],
  providers: [AdminService],
  controllers: [AdminController],
})
export class AdminModule {}
