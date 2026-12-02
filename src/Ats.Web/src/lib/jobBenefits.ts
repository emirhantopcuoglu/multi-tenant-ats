import {
  Baby,
  Bus,
  Cake,
  Clock,
  Coins,
  CreditCard,
  Dumbbell,
  GraduationCap,
  HeartHandshake,
  HeartPulse,
  Laptop,
  PiggyBank,
  ShieldCheck,
  ToyBrick,
  TreePalm,
  TrendingUp,
  UtensilsCrossed,
  type LucideIcon,
} from 'lucide-react';
import type { JobBenefit } from '@/types/enums';

export const BENEFIT_ICONS: Record<JobBenefit, LucideIcon> = {
  PrivateHealthInsurance: HeartPulse,
  LifeInsurance: ShieldCheck,
  PrivatePension: PiggyBank,
  MentalHealthSupport: HeartHandshake,
  MealCard: CreditCard,
  Cafeteria: UtensilsCrossed,
  TransportationSupport: Bus,
  BirthdayLeave: Cake,
  ExtraParentalLeave: Baby,
  ExtraAnnualLeave: TreePalm,
  FlexibleHours: Clock,
  HomeOfficeAllowance: Laptop,
  LearningBudget: GraduationCap,
  GymMembership: Dumbbell,
  ChildcareSupport: ToyBrick,
  Bonus: Coins,
  StockOptions: TrendingUp,
};

/* The form groups them so a long list stays easy to scan. Together they cover every benefit once. */
export const BENEFIT_GROUPS = [
  { key: 'health', benefits: ['PrivateHealthInsurance', 'LifeInsurance', 'PrivatePension', 'MentalHealthSupport'] },
  { key: 'mealsAndTransport', benefits: ['MealCard', 'Cafeteria', 'TransportationSupport'] },
  { key: 'leave', benefits: ['BirthdayLeave', 'ExtraParentalLeave', 'ExtraAnnualLeave'] },
  {
    key: 'flexibilityAndGrowth',
    benefits: ['FlexibleHours', 'HomeOfficeAllowance', 'LearningBudget', 'GymMembership', 'ChildcareSupport'],
  },
  { key: 'financial', benefits: ['Bonus', 'StockOptions'] },
] as const satisfies readonly { key: string; benefits: readonly JobBenefit[] }[];
