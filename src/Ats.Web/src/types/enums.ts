/* Mirrors the backend enums, which are serialized as names. Each is a const array plus a derived
   union, so it works both as a runtime list and as a type. */

export const JOB_STATUSES = ['Draft', 'Published', 'Closed', 'Archived'] as const;
export type JobStatus = (typeof JOB_STATUSES)[number];

/* Expired is set by the system; a company closes a job with one of the others. */
export const JOB_CLOSE_REASONS = ['Filled', 'Cancelled', 'Expired'] as const;
export type JobCloseReason = (typeof JOB_CLOSE_REASONS)[number];
export const MANUAL_JOB_CLOSE_REASONS = ['Filled', 'Cancelled'] as const;
export type ManualJobCloseReason = (typeof MANUAL_JOB_CLOSE_REASONS)[number];

export const EMPLOYMENT_TYPES = ['FullTime', 'PartTime', 'Contract', 'Internship'] as const;
export type EmploymentType = (typeof EMPLOYMENT_TYPES)[number];

export const EXPERIENCE_LEVELS = ['Junior', 'Mid', 'Senior', 'Lead'] as const;
export type ExperienceLevel = (typeof EXPERIENCE_LEVELS)[number];

export const APPLICATION_STATUSES = ['Active', 'Withdrawn', 'Rejected', 'Hired', 'Expired'] as const;
export type ApplicationStatus = (typeof APPLICATION_STATUSES)[number];

/* Mirrors SupportedCurrencies (strings on the backend too). */
export const CURRENCIES = ['TRY', 'USD', 'EUR', 'GBP'] as const;
export type Currency = (typeof CURRENCIES)[number];

export const WORK_ARRANGEMENTS = ['Remote', 'Hybrid', 'OnSite'] as const;
export type WorkArrangement = (typeof WORK_ARRANGEMENTS)[number];

/* Same order as Benefit on the server. */
export const BENEFITS = [
  'PrivateHealthInsurance',
  'LifeInsurance',
  'PrivatePension',
  'MentalHealthSupport',
  'MealCard',
  'Cafeteria',
  'TransportationSupport',
  'BirthdayLeave',
  'ExtraParentalLeave',
  'ExtraAnnualLeave',
  'FlexibleHours',
  'HomeOfficeAllowance',
  'LearningBudget',
  'GymMembership',
  'ChildcareSupport',
  'Bonus',
  'StockOptions',
] as const;
export type Benefit = (typeof BENEFITS)[number];

/* Same order as CompanySector on the server, which is the dropdown's order. */
export const COMPANY_SECTORS = [
  'Technology',
  'FinanceAndBanking',
  'ECommerceAndRetail',
  'Healthcare',
  'Education',
  'Manufacturing',
  'Energy',
  'Telecommunications',
  'MediaAndAdvertising',
  'LogisticsAndTransportation',
  'TourismAndHospitality',
  'ConstructionAndRealEstate',
  'FoodAndBeverage',
  'Automotive',
  'Consulting',
  'Gaming',
  'PublicAndNonProfit',
  'Other',
] as const;
export type CompanySector = (typeof COMPANY_SECTORS)[number];

export const EMPLOYEE_COUNT_RANGES = ['From1To10', 'From11To50', 'From51To200', 'From201To500', 'Over500'] as const;
export type EmployeeCountRange = (typeof EMPLOYEE_COUNT_RANGES)[number];

export const MILITARY_STATUSES = ['Completed', 'Exempt', 'Postponed', 'NotCompleted'] as const;
export type MilitaryStatus = (typeof MILITARY_STATUSES)[number];

/* Official order, same as DrivingLicenseClass on the server. */
export const DRIVING_LICENSE_CLASSES = [
  'M', 'A1', 'A2', 'A', 'B1', 'B', 'BE', 'C1', 'C1E', 'C', 'CE', 'D1', 'D1E', 'D', 'DE', 'F', 'G',
] as const;
export type DrivingLicenseClass = (typeof DRIVING_LICENSE_CLASSES)[number];

/* Lowest first, as the dropdown lists them. */
export const EDUCATION_LEVELS = ['HighSchool', 'Associate', 'Bachelor', 'Master', 'Doctorate'] as const;
export type EducationLevel = (typeof EDUCATION_LEVELS)[number];

export const PIPELINE_STAGE_TYPES = ['Initial', 'Active', 'Interview', 'FinalHired', 'FinalRejected'] as const;
export type PipelineStageType = (typeof PIPELINE_STAGE_TYPES)[number];

export const APPLICATION_ACTIVITY_TYPES =
  ['Submitted', 'Viewed', 'StageChanged', 'StageCorrected', 'Rejected', 'Hired', 'Withdrawn', 'ProfileViewed'] as const;
export type ApplicationActivityType = (typeof APPLICATION_ACTIVITY_TYPES)[number];

export const INTERVIEW_TYPES = ['PhoneScreen', 'Technical', 'Cultural', 'Final'] as const;
export type InterviewType = (typeof INTERVIEW_TYPES)[number];

export const INTERVIEW_STATUSES = ['Scheduled', 'Completed', 'Cancelled', 'NoShow'] as const;
export type InterviewStatus = (typeof INTERVIEW_STATUSES)[number];

/* Mirrors Interview.AllowedDurationMinutes. */
export const INTERVIEW_DURATION_OPTIONS = [10, 15, 20, 30, 45, 60] as const;
export const DEFAULT_INTERVIEW_DURATION = 30;

export const FEEDBACK_RECOMMENDATIONS = ['StrongNoHire', 'NoHire', 'Hire', 'StrongHire'] as const;
export type FeedbackRecommendation = (typeof FEEDBACK_RECOMMENDATIONS)[number];

export const ROLES = ['Admin', 'Recruiter', 'HiringManager', 'ReadOnly'] as const;
export type Role = (typeof ROLES)[number];

/* Qualitative, never a numeric score. */
export const CV_JOB_FIT_RATINGS = ['Weak', 'Moderate', 'Strong'] as const;
export type CvJobFitRating = (typeof CV_JOB_FIT_RATINGS)[number];

export const RESPONSE_BADGE_STATES = ['NotEnoughApplications', 'BelowTarget', 'Earned'] as const;
export type ResponseBadgeState = (typeof RESPONSE_BADGE_STATES)[number];
