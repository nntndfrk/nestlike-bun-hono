import {
  Controller,
  Get,
  Headers,
  Injectable,
  UseFilters,
  UseGuards,
  UseInterceptors,
} from '@nest-bun/core';
import {
  AdminGuard,
  AuthGuard,
  HttpExceptionFilter,
  LoggingInterceptor,
  TimingInterceptor,
  TransformInterceptor,
} from '../common';
import { AdminService, type AdminSecrets, type AdminStats } from './admin.service';

/**
 * Admin controller - demonstrates guards, interceptors, and exception filters.
 *
 * - All routes require authentication (AuthGuard on controller)
 * - All routes are logged (LoggingInterceptor on controller)
 * - All HttpExceptions are formatted by HttpExceptionFilter
 * - /admin/secrets requires admin role (AdminGuard on method)
 * - /admin/stats wraps response (TransformInterceptor on method)
 */
@Controller('/admin')
@Injectable()
@UseGuards(AuthGuard)
@UseInterceptors(LoggingInterceptor)
@UseFilters(HttpExceptionFilter)
export class AdminController {
  constructor(private adminService: AdminService) {}

  /**
   * GET /admin/stats
   * Requires: Authorization header
   * Response is wrapped by TransformInterceptor.
   */
  @Get('/stats')
  @UseInterceptors(TransformInterceptor)
  getStats(): AdminStats {
    return this.adminService.getStats();
  }

  /**
   * GET /admin/secrets
   * Requires: Authorization header with 'admin'
   * Demonstrates stacking guards: AuthGuard + AdminGuard.
   * Guard failure throws ForbiddenException, caught by HttpExceptionFilter.
   */
  @Get('/secrets')
  @UseGuards(AdminGuard)
  @UseInterceptors(TimingInterceptor)
  getSecrets(): AdminSecrets {
    return this.adminService.getSecrets();
  }

  /**
   * GET /admin/profile
   * Requires: Authorization header
   * Shows the authorization header value.
   */
  @Get('/profile')
  getProfile(@Headers('authorization') auth: string): { authenticated: boolean; token: string } {
    return {
      authenticated: true,
      token: `${auth?.substring(0, 20)}...`,
    };
  }
}
