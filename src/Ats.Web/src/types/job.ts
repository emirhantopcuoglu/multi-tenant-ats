import type {
  EmploymentType,
  ExperienceLevel,
  Benefit,
  JobCloseReason,
  JobStatus,
  WorkArrangement,
} from './enums';

/* The list DTO has no description or salary; those come with the detail. */
export interface Job {
  id: string;
  title: string;
  department: string;
  city: string;
  country: string | null;
  employmentType: EmploymentType;
  experienceLevel: ExperienceLevel;
  workArrangement: WorkArrangement;
  status: JobStatus;
  slug: string;
  createdAtUtc: string;
  /* Set while published. An expired job can be published once more. */
  expiresAtUtc: string | null;
  closeReason: JobCloseReason | null;
  canBeRepublished: boolean;
}

/* The public list shows when a job was published. */
export interface PublicJob extends Job {
  publishedAtUtc: string | null;
}

/* The company's own list; the public list has no count. */
export interface JobListItem extends Job {
  applicationCount: number;
}

/* PublishedAtUtc is null for drafts. */
export interface JobDetail extends Job {
  description: string;
  salaryMin: number | null;
  salaryMax: number | null;
  salaryCurrency: string | null;
  publishedAtUtc: string | null;
  version: number;
  benefits: Benefit[];
}

/* The public page adds how many applications the job received. */
export interface PublicJobDetail extends JobDetail {
  applicationCount: number;
}

/* Used for both create and update. CreatedBy comes from the token. */
export interface JobWriteRequest {
  title: string;
  description: string;
  department: string;
  city: string;
  country: string | null;
  employmentType: EmploymentType;
  experienceLevel: ExperienceLevel;
  workArrangement: WorkArrangement;
  salaryMin: number | null;
  salaryMax: number | null;
  salaryCurrency: string | null;
  benefits: Benefit[];
}
