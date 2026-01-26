import type { CanActivate, ExecutionContext } from '@nest-bun/core';

/**
 * Guard that checks for Authorization header.
 * When denied, throws ForbiddenException which can be caught by filters.
 */
export class AuthGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const request = context.getRequest();
    const authHeader = request.headers.get('authorization');

    if (!authHeader) {
      console.log('[AuthGuard] No authorization header - access denied');
      return false; // This will throw ForbiddenException
    }

    console.log('[AuthGuard] Authorization header present - access granted');
    return true;
  }
}
