import {
  BadRequestException,
  Body,
  Controller,
  DefaultValuePipe,
  Get,
  Injectable,
  NotFoundException,
  Param,
  ParseIntPipe,
  Post,
  Query,
  UsePipes,
  ZodValidationPipe,
} from '@nest-bun/core';
import { TrimPipe } from '../common';
import { type CreateProductDto, CreateProductSchema, type Product } from './dto';
import { ProductService } from './products.service';

/**
 * Product controller - demonstrates pipes and validation.
 */
@Controller('/products')
@Injectable()
export class ProductController {
  constructor(private productService: ProductService) {}

  /**
   * GET /products?limit=10
   * Uses DefaultValuePipe to provide default limit.
   * Uses ParseIntPipe to convert limit to number.
   */
  @Get()
  @UsePipes(new DefaultValuePipe('10'), ParseIntPipe)
  findAll(@Query('limit') limit: number): Product[] {
    return this.productService.findAll(limit);
  }

  /**
   * GET /products/search?q=laptop
   * Uses TrimPipe to clean up search query.
   * @throws BadRequestException if query is missing
   */
  @Get('/search')
  @UsePipes(TrimPipe)
  search(@Query('q') query: string): Product[] {
    if (!query) {
      throw new BadRequestException('Search query is required');
    }
    return this.productService.search(query);
  }

  /**
   * GET /products/:id
   * Uses ParseIntPipe to convert id to number.
   * @throws NotFoundException if product doesn't exist
   */
  @Get('/:id')
  @UsePipes(ParseIntPipe)
  findOne(@Param('id') id: number): Product {
    const product = this.productService.findById(id);
    if (!product) {
      throw new NotFoundException(`Product with id ${id} not found`);
    }
    return product;
  }

  /**
   * POST /products
   * Uses ZodValidationPipe to validate request body.
   */
  @Post()
  @UsePipes(new ZodValidationPipe(CreateProductSchema))
  create(@Body() data: CreateProductDto): Product {
    return this.productService.create(data);
  }
}
