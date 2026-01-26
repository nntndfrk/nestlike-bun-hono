import { Module } from '@nest-bun/core';
import { Logger } from './logger.service';

/**
 * Shared module - provides common services to other modules.
 */
@Module({
  providers: [Logger],
  exports: [Logger],
})
export class SharedModule {}
