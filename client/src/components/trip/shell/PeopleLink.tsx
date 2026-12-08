import Link from 'next/link';
import type { MemberDto } from '@tripsplit/shared';
import { Avatar } from '@/components/ui/bits';

interface PeopleLinkProps {
  href: string;
  members: MemberDto[];
  online: ReadonlySet<string>;
  label: string;
  max: number;
  avatarSize: number;
  className: string;
}

export function PeopleLink({ href, members, online, label, max, avatarSize, className }: PeopleLinkProps) {
  return (
    <Link href={href} className={className}>
      <span className="flex -space-x-1.5" aria-hidden>
        {members.slice(0, max).map((m) => (
          <Avatar key={m.id} name={m.displayName} color={m.color} size={avatarSize} online={online.has(m.id)} />
        ))}
      </span>
      <span className="sr-only">People on this trip: </span>
      <span className="text-[12px] font-medium text-muted">{label}</span>
    </Link>
  );
}
