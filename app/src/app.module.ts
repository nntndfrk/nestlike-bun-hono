import { Module } from '@nest-bun/core';
import { AdminModule } from './admin';
import { HealthModule } from './health';
import { ProductModule } from './products';
import { UserModule } from './users';

/**
 * App module - root module that imports all feature modules.
 */
@Module({
  imports: [UserModule, HealthModule, ProductModule, AdminModule],
})
export class AppModule {}
