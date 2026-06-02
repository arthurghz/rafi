import { Controller, UseGuards } from '@nestjs/common';
import { TsRestHandler, tsRestHandler } from '@ts-rest/nest';
import { menuContract } from '@rafi/contracts';
import { MenuService } from './menu.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';

const notFound = {
  status: 404 as const,
  body: { statusCode: 404, error: 'NotFound', message: 'Producto no encontrado' },
};

@UseGuards(JwtAuthGuard)
@Controller()
export class MenuController {
  constructor(private readonly menu: MenuService) {}

  @TsRestHandler(menuContract)
  handler() {
    return tsRestHandler(menuContract, {
      listProducts: async () => ({ status: 200, body: await this.menu.listProducts() }),
      createProduct: async ({ body }) => ({
        status: 201,
        body: await this.menu.createProduct(body),
      }),
      updateProduct: async ({ params, body }) => {
        try {
          return { status: 200, body: await this.menu.updateProduct(params.id, body) };
        } catch {
          return notFound;
        }
      },
      deleteProduct: async ({ params }) => {
        try {
          return { status: 200, body: await this.menu.deleteProduct(params.id) };
        } catch {
          return notFound;
        }
      },
      listCategories: async () => ({ status: 200, body: await this.menu.listCategories() }),
      createCategory: async ({ body }) => ({
        status: 201,
        body: await this.menu.createCategory(body),
      }),
    });
  }
}
