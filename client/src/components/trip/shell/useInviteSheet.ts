'use client';

import { useSearchParams } from 'next/navigation';
import { useCallback, useEffect, useState } from 'react';

const INVITE_PARAM = 'invite';
const INVITE_REQUESTED = '1';

export interface InviteSheetState {
  open: boolean;
  show: () => void;
  hide: () => void;
}

export function useInviteSheet(pathname: string): InviteSheetState {
  const [open, setOpen] = useState(false);
  const requested = useSearchParams().get(INVITE_PARAM) === INVITE_REQUESTED;
  const [paramSeen, setParamSeen] = useState(false);
  if (requested && !paramSeen) {
    setParamSeen(true);
    setOpen(true);
  }

  useEffect(() => {
    if (requested) window.history.replaceState(null, '', pathname);
  }, [requested, pathname]);

  const show = useCallback(() => setOpen(true), []);
  const hide = useCallback(() => setOpen(false), []);
  return { open, show, hide };
}
