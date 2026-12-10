'use client';

import { useState, type FormEvent } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { ChevronRight, Share2, Smartphone, UserRoundPlus } from 'lucide-react';
import { formatMoney, tripWindow, updateMeSchema, type MemberDto } from '@tripsplit/shared';
import { ExitTripCard } from '@/components/trip/ExitTrip';
import { AddPersonSheet, MemberSheet } from '@/components/trip/MemberSheet';
import { useTripView } from '@/components/trip/TripContext';
import { Button } from '@/components/ui/Button';
import { TextField } from '@/components/ui/Field';
import { useToast } from '@/components/ui/Toast';
import { Avatar, Card, Pill, SectionTitle, TwoColumn } from '@/components/ui/bits';
import { errorMessage } from '@/lib/api';
import { authStore } from '@/lib/auth';
import { cn } from '@/lib/cn';
import { activeMembers, isExited } from '@/lib/exit';
import { issuesToFields } from '@/lib/forms';
import { queryKeys } from '@/lib/queries';
import { api, useSession } from '@/lib/session';
import { hasLeft, isActiveAt, periodLabel } from '@/lib/trip';

export default function PeoplePage() {
  const { snapshot, me, isAdmin, isClosed, online, openInvite } = useTripView();
  const { trip } = snapshot;
  const [editing, setEditing] = useState<MemberDto | null>(null);
  const [adding, setAdding] = useState(false);
  const [now] = useState(() => Date.now());
  const span = tripWindow(trip.startDate, trip.endDate, trip.timezone);
  const underway = now >= span.from && now <= span.until;

  const sorted = [...snapshot.members].sort((a, b) => {
    if (a.id === me.id) return -1;
    if (b.id === me.id) return 1;
    return (
      Number(isExited(a)) - Number(isExited(b)) || Number(hasLeft(a)) - Number(hasLeft(b)) || a.displayName.localeCompare(b.displayName)
    );
  });
  const onTrip = activeMembers(snapshot.members).length;
  const exitedCount = snapshot.members.length - onTrip;

  const canEdit = (m: MemberDto) => !isClosed && !isExited(m) && (m.id === me.id || isAdmin);

  return (
    <>
      <TwoColumn
        main={
          <>
            <SectionTitle
              action={
                !isClosed ? (
                  <button
                    type="button"
                    onClick={() => setAdding(true)}
                    className="inline-flex items-center gap-1 text-[13px] font-semibold text-brand"
                  >
                    <UserRoundPlus className="size-4" aria-hidden /> Add someone
                  </button>
                ) : null
              }
            >
              {onTrip} {onTrip === 1 ? 'person' : 'people'}
              {exitedCount > 0 ? `, ${exitedCount} exited` : ''}
            </SectionTitle>

            <Card className="divide-y divide-line p-0">
              {sorted.map((m) => {
                const net = snapshot.ledger[m.id]?.net ?? 0;
                const away = underway && !isActiveAt(m, now);
                const exited = isExited(m);
                const left = hasLeft(m);
                const editable = canEdit(m);
                const body = (
                  <>
                    <Avatar name={m.displayName} color={m.color} size={40} online={online.has(m.id)} dimmed={left || exited} />
                    <div className="min-w-0 flex-1">
                      <p className="flex flex-wrap items-center gap-1.5 text-[15px] font-semibold">
                        <span className="truncate">{m.displayName}</span>
                        {m.id === me.id ? <Pill tone="brand">You</Pill> : null}
                        {m.role === 'ADMIN' ? <Pill>Admin</Pill> : null}
                        {m.userId === null ? <Pill>Not on the app</Pill> : null}
                        {exited ? <Pill>Exited</Pill> : null}
                      </p>
                      <p className={cn('text-[13px]', left && !exited ? 'text-owes' : 'text-muted')}>
                        {exited ? 'Exited the trip after settling up' : periodLabel(m, trip)}
                        {exited ? '' : left ? ' · left' : away ? ' · not here right now' : ''}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className={cn('text-[14px] font-bold tabular-nums', net > 0 ? 'text-gets' : net < 0 ? 'text-owes' : 'text-muted')}>
                        {net === 0 ? 'settled' : formatMoney(net, trip.currency, { signed: true, compact: true })}
                      </p>
                    </div>
                    {editable ? <ChevronRight className="size-4 shrink-0 text-faint" aria-hidden /> : null}
                  </>
                );
                return editable ? (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setEditing(m)}
                    className="flex w-full items-center gap-3 px-4 py-3 text-left transition hover:bg-paper/70"
                  >
                    {body}
                  </button>
                ) : (
                  <div key={m.id} className="flex items-center gap-3 px-4 py-3">
                    {body}
                  </div>
                );
              })}
            </Card>
          </>
        }
        side={
          <>
            {!isClosed ? (
              <Card className="mt-6 flex items-center gap-3">
                <div className="min-w-0 flex-1">
                  <p className="text-[15px] font-bold">Invite your group</p>
                  <p className="text-[13px] text-muted">
                    Code <span className="font-mono font-bold tracking-widest text-ink">{trip.joinCode}</span>, anyone with it can join.
                  </p>
                </div>
                <Button size="sm" onClick={openInvite}>
                  <Share2 className="size-4" aria-hidden /> Invite
                </Button>
              </Card>
            ) : null}

            <SectionTitle>Getting paid</SectionTitle>
            <UpiCard />
            <ExitTripCard />
          </>
        }
      />

      <MemberSheet member={editing} onClose={() => setEditing(null)} />
      <AddPersonSheet open={adding} onClose={() => setAdding(false)} />
    </>
  );
}

function UpiCard() {
  const { viewer } = useSession();
  const client = useQueryClient();
  const toast = useToast();
  const [value, setValue] = useState(viewer?.upiId ?? '');
  const [error, setError] = useState<string | undefined>();
  const [saving, setSaving] = useState(false);

  if (!viewer) return null;

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const parsed = updateMeSchema.safeParse({ upiId: value });
    if (!parsed.success) {
      setError(issuesToFields(parsed.error.issues).upiId ?? 'Check this UPI ID');
      return;
    }
    setError(undefined);
    setSaving(true);
    try {
      const user = await api.updateMe({ upiId: parsed.data.upiId ?? '' });
      authStore.updateUser(user);
      await client.invalidateQueries({ queryKey: queryKeys.allTrips });
      toast.show(user.upiId ? 'UPI ID saved. Friends can now pay you in one tap.' : 'UPI ID removed');
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Card>
      <form onSubmit={submit} className="grid gap-3" noValidate>
        <div className="flex items-start gap-3">
          <span className="flex size-10 shrink-0 items-center justify-center rounded-2xl bg-gets-soft text-gets">
            <Smartphone className="size-5" aria-hidden />
          </span>
          <p className="text-[13px] text-muted">
            Add your UPI ID and anyone who owes you gets a Pay with UPI button with the exact amount filled in.
          </p>
        </div>
        <TextField
          label="Your UPI ID"
          value={value}
          onChange={(e) => setValue(e.target.value)}
          placeholder="name@okbank"
          autoComplete="off"
          autoCapitalize="none"
          spellCheck={false}
          error={error}
        />
        <Button type="submit" variant="secondary" loading={saving} disabled={value.trim() === (viewer.upiId ?? '')}>
          Save UPI ID
        </Button>
      </form>
    </Card>
  );
}
