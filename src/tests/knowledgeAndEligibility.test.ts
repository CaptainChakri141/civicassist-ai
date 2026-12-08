import { describe, it, expect, beforeEach } from 'vitest';
import { CENTRALIZED_KNOWLEDGE_BASE, SCHEME_SECTORS } from '../data/knowledgeBase';
import { evaluateEligibility } from '../services/eligibilityEngine';
import { getAllKnowledgeItems, searchKnowledgeItems } from '../services/knowledgeService';
import { adminSetVerificationStatus } from '../services/adminService';

describe('Centralized 8-Sector Knowledge Base, Eligibility Engine & Admin RBAC', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('has unique IDs/slugs, valid HTTPS URLs, no placeholder dates, and populates all 8 sectors', () => {
    const ids = new Set(CENTRALIZED_KNOWLEDGE_BASE.map((i) => i.id));
    const slugs = new Set(CENTRALIZED_KNOWLEDGE_BASE.map((i) => i.slug));
    expect(ids.size).toBe(CENTRALIZED_KNOWLEDGE_BASE.length);
    expect(slugs.size).toBe(CENTRALIZED_KNOWLEDGE_BASE.length);
    expect(CENTRALIZED_KNOWLEDGE_BASE.length).toBeGreaterThanOrEqual(30);

    for (const sec of SCHEME_SECTORS) {
      const sectorItems = CENTRALIZED_KNOWLEDGE_BASE.filter((i) => i.sectors.includes(sec.slug));
      expect(sectorItems.length).toBeGreaterThanOrEqual(3);
    }

    for (const item of CENTRALIZED_KNOWLEDGE_BASE) {
      expect(item.officialSourceUrl).toMatch(/^https:\/\//);
      expect(item.lastVerifiedAt).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(item.lastVerifiedAt).not.toBe('2026-04-01');
      if (item.applicationMode === 'online') {
        expect(item.officialApplicationUrl).toMatch(/^https:\/\//);
      } else if (item.officialApplicationUrl !== null) {
        expect(item.officialApplicationUrl).toMatch(/^https:\/\//);
      }
      expect(item.sourcesDetailed.length).toBeGreaterThanOrEqual(1);
    }
  });

  it('maps PMMVY to both healthcare_medical and women_child as a single non-duplicated record', async () => {
    const all = await getAllKnowledgeItems();
    const pmmvyMatches = all.filter((i) => i.slug === 'pmmvy');
    expect(pmmvyMatches).toHaveLength(1);

    const healthItems = searchKnowledgeItems(all, '', { sector: 'healthcare_medical' });
    const womenItems = searchKnowledgeItems(all, '', { sector: 'women_child' });
    expect(healthItems.some((i) => i.slug === 'pmmvy')).toBe(true);
    expect(womenItems.some((i) => i.slug === 'pmmvy')).toBe(true);
  });

  it('distinguishes loans/savings clearly from cash grants and preserves offline-only portals', () => {
    const mudra = CENTRALIZED_KNOWLEDGE_BASE.find((i) => i.slug === 'pmmy-mudra')!;
    const standup = CENTRALIZED_KNOWLEDGE_BASE.find((i) => i.slug === 'stand-up-india')!;
    const ssy = CENTRALIZED_KNOWLEDGE_BASE.find((i) => i.slug === 'sukanya-samriddhi-yojana')!;
    const poshan = CENTRALIZED_KNOWLEDGE_BASE.find((i) => i.slug === 'saksham-anganwadi-poshan-2')!;
    const mgnrega = CENTRALIZED_KNOWLEDGE_BASE.find((i) => i.slug === 'mgnregs')!;

    expect(mudra.benefitType).toBe('institutional_loan');
    expect(standup.benefitType).toBe('institutional_loan');
    expect(ssy.benefitType).toBe('savings_scheme');
    expect(poshan.officialApplicationUrl).toBeNull();
    expect(poshan.applicationMode).toBe('offline');
    expect(mgnrega.officialApplicationUrl).toBeNull();
  });

  it('searches and filters by sector, government level, and benefitType', async () => {
    const welfare = await getAllKnowledgeItems('welfare_scheme');
    const centralFarmer = searchKnowledgeItems(welfare, 'kisan', {
      sector: 'farmers_agriculture',
      governmentLevel: 'central',
    });
    expect(centralFarmer.length).toBeGreaterThanOrEqual(1);
    expect(centralFarmer.some((i) => i.slug === 'pm-kisan')).toBe(true);
    expect(centralFarmer.some((i) => i.slug === 'pm-kmy')).toBe(true);

    const loans = searchKnowledgeItems(welfare, '', {
      benefitType: 'institutional_loan',
    });
    expect(loans.some((i) => i.slug === 'pmmy-mudra')).toBe(true);
    expect(loans.some((i) => i.slug === 'stand-up-india')).toBe(true);
  });

  it('evaluates satisfied, unsatisfied, and missing eligibility rules transparently', () => {
    const pmKisan = CENTRALIZED_KNOWLEDGE_BASE.find((i) => i.slug === 'pm-kisan')!;

    const missing = evaluateEligibility(pmKisan, {}, 'en');
    expect(missing.outcome).toBe('more_info_required');
    expect(missing.missingInformation.length).toBeGreaterThan(0);

    const eligible = evaluateEligibility(
      pmKisan,
      { age: 40, occupation: 'farmer', hasLandholding: true },
      'en'
    );
    expect(eligible.outcome).toBe('potentially_eligible');
    expect(eligible.satisfiedConditions.length).toBeGreaterThan(0);

    const notEligible = evaluateEligibility(
      pmKisan,
      { age: 16, occupation: 'student', hasLandholding: false },
      'en'
    );
    expect(notEligible.outcome).toBe('potentially_not_eligible');
    expect(notEligible.unsatisfiedConditions.length).toBeGreaterThan(0);
  });

  it('evaluates AP Post-Matric RTF & MTF separate schemes accurately', () => {
    const apRtf = CENTRALIZED_KNOWLEDGE_BASE.find((i) => i.slug === 'ap-post-matric-rtf')!;
    const apMtf = CENTRALIZED_KNOWLEDGE_BASE.find((i) => i.slug === 'ap-post-matric-mtf')!;
    expect(apRtf).toBeDefined();
    expect(apMtf).toBeDefined();

    const match = evaluateEligibility(
      apRtf,
      {
        state: 'Andhra Pradesh',
        age: 19,
        occupation: 'student',
        educationLevel: 'ug',
        institutionType: 'government',
        annualIncome: 120000,
      },
      'en'
    );
    expect(match.outcome).toBe('potentially_eligible');

    const overIncome = evaluateEligibility(
      apRtf,
      {
        state: 'Andhra Pradesh',
        age: 19,
        occupation: 'student',
        educationLevel: 'ug',
        annualIncome: 600000,
      },
      'en'
    );
    expect(overIncome.outcome).toBe('potentially_not_eligible');
  });

  it('enforces admin RBAC, validation rules, and hides inactive schemes from active discovery', async () => {
    const item = CENTRALIZED_KNOWLEDGE_BASE[0];
    await expect(
      adminSetVerificationStatus(item, 'outdated', {
        id: 'cit-1',
        role: 'citizen',
        fullName: 'Citizen',
        preferredLanguage: 'te',
        isSuspended: false,
      })
    ).rejects.toThrow(/Unauthorized/i);

    const badOnlineItem = {
      ...item,
      applicationMode: 'online' as const,
      officialApplicationUrl: null,
    };
    await expect(
      adminSetVerificationStatus(badOnlineItem, 'verified', {
        id: 'adm-1',
        role: 'administrator',
        fullName: 'Admin',
        preferredLanguage: 'te',
        isSuspended: false,
      })
    ).rejects.toThrow(/official application URL/i);

    const updated = await adminSetVerificationStatus(item, 'inactive', {
      id: 'adm-1',
      role: 'administrator',
      fullName: 'Admin',
      preferredLanguage: 'te',
      isSuspended: false,
    });
    expect(updated.verificationStatus).toBe('inactive');

    const activeList = await getAllKnowledgeItems();
    expect(activeList.some((x) => x.id === item.id)).toBe(false);

    const adminList = await getAllKnowledgeItems(undefined, { includeInactive: true });
    expect(adminList.some((x) => x.id === item.id)).toBe(true);
  });
});
