import { Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { verify } from '@node-rs/argon2';
import type { UserDto } from '@rafi/contracts';
import { PrismaService } from '../infra/prisma.service';

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwt: JwtService,
  ) {}

  private get secret() {
    return process.env.JWT_SECRET ?? 'dev-secret';
  }

  async login(username: string, password: string) {
    const user = await this.prisma.user.findUnique({
      where: { username },
      include: { role: true },
    });
    if (!user) throw new UnauthorizedException('Credenciales inválidas');
    const valid = await verify(user.passwordHash, password).catch(() => false);
    if (!valid) throw new UnauthorizedException('Credenciales inválidas');
    return this.issue(user.id, user.username, user.name, user.role.code);
  }

  async refresh(refreshToken: string) {
    try {
      const payload = await this.jwt.verifyAsync<{ sub: number }>(refreshToken, {
        secret: this.secret,
      });
      const user = await this.prisma.user.findUnique({
        where: { id: payload.sub },
        include: { role: true },
      });
      if (!user) throw new Error('gone');
      const tokens = await this.issue(user.id, user.username, user.name, user.role.code);
      return { accessToken: tokens.accessToken, refreshToken: tokens.refreshToken };
    } catch {
      throw new UnauthorizedException('Refresh inválido');
    }
  }

  async me(userId: number): Promise<UserDto> {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      include: { role: true },
    });
    if (!user) throw new UnauthorizedException();
    return { id: user.id, username: user.username, name: user.name, role: user.role.code as UserDto['role'] };
  }

  private async issue(id: number, username: string, name: string, role: string) {
    const accessToken = await this.jwt.signAsync(
      { sub: id, username, role },
      { secret: this.secret, expiresIn: process.env.JWT_ACCESS_TTL ?? '1h' },
    );
    const refreshToken = await this.jwt.signAsync(
      { sub: id, typ: 'refresh' },
      { secret: this.secret, expiresIn: process.env.JWT_REFRESH_TTL ?? '7d' },
    );
    return {
      accessToken,
      refreshToken,
      user: { id, username, name, role: role as UserDto['role'] } satisfies UserDto,
    };
  }
}
