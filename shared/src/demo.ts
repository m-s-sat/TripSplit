import { addDays, dateOfDay, startOfLocalDay, zonedTimeToIso } from './time';
import type { Category, ParticipantKind, Scope, SplitType, TransferMethod, TravelMode } from './types';

export interface DemoMember {
  key: string;
  name: string;
  upiId: string;
  joinDay: number;
  leaveAfterDay: number | null;
  admin: boolean;
}

export interface DemoStop {
  key: string;
  name: string;
  lat: number;
  lng: number;
  pinned: 'ORIGIN' | 'DESTINATION' | null;
  arrive: [number, string] | null;
  depart: [number, string] | null;
  notes: string;
}

export interface DemoLeg {
  from: string;
  to: string;
  mode: TravelMode;
  notes: string;
}

export interface DemoExpense {
  key: string;
  title: string;
  category: Category;
  amountMinor: number;
  paidBy: string;
  day: number;
  time: string;
  stop: string | null;
  splitType: SplitType;
  scope: Scope;
  isFixed: boolean;
  participants: Array<{ member: string; kind: ParticipantKind }>;
  notes: string;
}

export interface DemoTransfer {
  from: string;
  to: string;
  amountMinor: number;
  method: TransferMethod;
  day: number;
  time: string;
}

export const DEMO_TRIP = {
  name: 'Rajasthan Road Trip',
  originLabel: 'Delhi',
  destinationLabel: 'Udaipur',
  dayCount: 6,
  currency: 'INR',
  timezone: 'Asia/Kolkata',
} as const;

export const DEMO_MEMBERS: DemoMember[] = [
  { key: 'aman', name: 'Aman', upiId: 'aman@demo', joinDay: 1, leaveAfterDay: null, admin: true },
  { key: 'riya', name: 'Riya', upiId: 'riya@demo', joinDay: 1, leaveAfterDay: null, admin: false },
  { key: 'karan', name: 'Karan', upiId: 'karan@demo', joinDay: 1, leaveAfterDay: 5, admin: false },
  { key: 'neha', name: 'Neha', upiId: 'neha@demo', joinDay: 4, leaveAfterDay: null, admin: false },
];

export const DEMO_STOPS: DemoStop[] = [
  {
    key: 'delhi',
    name: 'Delhi',
    lat: 28.6139,
    lng: 77.209,
    pinned: 'ORIGIN',
    arrive: null,
    depart: [1, '06:00'],
    notes: 'Shatabdi from New Delhi station',
  },
  {
    key: 'jaipur',
    name: 'Jaipur',
    lat: 26.9124,
    lng: 75.7873,
    pinned: null,
    arrive: [1, '10:45'],
    depart: [3, '08:30'],
    notes: 'Haveli near Hawa Mahal',
  },
  {
    key: 'ajmer',
    name: 'Ajmer',
    lat: 26.4499,
    lng: 74.6399,
    pinned: null,
    arrive: [3, '11:30'],
    depart: [3, '13:00'],
    notes: 'Quick stop at the dargah',
  },
  {
    key: 'pushkar',
    name: 'Pushkar',
    lat: 26.4898,
    lng: 74.5511,
    pinned: null,
    arrive: [3, '13:45'],
    depart: [5, '07:30'],
    notes: 'Lakeside guesthouse',
  },
  {
    key: 'udaipur',
    name: 'Udaipur',
    lat: 24.5854,
    lng: 73.7125,
    pinned: 'DESTINATION',
    arrive: [5, '15:30'],
    depart: null,
    notes: 'Old city, near Lake Pichola',
  },
];

export const DEMO_LEGS: DemoLeg[] = [
  { from: 'delhi', to: 'jaipur', mode: 'TRAIN', notes: 'Shatabdi Express' },
  { from: 'jaipur', to: 'ajmer', mode: 'CAR', notes: '' },
  { from: 'ajmer', to: 'pushkar', mode: 'CAR', notes: '' },
  { from: 'pushkar', to: 'udaipur', mode: 'BUS', notes: 'AC sleeper' },
];

const everyone = { splitType: 'EQUAL' as const, scope: 'ALL' as const, isFixed: false, participants: [], notes: '' };

