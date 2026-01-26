import { Controller, Get, Inject, Injectable, InjectionToken } from '@nest-bun/core';

/**
 * App configuration token.
 */
export const APP_CONFIG = new InjectionToken<{ port: number }>('APP_CONFIG', {
  factory: () => ({ port: 3000 }),
});

/**
 * Health check response.
 */
export interface HealthCheckResponse {
  status: string;
  timestamp: string;
  port: number;
}

/**
 * Health controller - provides health check endpoint.
 */
@Controller('/health')
@Injectable()
export class HealthController {
  constructor(@Inject(APP_CONFIG) private config: { port: number }) {}

  /**
   * GET /health
   * Returns server health status.
   */
  @Get()
  check(): HealthCheckResponse {
    return {
      status: 'ok',
      timestamp: new Date().toISOString(),
      port: this.config.port,
    };
  }
}
