import { Controller, UseGuards } from '@nestjs/common';
import { TsRestHandler, tsRestHandler } from '@ts-rest/nest';
import { customersContract } from '@rafi/contracts';
import { CustomersService } from './customers.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';

const notFound = {
  status: 404 as const,
  body: { statusCode: 404, error: 'NotFound', message: 'Cliente no encontrado' },
};

@UseGuards(JwtAuthGuard)
@Controller()
export class CustomersController {
  constructor(private readonly customers: CustomersService) {}

  @TsRestHandler(customersContract)
  handler() {
    return tsRestHandler(customersContract, {
      list: async ({ query }) => ({
        status: 200,
        body: await this.customers.list(query.query),
      }),
      create: async ({ body }) => ({
        status: 201,
        body: await this.customers.create(body),
      }),
      get: async ({ params }) => {
        try {
          return { status: 200, body: await this.customers.get(params.id) };
        } catch {
          return notFound;
        }
      },
      update: async ({ params, body }) => {
        try {
          return { status: 200, body: await this.customers.update(params.id, body) };
        } catch {
          return notFound;
        }
      },
      lookupRuc: async ({ params }) => ({
        status: 200,
        body: await this.customers.lookupRuc(params.ruc),
      }),
    });
  }
}
