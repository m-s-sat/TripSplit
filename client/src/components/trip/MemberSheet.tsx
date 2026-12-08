'use client';

import { useMemo, useState, type FormEvent } from 'react';
import { Shield, ShieldOff, UserRoundPlus } from 'lucide-react';
import { addMemberSchema, localDateOf, type MemberDto, type UpdateMemberInput } from '@tripsplit/shared';
import { Button } from '@/components/ui/Button';
import { SelectField, TextField } from '@/components/ui/Field';
import { Sheet } from '@/components/ui/Sheet';
import { issuesToFields } from '@/lib/forms';
import { useTripMutation } from '@/lib/queries';
import { api } from '@/lib/session';
import { dayAfterIso, dayStartIso, hasLeft, todayIn, tripDays, type TripDay } from '@/lib/trip';
import { useTripView } from './TripContext';

const UNTIL_END = 'end';

function clampDate(date: string, days: TripDay[]): string {
  const first = days[0]?.date ?? date;
  const last = days[days.length - 1]?.date ?? date;
  if (date < first) return first;
  if (date > last) return last;
  return date;
}

function lastDayBefore(iso: string, timeZone: string): string {
  return localDateOf(Date.parse(iso) - 1, timeZone);
}

export function MemberSheet({ member, onClose }: { member: MemberDto | null; onClose: () => void }) {
  const { me, members } = useTripView();
  const current = member ? (members.get(member.id) ?? member) : null;
  return (
    <Sheet
      open={current !== null}
      onClose={onClose}
      title={current ? (current.id === me.id ? 'Your details' : current.displayName) : 'Person'}
    >
      {current ? <MemberForm key={`${current.id}-${current.version}`} member={current} onDone={onClose} /> : null}
    </Sheet>
  );
}

function MemberForm({ member, onDone }: { member: MemberDto; onDone: () => void }) {
  const { snapshot, me, isAdmin, tripId } = useTripView();
  const { trip } = snapshot;
  const days = useMemo(() => tripDays(trip), [trip]);
  const latest = member.periods[member.periods.length - 1];
  const left = hasLeft(member);
  const initialFrom = clampDate(latest ? localDateOf(latest.activeFrom, trip.timezone) : trip.startDate, days);
  const leftAfter = latest?.activeUntil ? clampDate(lastDayBefore(latest.activeUntil, trip.timezone), days) : null;
  const initialUntil = leftAfter === null || leftAfter === trip.endDate ? UNTIL_END : leftAfter;
  const [name, setName] = useState(member.displayName);
  const [from, setFrom] = useState(initialFrom);
  const [until, setUntil] = useState(initialUntil);
  const [back, setBack] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});

  const save = useTripMutation(tripId, (input: UpdateMemberInput) => api.updateMember(tripId, member.id, input), { success: 'Saved' });
  const role = useTripMutation(
    tripId,
    (next: 'ADMIN' | 'MEMBER') => api.updateMember(tripId, member.id, { role: next, version: member.version }),
    {
      success: member.role === 'ADMIN' ? 'Admin rights removed' : `${member.displayName} is now an admin`,
    },
  );
  const rejoin = useTripMutation(tripId, (date: string) => api.rejoinMember(tripId, member.id, dayStartIso(date, trip.timezone)), {
    success: `${member.displayName} is back on the trip`,
  });

  const isSelf = member.id === me.id;
  const leftOn = leftAfter;
  const comeback = leftOn ? days.filter((d) => d.date > leftOn) : [];

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const next: Record<string, string> = {};
    const trimmed = name.trim();
    if (trimmed.length === 0) next.displayName = 'Required';
    if (until !== UNTIL_END && until < from) next.activeUntil = 'Leaving day must be on or after the joining day';
    setErrors(next);
    if (Object.keys(next).length > 0) return;
    const input: UpdateMemberInput = { version: member.version };
    if (trimmed !== member.displayName) input.displayName = trimmed;
    if (from !== initialFrom) input.activeFrom = dayStartIso(from, trip.timezone);
    if (until !== initialUntil) input.activeUntil = until === UNTIL_END ? null : dayAfterIso(until, trip.timezone);
    if (input.displayName === undefined && input.activeFrom === undefined && input.activeUntil === undefined) {
      onDone();
      return;
    }
    save.mutate(input, { onSuccess: onDone });
  };

  return (
    <div className="grid gap-5">
      <form onSubmit={submit} className="grid gap-4" noValidate>
        <TextField
          label="Name on this trip"
          value={name}
          onChange={(e) => setName(e.target.value)}
          error={errors.displayName}
          maxLength={40}
        />
        <div className="grid grid-cols-2 gap-3">
          <SelectField label="Joins" value={from} onChange={(e) => setFrom(e.target.value)}>
            {days.map((d) => (
              <option key={d.date} value={d.date}>
                {d.label}, {d.short}
              </option>
            ))}
          </SelectField>
          <SelectField label="Leaves" value={until} onChange={(e) => setUntil(e.target.value)} error={errors.activeUntil}>
            <option value={UNTIL_END}>Stays till the end</option>
            {days.slice(0, -1).map((d) => (
              <option key={d.date} value={d.date}>
                After {d.label}
              </option>
            ))}
          </SelectField>
        </div>
        <p className="-mt-1 text-[13px] text-muted">
          Shared costs only split between people on the trip at the time. Fixed bookings like hotels can still include anyone.
        </p>
        <Button type="submit" block loading={save.isPending}>
          Save changes
        </Button>
      </form>

      {left && comeback.length > 0 ? (
        <div className="rounded-2xl border border-line bg-white p-4">
          <p className="text-[14px] font-bold">Coming back?</p>
          <p className="text-[13px] text-muted">
            {isSelf ? 'You left' : `${member.displayName} left`} after Day {days.findIndex((d) => d.date === leftOn) + 1}. Pick the day{' '}
            {isSelf ? 'you rejoin' : 'they rejoin'}.
          </p>
          <div className="mt-3 flex gap-2">
            <select
              value={back}
              onChange={(e) => setBack(e.target.value)}
              aria-label="Rejoin day"
              className="h-11 flex-1 rounded-2xl border border-line bg-white px-3 text-[15px] focus:border-brand focus:outline-none"
            >
              <option value="">Pick a day</option>
              {comeback.map((d) => (
                <option key={d.date} value={d.date}>
                  {d.label}, {d.short}
                </option>
              ))}
            </select>
            <Button
              variant="secondary"
              disabled={!back}
              loading={rejoin.isPending}
              onClick={() => back && rejoin.mutate(back, { onSuccess: onDone })}
            >
              Rejoin
            </Button>
          </div>
        </div>
      ) : null}

      {isAdmin && !isSelf ? (
        <Button
          variant={member.role === 'ADMIN' ? 'ghost' : 'secondary'}
          block
          loading={role.isPending}
          onClick={() => role.mutate(member.role === 'ADMIN' ? 'MEMBER' : 'ADMIN', { onSuccess: onDone })}
        >
          {member.role === 'ADMIN' ? <ShieldOff className="size-4" aria-hidden /> : <Shield className="size-4" aria-hidden />}
          {member.role === 'ADMIN' ? 'Remove admin rights' : 'Make admin'}
        </Button>
      ) : null}
    </div>
  );
}

