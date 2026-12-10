import type { AppConfig } from '../config';
import { systemClock, type Clock } from './clock';
import { DisabledGoogleVerifier, GoogleIdTokenVerifier, type GoogleVerifier } from './google/google-verifier';
import { ConsoleMailer, UnconfiguredMailer, type Mailer } from './mail/mailer';
import { SmtpMailer } from './mail/smtp-mailer';
import type { KeyValueStore } from './store/key-value-store';
import { MemoryStore } from './store/memory-store';
import { RedisStore } from './store/redis-store';

export interface Infrastructure {
  store: KeyValueStore;
  mailer: Mailer;
  google: GoogleVerifier;
  clock?: Clock;
}

function createMailer(config: AppConfig): Mailer {
  if (config.mail.host) return new SmtpMailer(config.mail);
  if (config.production) {
    console.warn('SMTP_HOST is not set, so email codes and invites are turned off');
    return new UnconfiguredMailer();
  }
  return new ConsoleMailer();
}

export function createInfrastructure(config: AppConfig): Infrastructure {
  if (!config.redisUrl && config.production) console.warn('REDIS_URL is not set, so codes and sessions live in this process only');
  return {
    store: config.redisUrl ? new RedisStore(config.redisUrl) : new MemoryStore(),
    mailer: createMailer(config),
    google: config.googleClientId ? new GoogleIdTokenVerifier(config.googleClientId) : new DisabledGoogleVerifier(),
    clock: systemClock,
  };
}
