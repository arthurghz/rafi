import { Injectable, NotFoundException } from '@nestjs/common';
import type { CategoryDto, ProductDto } from '@rafi/contracts';
import { PrismaService } from '../infra/prisma.service';

type ProductInput = {
  name: string;
  priceGs: number;
  categoryId: number;
  divisible?: boolean;
  available?: boolean;
};

@Injectable()
export class MenuService {
  constructor(private readonly prisma: PrismaService) {}

  private toProductDto(p: {
    id: number;
    name: string;
    priceGs: number;
    divisible: boolean;
    available: boolean;
    categoryId: number;
  }): ProductDto {
    return {
      id: p.id,
      name: p.name,
      priceGs: p.priceGs,
      divisible: p.divisible,
      available: p.available,
      categoryId: p.categoryId,
    };
  }

  private toCategoryDto(c: { id: number; name: string }): CategoryDto {
    return { id: c.id, name: c.name };
  }

  async listProducts(): Promise<ProductDto[]> {
    const products = await this.prisma.product.findMany({ orderBy: { name: 'asc' } });
    return products.map((p) => this.toProductDto(p));
  }

  async createProduct(input: ProductInput): Promise<ProductDto> {
    const product = await this.prisma.product.create({
      data: {
        name: input.name,
        priceGs: input.priceGs,
        categoryId: input.categoryId,
        divisible: input.divisible ?? false,
        available: input.available ?? true,
      },
    });
    return this.toProductDto(product);
  }

  async updateProduct(id: number, input: Partial<ProductInput>): Promise<ProductDto> {
    const exists = await this.prisma.product.findUnique({ where: { id } });
    if (!exists) throw new NotFoundException();
    const product = await this.prisma.product.update({
      where: { id },
      data: {
        name: input.name,
        priceGs: input.priceGs,
        categoryId: input.categoryId,
        divisible: input.divisible,
        available: input.available,
      },
    });
    return this.toProductDto(product);
  }

  async deleteProduct(id: number): Promise<{ id: number }> {
    const exists = await this.prisma.product.findUnique({ where: { id } });
    if (!exists) throw new NotFoundException();
    try {
      await this.prisma.product.delete({ where: { id } });
    } catch {
      // FK violation (referenced by order items) — surface as not-found for the demo.
      throw new NotFoundException();
    }
    return { id };
  }

  async listCategories(): Promise<CategoryDto[]> {
    const categories = await this.prisma.category.findMany({ orderBy: { name: 'asc' } });
    return categories.map((c) => this.toCategoryDto(c));
  }

  async createCategory(input: { name: string }): Promise<CategoryDto> {
    const category = await this.prisma.category.create({ data: { name: input.name } });
    return this.toCategoryDto(category);
  }
}
