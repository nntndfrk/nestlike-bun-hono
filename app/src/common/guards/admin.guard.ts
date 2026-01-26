import type { CanActivate, ExecutionContext } from '@nest-bun/core';

/**
 * Guard that checks for admin role.
 * In a real app, this would validate JWT claims or check a database.
 */
export class AdminGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const request = context.getRequest();
    const authHeader = request.headers.get('authorization');

    // Simplified: check if header contains 'admin'
    const isAdmin = authHeader?.toLowerCase().includes('admin');

    if (!isAdmin) {
      console.log('[AdminGuard] Not an admin - access denied');
      return false; // This will throw ForbiddenException
    }

    console.log('[AdminGuard] Admin access granted');
    return true;
  }
}
