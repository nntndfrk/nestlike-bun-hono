import { z } from 'zod';

/**
 * User entity interface.
 */
export interface User {
  id: number;
  name: string;
  email: string;
}

/**
 * Zod schema for user creation validation.
 */
export const CreateUserSchema = z.object({
  name: z.string().min(1, 'Name is required'),
  email: z.string().email('Invalid email address'),
});

export type CreateUserDto = z.infer<typeof CreateUserSchema>;

/**
 * Zod schema for user update validation.
 */
export const UpdateUserSchema = z.object({
  name: z.string().min(1, 'Name is required').optional(),
  email: z.string().email('Invalid email address').optional(),
});

export type UpdateUserDto = z.infer<typeof UpdateUserSchema>;
