import type { KnowledgeItem, SectorSlug } from '../types/domain';
import { SECTOR_EDUCATION_SCHEMES } from './schemes/sectorEducation';
import { SECTOR_FARMERS_SCHEMES } from './schemes/sectorFarmers';
import { SECTOR_HOUSING_HEALTH_WOMEN_SCHEMES } from './schemes/sectorHousingHealthWomen';
import { SECTOR_PENSIONS_JOBS_FINANCE_SCHEMES } from './schemes/sectorPensionsJobsFinance';

export interface SchemeSectorMeta {
  slug: SectorSlug;
  labelKey: string;
  defaultLabel: string;
  description: string;
  displayOrder: number;
}

export const SCHEME_SECTORS: SchemeSectorMeta[] = [
  {
    slug: 'farmers_agriculture',
    labelKey: 'categories.farmers_agriculture',
    defaultLabel: 'Farmers & Agriculture',
    description: 'Income support, crop insurance, and farmer pension schemes',
    displayOrder: 1,
  },
  {
    slug: 'education_students',
    labelKey: 'categories.education_students',
    defaultLabel: 'Education & Students',
    description: 'Scholarships, fee reimbursement, and student maintenance allowances',
    displayOrder: 2,
  },
  {
    slug: 'housing_household',
    labelKey: 'categories.housing_household',
    defaultLabel: 'Housing & Household',
    description: 'Rural/urban housing, LPG connections, and food security cards',
    displayOrder: 3,
  },
  {
    slug: 'healthcare_medical',
    labelKey: 'categories.healthcare_medical',
    defaultLabel: 'Healthcare & Medical',
    description: 'Cashless hospitalization cover, maternal health, and medical aid',
    displayOrder: 4,
  },
  {
    slug: 'senior_social_security',
    labelKey: 'categories.senior_social_security',
    defaultLabel: 'Senior Citizens & Pensions',
    description: 'Old age, widow, and disability social security pensions and UDID',
    displayOrder: 5,
  },
  {
    slug: 'women_child',
    labelKey: 'categories.women_child',
    defaultLabel: 'Women & Child Welfare',
    description: 'Maternity support, girl child savings, nutrition, and LPG subsidies',
    displayOrder: 6,
  },
  {
    slug: 'employment_skills',
    labelKey: 'categories.employment_skills',
    defaultLabel: 'Employment & Skills',
    description: 'Worker registration, artisan training, MGNREGA, and vendor credit',
    displayOrder: 7,
  },
  {
    slug: 'financial_inclusion',
    labelKey: 'categories.financial_inclusion',
    defaultLabel: 'Financial Inclusion',
    description: 'Zero-balance accounts, micro-enterprise credit, and contributory pensions',
    displayOrder: 8,
  },
];

export const CENTRALIZED_KNOWLEDGE_BASE: KnowledgeItem[] = [
  ...SECTOR_FARMERS_SCHEMES,
  ...SECTOR_EDUCATION_SCHEMES,
  ...SECTOR_HOUSING_HEALTH_WOMEN_SCHEMES,
  ...SECTOR_PENSIONS_JOBS_FINANCE_SCHEMES,
];
