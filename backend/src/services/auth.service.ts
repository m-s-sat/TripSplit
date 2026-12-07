import { randomUUID } from 'node:crypto';
import { eq } from 'drizzle-orm';
import type { AuthResponse, UserDto } from '@tripsplit/shared';
import type { TokenService } from '../core/auth';
import type { Db } from '../db/client';
import { users } from '../db/schema';
import { toUserDto } from '../mappers/dto';
import type { AccessService } from './access.service';

export interface ProfilePatch {
  name?: string;
  upiId?: string;
}

export class AuthService {
  constructor(
    private readonly db: Db,
    private readonly tokens: TokenService,
    private readonly access: AccessService,
  ) {}

  async createGuest(name: string): Promise<AuthResponse> {
    const [user] = await this.db.insert(users).values({ id: randomUUID(), name }).returning();
    return { token: this.tokens.sign(user.id), user: toUserDto(user) };
  }

  async me(userId: string): Promise<UserDto> {
    return toUserDto(await this.access.user(userId));
  }

  async updateProfile(userId: string, input: ProfilePatch): Promise<UserDto> {
    const current = await this.access.user(userId);
    const patch: { name?: string; upiId?: string | null } = {};
    if (input.name !== undefined) patch.name = input.name;
    if (input.upiId !== undefined) patch.upiId = input.upiId === '' ? null : input.upiId;
    if (Object.keys(patch).length === 0) return toUserDto(current);
    const [user] = await this.db.update(users).set(patch).where(eq(users.id, userId)).returning();
    return toUserDto(user);
  }
}
