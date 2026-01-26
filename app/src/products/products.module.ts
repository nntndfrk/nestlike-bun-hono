import { Module } from '@nest-bun/core';
import { SharedModule } from '../shared';
import { ProductController } from './products.controller';
import { ProductService } from './products.service';

/**
 * Products module - encapsulates product management feature.
 */
@Module({
  imports: [SharedModule],
  providers: [ProductService],
  controllers: [ProductController],
})
export class ProductModule {}
