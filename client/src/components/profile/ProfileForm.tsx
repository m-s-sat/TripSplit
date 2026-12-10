'use client';

import { useId, useState, type FormEvent } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { updateMeSchema, type AccountDto } from '@tripsplit/shared';
import { Button } from '@/components/ui/Button';
import { TextField } from '@/components/ui/Field';
import { useToast } from '@/components/ui/Toast';
import { Card } from '@/components/ui/bits';
import { errorMessage } from '@/lib/api';
import { authStore } from '@/lib/auth';
import { issuesToFields } from '@/lib/forms';
import { queryKeys } from '@/lib/queries';
import { api } from '@/lib/session';

const NAME_MAX_LENGTH = 40;
const UPI_MAX_LENGTH = 80;

interface ProfileFormProps {
  account: AccountDto;
}

export function ProfileForm({ account }: ProfileFormProps) {
  const client = useQueryClient();
  const toast = useToast();
  const [name, setName] = useState(account.name);
  const [upiId, setUpiId] = useState(account.upiId ?? '');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const headingId = useId();
  const dirty = name.trim() !== account.name || upiId.trim() !== (account.upiId ?? '');

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const parsed = updateMeSchema.safeParse({ name, upiId });
    if (!parsed.success) {
      setErrors(issuesToFields(parsed.error.issues));
      return;
    }
    setErrors({});
    setSaving(true);
    try {
      const user = await api.updateMe({ name: parsed.data.name, upiId: parsed.data.upiId ?? '' });
      authStore.updateUser(user);
      setName(user.name);
      setUpiId(user.upiId ?? '');
      void client.invalidateQueries({ queryKey: queryKeys.allTrips });
      void client.invalidateQueries({ queryKey: queryKeys.trips });
      toast.show('Profile saved');
    } catch (error) {
      toast.error(errorMessage(error));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Card>
      <form onSubmit={submit} className="grid gap-4" noValidate aria-labelledby={headingId}>
        <h2 id={headingId} className="text-[15px] font-bold">
          Your details
        </h2>
        <TextField
          label="Name"
          value={name}
          onChange={(event) => setName(event.target.value)}
          maxLength={NAME_MAX_LENGTH}
          autoComplete="name"
          hint="Shown to the people you travel with."
          error={errors.name}
        />
        <TextField
          label="UPI ID"
          value={upiId}
          onChange={(event) => setUpiId(event.target.value)}
          maxLength={UPI_MAX_LENGTH}
          placeholder="name@okbank"
          autoComplete="off"
          autoCapitalize="none"
          spellCheck={false}
          hint="Anyone who owes you gets a Pay with UPI button with the amount filled in. Leave it empty to remove it."
          error={errors.upiId}
        />
        <Button type="submit" loading={saving} disabled={!dirty}>
          Save changes
        </Button>
      </form>
    </Card>
  );
}
