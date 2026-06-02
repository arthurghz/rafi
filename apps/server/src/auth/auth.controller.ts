import { Controller, Req, UseGuards } from '@nestjs/common';
import { TsRestHandler, tsRestHandler } from '@ts-rest/nest';
import { authContract } from '@rafi/contracts';
import { AuthService } from './auth.service';
import { JwtAuthGuard, JwtUser } from './jwt-auth.guard';

@Controller()
export class AuthController {
  constructor(private readonly auth: AuthService) {}

  @TsRestHandler(authContract.login)
  login() {
    return tsRestHandler(authContract.login, async ({ body }) => {
      try {
        const result = await this.auth.login(body.username, body.password);
        return { status: 200 as const, body: result };
      } catch {
        return {
          status: 401 as const,
          body: { statusCode: 401, error: 'Unauthorized', message: 'Credenciales inválidas' },
        };
      }
    });
  }

  @TsRestHandler(authContract.refresh)
  refresh() {
    return tsRestHandler(authContract.refresh, async ({ body }) => {
      try {
        return { status: 200 as const, body: await this.auth.refresh(body.refreshToken) };
      } catch {
        return {
          status: 401 as const,
          body: { statusCode: 401, error: 'Unauthorized', message: 'Refresh inválido' },
        };
      }
    });
  }

  @UseGuards(JwtAuthGuard)
  @TsRestHandler(authContract.me)
  me(@Req() req: { user: JwtUser }) {
    return tsRestHandler(authContract.me, async () => {
      return { status: 200 as const, body: await this.auth.me(req.user.sub) };
    });
  }
}
