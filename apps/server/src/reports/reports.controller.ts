import { Controller, UseGuards } from '@nestjs/common';
import { TsRestHandler, tsRestHandler } from '@ts-rest/nest';
import { reportsContract } from '@rafi/contracts';
import { ReportsService } from './reports.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';

@UseGuards(JwtAuthGuard)
@Controller()
export class ReportsController {
  constructor(private readonly reports: ReportsService) {}

  @TsRestHandler(reportsContract)
  handler() {
    return tsRestHandler(reportsContract, {
      dailySales: async ({ query }) => ({
        status: 200,
        body: await this.reports.dailySales(query.date),
      }),
      topProducts: async ({ query }) => ({
        status: 200,
        body: await this.reports.topProducts(query.date),
      }),
    });
  }
}
