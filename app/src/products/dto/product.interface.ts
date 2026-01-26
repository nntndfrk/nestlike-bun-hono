import { z } from 'zod';

/**
 * Product entity interface.
 */
export interface Product {
  id: number;
  name: string;
  price: number;
  category?: string;
}

/**
 * Zod schema for product creation validation.
 */
export const CreateProductSchema = z.object({
  name: z.string().min(1, 'Name is required'),
  price: z.number().positive('Price must be positive'),
  category: z.string().optional(),
});

export type CreateProductDto = z.infer<typeof CreateProductSchema>;

/**
 * Zod schema for product update validation.
 */
export const UpdateProductSchema = z.object({
  name: z.string().min(1, 'Name is required').optional(),
  price: z.number().positive('Price must be positive').optional(),
  category: z.string().optional(),
});

export type UpdateProductDto = z.infer<typeof UpdateProductSchema>;
