import { Module } from '@nest-bun/core';
import { APP_CONFIG, HealthController } from './health.controller';

/**
 * Health module - provides health check endpoint.
 */
@Module({
  providers: [{ token: APP_CONFIG, useFactory: () => ({ port: 3000 }) }],
  controllers: [HealthController],
})
export class HealthModule {}
