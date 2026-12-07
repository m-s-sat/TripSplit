'use client';

import Link from 'next/link';
import type { ReactNode } from 'react';
import { ChevronLeft } from 'lucide-react';

export function PageHeader({ title, back = '/', action }: { title: string; back?: string; action?: ReactNode }) {
  return (
    <header className="sticky top-0 z-30 -mx-4 flex items-center gap-2 bg-paper/90 px-4 pb-2 pt-[max(0.75rem,env(safe-area-inset-top))] backdrop-blur">
      <Link href={back} aria-label="Back" className="-ml-2 rounded-full p-2 text-ink hover:bg-ink/5">
        <ChevronLeft className="size-5" aria-hidden />
      </Link>
      <h1 className="flex-1 truncate text-[17px] font-bold">{title}</h1>
      {action}
    </header>
  );
}
