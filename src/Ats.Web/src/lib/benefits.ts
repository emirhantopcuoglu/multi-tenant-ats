import type { Benefit } from '@/types/enums';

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
] as const satisfies readonly { key: string; benefits: readonly Benefit[] }[];
