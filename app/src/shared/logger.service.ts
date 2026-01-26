import {
  Injectable,
  type OnApplicationBootstrap,
  type OnApplicationShutdown,
  type OnModuleDestroy,
  type OnModuleInit,
} from '@nest-bun/core';

/**
 * Logger service - demonstrates lifecycle hooks.
 */
@Injectable()
export class Logger
  implements OnModuleInit, OnApplicationBootstrap, OnModuleDestroy, OnApplicationShutdown
{
  private prefix = '[App]';

  onModuleInit(): void {
    console.log('[Logger] onModuleInit - Logger initialized');
  }

  onApplicationBootstrap(): void {
    console.log('[Logger] onApplicationBootstrap - Application ready');
  }

  onModuleDestroy(): void {
    console.log('[Logger] onModuleDestroy - Cleaning up...');
  }

  onApplicationShutdown(signal?: string): void {
    console.log(`[Logger] onApplicationShutdown - Shutdown complete (signal: ${signal ?? 'none'})`);
  }

  log(message: string): void {
    console.log(`${this.prefix} ${new Date().toISOString()} - ${message}`);
  }

  error(message: string): void {
    console.error(`${this.prefix} ${new Date().toISOString()} - ERROR: ${message}`);
  }

  warn(message: string): void {
    console.warn(`${this.prefix} ${new Date().toISOString()} - WARN: ${message}`);
  }

  debug(message: string): void {
    console.debug(`${this.prefix} ${new Date().toISOString()} - DEBUG: ${message}`);
  }
}
