import type { PipeTransform } from '@nest-bun/core';

/**
 * Custom pipe that trims string values.
 */
export class TrimPipe implements PipeTransform<string, string> {
  transform(value: string): string {
    return typeof value === 'string' ? value.trim() : value;
  }
}
