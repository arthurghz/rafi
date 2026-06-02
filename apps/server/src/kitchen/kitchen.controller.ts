import { Controller, UseGuards } from '@nestjs/common';
import { TsRestHandler, tsRestHandler } from '@ts-rest/nest';
import { kitchenContract } from '@rafi/contracts';
import { KitchenService } from './kitchen.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';

@UseGuards(JwtAuthGuard)
@Controller()
export class KitchenController {
  constructor(private readonly kitchen: KitchenService) {}

  @TsRestHandler(kitchenContract)
  handler() {
    return tsRestHandler(kitchenContract, {
      board: async () => ({ status: 200, body: await this.kitchen.board() }),
    });
  }
}
