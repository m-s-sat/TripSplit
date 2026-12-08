'use client';

import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { Check, ChevronDown, Shield } from 'lucide-react';
import { Sheet } from '@/components/ui/Sheet';
import { Avatar, Pill } from '@/components/ui/bits';
import { useToast } from '@/components/ui/Toast';
import { sessionStore, type DemoState } from '@/lib/session';
import { useTripView } from './TripContext';

export function PersonaSwitcher({ demo }: { demo: DemoState }) {
  const [open, setOpen] = useState(false);
  const client = useQueryClient();
  const toast = useToast();
  const { snapshot, online } = useTripView();
  const active = demo.personas.find((p) => p.memberId === demo.activeMemberId) ?? demo.personas[0];

  const pick = (memberId: string, name: string) => {
    setOpen(false);
    if (memberId === demo.activeMemberId) return;
    sessionStore.switchPersona(memberId);
    void client.invalidateQueries();
    toast.info(`You are now viewing as ${name}`);
  };

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="inline-flex items-center gap-1.5 rounded-full bg-saffron-soft py-1 pl-1 pr-2.5 text-[13px] font-semibold text-saffron"
      >
        <Avatar name={active.name} color={active.color} size={24} />
        <span className="sr-only">Viewing as </span>
        {active.name}
        <span className="sr-only">. Switch person</span>
        <ChevronDown className="size-3.5" aria-hidden />
      </button>
      <Sheet
        open={open}
        onClose={() => setOpen(false)}
        title="View the trip as"
        description="Demo mode: switch people to see their balance, or open two tabs to see live updates."
      >
        <ul className="grid gap-2">
          {demo.personas.map((persona) => {
            const member = snapshot.members.find((m) => m.id === persona.memberId);
            const net = snapshot.ledger[persona.memberId]?.net ?? 0;
            return (
              <li key={persona.memberId}>
                <button
                  type="button"
                  onClick={() => pick(persona.memberId, persona.name)}
                  className="flex w-full items-center gap-3 rounded-2xl bg-white p-3 text-left shadow-sm transition hover:shadow-md"
                >
                  <Avatar name={persona.name} color={persona.color} online={online.has(persona.memberId)} />
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center gap-1.5 font-semibold">
                      {persona.name}
                      {member?.role === 'ADMIN' ? <Shield className="size-3.5 text-brand" role="img" aria-label="Admin" /> : null}
                    </span>
                    <span className="text-[13px] text-muted">{net === 0 ? 'Settled' : net > 0 ? 'Gets money back' : 'Owes the group'}</span>
                  </span>
                  {persona.memberId === demo.activeMemberId ? (
                    <Pill tone="brand">
                      <Check className="size-3.5" aria-hidden /> Viewing
                    </Pill>
                  ) : null}
                </button>
              </li>
            );
          })}
        </ul>
      </Sheet>
    </>
  );
}
