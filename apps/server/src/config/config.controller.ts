import { Controller, UseGuards } from '@nestjs/common';
import { TsRestHandler, tsRestHandler } from '@ts-rest/nest';
import { configContract } from '@rafi/contracts';
import { ConfigService } from './config.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';

@UseGuards(JwtAuthGuard)
@Controller()
export class ConfigController {
  constructor(private readonly config: ConfigService) {}

  @TsRestHandler(configContract)
  handler() {
    return tsRestHandler(configContract, {
      listPrepStages: async () => ({ status: 200, body: await this.config.listPrepStages() }),
      getTheme: async () => ({ status: 200, body: await this.config.getTheme() }),
      setTheme: async ({ body }) => ({ status: 200, body: await this.config.setTheme(body.tokens) }),
    });
  }
}
