import {
  BedDouble, CalendarDays, ChartColumn, ChefHat, ClipboardList, FileText, Leaf, LayoutDashboard, LockKeyhole, ScrollText,
  Pill, ReceiptIndianRupee, Settings, ShieldCheck, Soup, Tags, UserRoundCog, UsersRound, type LucideIcon,
} from 'lucide-react';
import type { Area } from '@/features/session/types';

export interface NavItem {
  label: string;
  href: string;
  icon: LucideIcon;
  area?: Area;
  /** Doctors and administrators only. */
  adminOnly?: boolean;
}

export const NAVIGATION: { heading: string; items: NavItem[] }[] = [
  {
    heading: 'Patients',
    items: [
      { label: 'Dashboard', href: '/', icon: LayoutDashboard },
      { label: 'Patients', href: '/patients', icon: UsersRound, area: 'opd' },
      { label: 'Appointments', href: '/appointments', icon: CalendarDays },
      { label: 'Prescriptions', href: '/prescriptions', icon: FileText },
    ],
  },
  {
    heading: 'Care',
    items: [
      { label: 'Panchakarma', href: '/panchakarma', icon: Leaf },
      { label: 'Therapy schedule', href: '/therapist', icon: ClipboardList },
      { label: 'Kitchen', href: '/kitchen', icon: ChefHat, area: 'kitchen' },
      { label: 'Menus', href: '/menus', icon: Soup, area: 'kitchen' },
      { label: 'Rooms', href: '/rooms', icon: BedDouble, area: 'rooms' },
    ],
  },
  {
    heading: 'Business',
    items: [
      { label: 'Billing', href: '/billing', icon: ReceiptIndianRupee, area: 'billing' },
      { label: 'Insurance claims', href: '/claims', icon: ShieldCheck, area: 'billing' },
      { label: 'Reports', href: '/reports', icon: ChartColumn, area: 'reports' },
      { label: 'Inventory', href: '/inventory', icon: Pill, area: 'inventory' },
      { label: 'Treatments', href: '/treatments', icon: Tags, area: 'treatments' },
    ],
  },
  {
    heading: 'Administration',
    items: [
      { label: 'Staff', href: '/staff', icon: UserRoundCog, area: 'staff' },
      { label: 'Staff access', href: '/staff-access', icon: LockKeyhole, area: 'staff' },
      { label: 'Activity log', href: '/audit', icon: ScrollText, adminOnly: true },
      { label: 'Settings', href: '/settings', icon: Settings },
    ],
  },
];
