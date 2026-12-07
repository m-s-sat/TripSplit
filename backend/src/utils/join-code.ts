import { randomBytes } from 'node:crypto';

export class JoinCode {
  private static readonly alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

  static generate(length = 6): string {
    return [...randomBytes(length)].map((byte) => JoinCode.alphabet[byte % JoinCode.alphabet.length]).join('');
  }

  static normalise(code: string): string {
    return code.trim().toUpperCase();
  }
}
