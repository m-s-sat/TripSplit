import { Mail } from 'lucide-react';
import type { AccountDto } from '@tripsplit/shared';
import { Avatar, Pill } from '@/components/ui/bits';

export const ACCOUNT_AVATAR_COLOR = '#4338CA';
const CARD_AVATAR_SIZE = 60;

interface AccountCardProps {
  account: AccountDto;
}

export function AccountCard({ account }: AccountCardProps) {
  return (
    <section aria-label="Your account" className="rounded-[26px] bg-ink p-5 text-white shadow-[var(--shadow-card)]">
      <div className="flex items-center gap-4">
        <Avatar name={account.name} color={ACCOUNT_AVATAR_COLOR} size={CARD_AVATAR_SIZE} />
        <div className="min-w-0 flex-1">
          <h2 className="truncate text-[21px] font-extrabold leading-tight tracking-tight">{account.name}</h2>
          {account.username ? <p className="mt-0.5 truncate text-[14px] font-semibold text-white/80">@{account.username}</p> : null}
        </div>
      </div>
      {account.email ? (
        <p className="mt-4 flex items-center gap-2 text-[13px] text-white/75">
          <Mail className="size-4 shrink-0" aria-hidden />
          <span className="sr-only">Email: </span>
          <span className="min-w-0 break-all">{account.email}</span>
        </p>
      ) : null}
      {account.googleLinked ? (
        <div className="mt-3">
          <Pill tone="brand">Google linked</Pill>
        </div>
      ) : null}
    </section>
  );
}