export function AddPersonSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  return (
    <Sheet
      open={open}
      onClose={onClose}
      title="Add someone"
      description="For friends who are not on the app. You can log expenses for them."
    >
      {open ? <AddPersonForm onDone={onClose} /> : null}
    </Sheet>
  );
}

function AddPersonForm({ onDone }: { onDone: () => void }) {
  const { snapshot, tripId } = useTripView();
  const { trip } = snapshot;
  const days = useMemo(() => tripDays(trip), [trip]);
  const today = todayIn(trip.timezone);
  const [name, setName] = useState('');
  const [from, setFrom] = useState(days.some((d) => d.date === today) ? today : trip.startDate);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const add = useTripMutation(tripId, (input: { displayName: string; activeFrom: string }) => api.addMember(tripId, input), {
    success: 'Added to the trip',
  });

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const input = { displayName: name, activeFrom: dayStartIso(from, trip.timezone) };
    const parsed = addMemberSchema.safeParse(input);
    if (!parsed.success) {
      setErrors(issuesToFields(parsed.error.issues));
      return;
    }
    setErrors({});
    add.mutate(parsed.data, { onSuccess: onDone });
  };

  return (
    <form onSubmit={submit} className="grid gap-4" noValidate>
      <TextField
        label="Name"
        value={name}
        onChange={(e) => setName(e.target.value)}
        error={errors.displayName}
        placeholder="Their first name"
        maxLength={40}
      />
      <SelectField label="Joining from" value={from} onChange={(e) => setFrom(e.target.value)}>
        {days.map((d) => (
          <option key={d.date} value={d.date}>
            {d.label}, {d.short}
            {d.isToday ? ' (today)' : ''}
          </option>
        ))}
      </SelectField>
      <Button type="submit" block size="lg" loading={add.isPending}>
        <UserRoundPlus className="size-4" aria-hidden /> Add to trip
      </Button>
    </form>
  );
}
