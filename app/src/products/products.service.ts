import { Injectable } from '@nest-bun/core';
import { Logger } from '../shared';
import type { CreateProductDto, Product } from './dto';

/**
 * Product service - business logic for product management.
 */
@Injectable()
export class ProductService {
  private products: Product[] = [
    { id: 1, name: 'Laptop', price: 999.99, category: 'Electronics' },
    { id: 2, name: 'Coffee Mug', price: 12.99, category: 'Kitchen' },
  ];
  private nextId = 3;

  constructor(private logger: Logger) {}

  findAll(limit?: number): Product[] {
    this.logger.log(`Finding products (limit: ${limit ?? 'none'})`);
    return limit ? this.products.slice(0, limit) : this.products;
  }

  findById(id: number): Product | undefined {
    this.logger.log(`Finding product by id: ${id}`);
    return this.products.find((p) => p.id === id);
  }

  create(data: CreateProductDto): Product {
    this.logger.log(`Creating product: ${data.name}`);
    const product: Product = { id: this.nextId++, ...data };
    this.products.push(product);
    return product;
  }

  search(query: string): Product[] {
    this.logger.log(`Searching products: "${query}"`);
    const q = query.toLowerCase();
    return this.products.filter(
      (p) => p.name.toLowerCase().includes(q) || p.category?.toLowerCase().includes(q)
    );
  }
}
