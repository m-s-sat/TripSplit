import type { Metadata } from 'next';
import { HomeView } from '@/components/home/HomeView';
import { pageMetadata } from '@/lib/site';

export const metadata: Metadata = pageMetadata({ path: '/' });

export default function HomePage() {
  return <HomeView />;
}
