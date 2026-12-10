import { createHmac, randomInt, timingSafeEqual } from 'node:crypto';
import { OTP_LENGTH, type OtpPurpose, type OtpSentDto } from '@tripsplit/shared';
import { BadRequestError, TooManyRequestsError, ValidationError } from '../core/errors';
import type { Mailer } from '../infra/mail/mailer';
import { otpEmail } from '../infra/mail/templates';
import type { KeyValueStore } from '../infra/store/key-value-store';

export const OTP_TTL_SECONDS = 10 * 60;
export const OTP_COOLDOWN_SECONDS = 60;
export const OTP_MAX_ATTEMPTS = 5;
export const OTP_HOURLY_SENDS = 8;

const EXPIRED = 'That code has expired. Ask for a new one.';

export class OtpService {
  private readonly key: Buffer;

  constructor(
    private readonly store: KeyValueStore,
    private readonly mailer: Mailer,
    secret: string,
  ) {
    this.key = createHmac('sha256', secret).update('tripsplit:otp:v1').digest();
  }

  async send(purpose: OtpPurpose, email: string, name: string): Promise<OtpSentDto> {
    const cooldownKey = `${this.codeKey(purpose, email)}:cooldown`;
    if (!(await this.store.set(cooldownKey, '1', { ttlSeconds: OTP_COOLDOWN_SECONDS, onlyIfAbsent: true }))) {
      const seconds = Math.max(1, await this.store.ttl(cooldownKey));
      throw new TooManyRequestsError(`Please wait ${seconds} second${seconds === 1 ? '' : 's'} before asking for another code`);
    }
    const sendsKey = `otp:sends:${email}`;
    const sends = await this.store.incr(sendsKey, 3600);
    if (sends > OTP_HOURLY_SENDS) {
      const minutes = Math.max(1, Math.ceil((await this.store.ttl(sendsKey)) / 60));
      throw new TooManyRequestsError(`Too many codes were sent to this email. Try again in ${minutes} minute${minutes === 1 ? '' : 's'}.`);
    }

    const code = String(randomInt(0, 10 ** OTP_LENGTH)).padStart(OTP_LENGTH, '0');
    await this.store.set(this.codeKey(purpose, email), this.digest(purpose, email, code), { ttlSeconds: OTP_TTL_SECONDS });
    await this.store.del(this.attemptsKey(purpose, email));
    try {
      await this.mailer.send({ to: email, ...otpEmail({ purpose, code, name, minutes: OTP_TTL_SECONDS / 60 }) });
    } catch (error) {
      await this.store.del(this.codeKey(purpose, email));
      await this.store.del(cooldownKey);
      throw error;
    }
    return { email, purpose, expiresInSeconds: OTP_TTL_SECONDS, resendInSeconds: OTP_COOLDOWN_SECONDS };
  }

  async verify(purpose: OtpPurpose, email: string, code: string): Promise<void> {
    const stored = await this.store.get(this.codeKey(purpose, email));
    if (stored === null) throw new BadRequestError(EXPIRED, { code: EXPIRED });
    const attempts = await this.store.incr(this.attemptsKey(purpose, email), OTP_TTL_SECONDS);
    if (attempts > OTP_MAX_ATTEMPTS) {
      await this.burn(purpose, email);
      throw new BadRequestError(EXPIRED, { code: EXPIRED });
    }
    const expected = Buffer.from(stored);
    const actual = Buffer.from(this.digest(purpose, email, code.trim()));
    if (expected.length === actual.length && timingSafeEqual(expected, actual)) {
      await this.burn(purpose, email);
      return;
    }
    const left = OTP_MAX_ATTEMPTS - attempts;
    if (left <= 0) {
      await this.burn(purpose, email);
      const message = 'That code is not right and has now expired. Ask for a new one.';
      throw new ValidationError(message, { code: message });
    }
    const message = `That code is not right. ${left} ${left === 1 ? 'try' : 'tries'} left.`;
    throw new ValidationError(message, { code: message });
  }

  private async burn(purpose: OtpPurpose, email: string): Promise<void> {
    await this.store.del(this.codeKey(purpose, email));
    await this.store.del(this.attemptsKey(purpose, email));
  }

  private digest(purpose: OtpPurpose, email: string, code: string): string {
    return createHmac('sha256', this.key).update(`${purpose}:${email}:${code}`).digest('base64url');
  }

  private codeKey(purpose: OtpPurpose, email: string): string {
    return `otp:${purpose}:${email}`;
  }

  private attemptsKey(purpose: OtpPurpose, email: string): string {
    return `otp:${purpose}:${email}:attempts`;
  }
}