export const DEMO_EXPENSES: DemoExpense[] = [
  {
    ...everyone,
    key: 'train',
    title: 'Train tickets to Jaipur',
    category: 'TRANSPORT',
    amountMinor: 225000,
    paidBy: 'karan',
    day: 1,
    time: '07:00',
    stop: 'delhi',
  },
  {
    ...everyone,
    key: 'hotel',
    title: 'Haveli stay, 2 nights',
    category: 'STAY',
    amountMinor: 900000,
    paidBy: 'aman',
    day: 1,
    time: '09:00',
    stop: 'jaipur',
    scope: 'CUSTOM',
    isFixed: true,
    participants: [
      { member: 'aman', kind: 'SELECTED' },
      { member: 'riya', kind: 'SELECTED' },
      { member: 'karan', kind: 'SELECTED' },
    ],
    notes: 'Booked for the three of us before Neha joined',
  },
  {
    ...everyone,
    key: 'fort',
    title: 'Amber Fort tickets and guide',
    category: 'ACTIVITIES',
    amountMinor: 150000,
    paidBy: 'aman',
    day: 2,
    time: '11:00',
    stop: 'jaipur',
  },
  {
    ...everyone,
    key: 'dinner',
    title: 'Dinner at Chokhi Dhani',
    category: 'FOOD',
    amountMinor: 240000,
    paidBy: 'riya',
    day: 2,
    time: '21:00',
    stop: 'jaipur',
  },
  {
    ...everyone,
    key: 'cab',
    title: 'Cab to Pushkar via Ajmer',
    category: 'TRANSPORT',
    amountMinor: 320000,
    paidBy: 'aman',
    day: 3,
    time: '09:00',
    stop: 'ajmer',
  },
  {
    ...everyone,
    key: 'scooter',
    title: 'Scooter rentals',
    category: 'TRANSPORT',
    amountMinor: 120000,
    paidBy: 'karan',
    day: 4,
    time: '10:00',
    stop: 'pushkar',
  },
  {
    ...everyone,
    key: 'lunch',
    title: 'Lunch at Sunset Cafe',
    category: 'FOOD',
    amountMinor: 164000,
    paidBy: 'neha',
    day: 4,
    time: '14:00',
    stop: 'pushkar',
  },
  {
    ...everyone,
    key: 'bus',
    title: 'Sleeper bus to Udaipur',
    category: 'TRANSPORT',
    amountMinor: 200000,
    paidBy: 'riya',
    day: 5,
    time: '08:00',
    stop: 'pushkar',
  },
  {
    ...everyone,
    key: 'boat',
    title: 'Lake Pichola boat ride',
    category: 'ACTIVITIES',
    amountMinor: 160000,
    paidBy: 'neha',
    day: 5,
    time: '17:00',
    stop: 'udaipur',
  },
  {
    ...everyone,
    key: 'scarves',
    title: 'Bandhani scarves',
    category: 'SHOPPING',
    amountMinor: 270000,
    paidBy: 'riya',
    day: 6,
    time: '12:00',
    stop: 'udaipur',
    scope: 'CUSTOM',
    participants: [
      { member: 'riya', kind: 'SELECTED' },
      { member: 'neha', kind: 'SELECTED' },
    ],
  },
  {
    ...everyone,
    key: 'farewell',
    title: 'Farewell thali',
    category: 'FOOD',
    amountMinor: 180000,
    paidBy: 'aman',
    day: 6,
    time: '20:00',
    stop: 'udaipur',
  },
];

export const DEMO_TRANSFERS: DemoTransfer[] = [{ from: 'karan', to: 'aman', amountMinor: 100000, method: 'UPI', day: 5, time: '21:00' }];

export function demoStartDate(todayLocal: string): string {
  return addDays(todayLocal, -DEMO_TRIP.dayCount);
}

export function demoInstant(startDate: string, day: number, time: string, timeZone: string = DEMO_TRIP.timezone): string {
  return zonedTimeToIso(dateOfDay(startDate, day), time, timeZone);
}

export function demoDayStart(startDate: string, day: number, timeZone: string = DEMO_TRIP.timezone): string {
  return startOfLocalDay(dateOfDay(startDate, day), timeZone);
}
