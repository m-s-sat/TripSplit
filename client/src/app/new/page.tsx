'use client';

import { useRouter } from 'next/navigation';
import { useMemo, useState, type FormEvent } from 'react';
import { ChevronDown } from 'lucide-react';
import { CURRENCIES, CURRENCY_CODES, addDays, createTripSchema, diffDays, localDateOf } from '@tripsplit/shared';
import { FormPage } from '@/components/FormPage';
import { Button } from '@/components/ui/Button';
import { SelectField, TextField } from '@/components/ui/Field';
import { Card } from '@/components/ui/bits';
import { useToast } from '@/components/ui/Toast';
import { ApiError, errorMessage } from '@/lib/api';
import { COMMON_TIME_ZONES, browserTimeZone, issuesToFields } from '@/lib/forms';
import { PLACES } from '@/lib/places';
import { api, ensureSession, useSession } from '@/lib/session';

export default function NewTripPage() {
  const router = useRouter();
  const toast = useToast();
  const { session, ready } = useSession();
  const zone = useMemo(() => browserTimeZone(), []);
  const today = useMemo(() => localDateOf(Date.now(), zone), [zone]);

  const [yourName, setYourName] = useState('');
  const [name, setName] = useState('');
  const [origin, setOrigin] = useState('');
  const [destination, setDestination] = useState('');
  const [startDate, setStartDate] = useState(today);
  const [endDate, setEndDate] = useState(addDays(today, 3));
  const [currency, setCurrency] = useState('INR');
  const [timezone, setTimezone] = useState(zone);
  const [showMore, setShowMore] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);

  const zones = useMemo(() => (COMMON_TIME_ZONES.includes(zone) ? COMMON_TIME_ZONES : [zone, ...COMMON_TIME_ZONES]), [zone]);
  const days = diffDays(endDate, startDate) + 1;

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const nextErrors: Record<string, string> = {};
    if (!session && yourName.trim().length === 0) nextErrors.yourName = 'Tell your friends who you are';
    const input = { name, originLabel: origin, destinationLabel: destination, startDate, endDate, currency, timezone };
    const parsed = createTripSchema.safeParse(input);
    if (!parsed.success) Object.assign(nextErrors, issuesToFields(parsed.error.issues));
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0 || !parsed.success) return;
    setSaving(true);
    try {
      await ensureSession(yourName.trim());
      const snapshot = await api.createTrip(parsed.data);
      router.replace(`/t/${snapshot.trip.id}?invite=1`);
    } catch (error) {
      if (error instanceof ApiError) setErrors(error.fields);
      toast.error(errorMessage(error));
      setSaving(false);
    }
  };

  return (
    <FormPage
      title="New trip"
      headline={
        <>
          Start a trip.
          <br />
          <span className="text-saffron-bright">Bring the whole group.</span>
        </>
      }
      points={[
        'Add stops in any order and pick how you travel each leg',
        'Friends join with a code, even halfway through the trip',
        'Every cost is split only between the people who were there',
      ]}
    >
      <form onSubmit={submit} className="mt-2 grid gap-4" noValidate>
        {ready && !session ? (
          <Card className="grid gap-4">
            <TextField
              label="Your name"
              value={yourName}
              onChange={(e) => setYourName(e.target.value)}
              placeholder="Aman"
              autoComplete="given-name"
              maxLength={40}
              error={errors.yourName}
              hint="No sign up needed. This device remembers you."
            />
          </Card>
        ) : null}
        <Card className="grid gap-4">
          <TextField
            label="Trip name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Goa with the college gang"
            maxLength={80}
            error={errors.name}
          />
          <div className="grid grid-cols-2 gap-3">
            <TextField
              label="Starting from"
              value={origin}
              onChange={(e) => setOrigin(e.target.value)}
              placeholder="Mumbai"
              list="places"
              maxLength={80}
              error={errors.originLabel}
            />
            <TextField
              label="Ending at"
              value={destination}
              onChange={(e) => setDestination(e.target.value)}
              placeholder="Goa"
              list="places"
              maxLength={80}
              error={errors.destinationLabel}
            />
          </div>
          <datalist id="places">
            {PLACES.map((place) => (
              <option key={place.name} value={place.name} />
            ))}
          </datalist>
          <div className="grid grid-cols-2 gap-3">
            <TextField
              label="First day"
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              error={errors.startDate}
            />
            <TextField
              label="Last day"
              type="date"
              value={endDate}
              min={startDate}
              onChange={(e) => setEndDate(e.target.value)}
              error={errors.endDate}
              hint={days > 0 ? `${days} day${days === 1 ? '' : 's'}` : undefined}
            />
          </div>
          <button
            type="button"
            onClick={() => setShowMore((v) => !v)}
            className="flex items-center gap-1 self-start text-[13px] font-semibold text-brand"
            aria-expanded={showMore}
          >
            Currency and time zone
            <ChevronDown className={`size-4 transition ${showMore ? 'rotate-180' : ''}`} aria-hidden />
          </button>
          {showMore ? (
            <div className="grid grid-cols-2 gap-3">
              <SelectField label="Currency" value={currency} onChange={(e) => setCurrency(e.target.value)}>
                {CURRENCY_CODES.map((code) => (
                  <option key={code} value={code}>
                    {code} ({CURRENCIES[code].label})
                  </option>
                ))}
              </SelectField>
              <SelectField label="Time zone" value={timezone} onChange={(e) => setTimezone(e.target.value)} error={errors.timezone}>
                {zones.map((tz) => (
                  <option key={tz} value={tz}>
                    {tz.replace('_', ' ')}
                  </option>
                ))}
              </SelectField>
            </div>
          ) : null}
        </Card>
        <Button type="submit" size="lg" block loading={saving}>
          Create trip
        </Button>
        <p className="text-center text-[13px] text-muted">You can add stops, people and expenses next.</p>
      </form>
    </FormPage>
  );
}
