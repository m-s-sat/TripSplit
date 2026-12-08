'use client';

import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { useEffect, useId, useMemo, useState, type FormEvent } from 'react';
import { ArrowRight, CalendarDays, Lock, SearchX, UserRoundCheck } from 'lucide-react';
import { formatDateShort } from '@tripsplit/shared';
import { FormPage } from '@/components/FormPage';
import { Button } from '@/components/ui/Button';
import { TextField } from '@/components/ui/Field';
import { Avatar, AvatarStack, Card, Chip, EmptyState, Skeleton, moveRadioFocus, rovingTabIndex } from '@/components/ui/bits';
import { cn } from '@/lib/cn';
import { useToast } from '@/components/ui/Toast';
import { errorMessage } from '@/lib/api';
import { useJoinPreview } from '@/lib/queries';
import { api, ensureSession, useSession } from '@/lib/session';
import { dayStartIso, tripDays } from '@/lib/trip';

export default function JoinPage() {
  const params = useParams<{ code: string }>();
  const code = (params.code ?? '').toUpperCase();
  const router = useRouter();
  const toast = useToast();
  const { session, ready } = useSession();
  const preview = useJoinPreview(code);
  const [name, setName] = useState('');
  const [fromDate, setFromDate] = useState<string | null>(null);
  const [claimId, setClaimId] = useState<string | null>(null);
  const [nameError, setNameError] = useState<string | undefined>();
  const [joining, setJoining] = useState(false);
  const joiningFromId = useId();

  const trip = preview.data?.trip;
  const days = useMemo(() => (trip ? tripDays(trip) : []), [trip]);
  const defaultDate = useMemo(() => days.find((d) => d.isToday)?.date ?? days[0]?.date ?? null, [days]);
  const selectedDate = fromDate ?? defaultDate;
  const claimable = preview.data?.members.filter((m) => m.claimable) ?? [];

  useEffect(() => {
    if (preview.data?.memberId) router.replace(`/t/${preview.data.trip.id}`);
  }, [preview.data, router]);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (!trip || !selectedDate) return;
    if (!session && !claimId && name.trim().length === 0) {
      setNameError('Add your name so the group knows who joined');
      return;
    }
    setJoining(true);
    try {
      const claimed = claimable.find((m) => m.id === claimId);
      await ensureSession(claimed ? claimed.displayName : name.trim());
      const result = await api.join(code, {
        name: claimId ? undefined : name.trim() || undefined,
        activeFrom: dayStartIso(selectedDate, trip.timezone),
        claimMemberId: claimId ?? undefined,
      });
      router.replace(`/t/${result.tripId}`);
    } catch (error) {
      toast.error(errorMessage(error));
      setJoining(false);
    }
  };

  return (
    <FormPage
      title="Join a trip"
      headline={
        <>
          Your group is
          <br />
          <span className="text-saffron-bright">waiting for you.</span>
        </>
      }
      points={[
        'Pick the day you join and you only share costs from then on',
        'See the route, expenses and balances update live',
        'Settle up at the end in the fewest payments',
      ]}
    >
      {preview.isPending || !ready ? (
        <div className="mt-2 grid gap-3">
          <Skeleton className="h-40" />
          <Skeleton className="h-56" />
        </div>
      ) : preview.isError || !trip ? (
        <EmptyState
          icon={<SearchX className="size-5" aria-hidden />}
          title="Invite not found"
          body={preview.error ? errorMessage(preview.error) : 'Check the code and try again.'}
          action={
            <Link href="/" className="text-sm font-semibold text-brand">
              Go home
            </Link>
          }
        />
      ) : (
        <form onSubmit={submit} className="mt-2 grid gap-4" noValidate>
          <section className="rounded-[26px] bg-ink p-5 text-white shadow-[var(--shadow-card)]">
            <p className="text-[12px] font-bold uppercase tracking-[0.12em] text-white/50">You are invited to</p>
            <h2 className="mt-1 text-2xl font-extrabold tracking-tight">{trip.name}</h2>
            <p className="mt-1 flex items-center gap-1.5 text-white/75">
              {trip.originLabel}
              <ArrowRight className="size-4" aria-hidden />
              {trip.destinationLabel}
            </p>
            <div className="mt-4 flex items-center justify-between">
              <span className="flex items-center gap-1.5 text-sm text-white/75">
                <CalendarDays className="size-4" aria-hidden />
                {formatDateShort(trip.startDate)} to {formatDateShort(trip.endDate)}
              </span>
              <AvatarStack people={preview.data.members.map((m) => ({ id: m.id, name: m.displayName, color: m.color }))} />
            </div>
          </section>

          {trip.status === 'CLOSED' ? (
            <EmptyState
              icon={<Lock className="size-5" aria-hidden />}
              title="This trip is closed"
              body="Ask an admin to reopen it if you still need to join."
            />
          ) : (
            <>
              {claimable.length > 0 ? (
                <Card>
                  <h3 className="flex items-center gap-2 font-bold">
                    <UserRoundCheck className="size-4 text-brand" aria-hidden />
                    Already added by the group?
                  </h3>
                  <p className="mt-1 text-sm text-muted">Pick your name to take over your spot and the expenses already logged for you.</p>
                  <div className="mt-3 flex flex-wrap gap-2">
                    {claimable.map((m) => (
                      <Chip
                        key={m.id}
                        selected={claimId === m.id}
                        color={m.color}
                        onClick={() => setClaimId(claimId === m.id ? null : m.id)}
                      >
                        <Avatar name={m.displayName} color={m.color} size={20} />
                        {m.displayName}
                      </Chip>
                    ))}
                  </div>
                </Card>
              ) : null}

              {!claimId ? (
                <Card className="grid gap-4">
                  {!session ? (
                    <TextField
                      label="Your name"
                      value={name}
                      onChange={(e) => {
                        setName(e.target.value);
                        setNameError(undefined);
                      }}
                      placeholder="Neha"
                      maxLength={40}
                      autoComplete="given-name"
                      error={nameError}
                    />
                  ) : (
                    <p className="text-sm text-muted">
                      Joining as <span className="font-semibold text-ink">{session.user.name}</span>
                    </p>
                  )}
                  <div>
                    <p id={joiningFromId} className="text-[13px] font-semibold text-ink-soft">
                      Joining from
                    </p>
                    <p className="mt-0.5 text-[13px] text-muted">
                      You only share costs from this day on. Earlier expenses are not split with you.
                    </p>
                    <div
                      role="radiogroup"
                      aria-labelledby={joiningFromId}
                      className="no-scrollbar -mx-1 mt-3 flex gap-2 overflow-x-auto px-1 pb-1"
                    >
                      {days.map((d, index) => {
                        const checked = selectedDate === d.date;
                        return (
                          <button
                            key={d.date}
                            type="button"
                            role="radio"
                            aria-checked={checked}
                            tabIndex={rovingTabIndex(checked, index, selectedDate !== null)}
                            onKeyDown={moveRadioFocus}
                            onClick={() => setFromDate(d.date)}
                            className={cn(
                              'flex min-w-[68px] shrink-0 flex-col items-center rounded-2xl border px-3 py-2.5 transition',
                              checked ? 'border-brand bg-brand text-white' : 'border-line bg-white text-ink hover:border-ink/20',
                            )}
                          >
                            <span className="text-[13px] font-bold">{d.label}</span>
                            <span className={cn('text-[11px]', checked ? 'text-white/75' : 'text-muted')}>
                              {d.isToday ? 'Today' : d.short}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </Card>
              ) : null}

              <Button type="submit" size="lg" block loading={joining}>
                Join trip
              </Button>
            </>
          )}
        </form>
      )}
    </FormPage>
  );
}
