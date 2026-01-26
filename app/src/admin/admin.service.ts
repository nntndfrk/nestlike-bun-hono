import { Injectable } from '@nest-bun/core';
import { Logger } from '../shared';

/**
 * Admin stats data.
 */
export interface AdminStats {
  totalUsers: number;
  totalProducts: number;
  serverUptime: number;
}

/**
 * Admin secrets data.
 */
export interface AdminSecrets {
  apiKey: string;
  dbPassword: string;
}

/**
 * Admin service - provides administrative functionality.
 */
@Injectable()
export class AdminService {
  private startTime = Date.now();

  constructor(private logger: Logger) {}

  getStats(): AdminStats {
    this.logger.log('Getting admin stats');
    return {
      totalUsers: 2,
      totalProducts: 2,
      serverUptime: Math.floor((Date.now() - this.startTime) / 1000),
    };
  }

  getSecrets(): AdminSecrets {
    this.logger.log('Getting secrets (admin only)');
    return {
      apiKey: 'sk_test_abc123',
      dbPassword: '********',
    };
  }
}
