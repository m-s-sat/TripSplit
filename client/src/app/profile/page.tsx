import type { Metadata } from 'next';
import { ProfileView } from '@/components/profile/ProfileView';

export const metadata: Metadata = {
  title: 'Profile',
  description: 'Your TripSplit account, payment details and trip history.',
};

export default function ProfilePage() {
  return <ProfileView />;
}
