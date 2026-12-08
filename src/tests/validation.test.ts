import { describe, it, expect } from 'vitest';
import {
  sanitizeInput,
  isValidEmail,
  isValidHttpUrl,
  isSafeText,
  validateUploadFile,
  ALLOWED_DOCUMENT_TYPES,
  MAX_DOCUMENT_SIZE_BYTES,
  knowledgeItemInputSchema,
  validateSchemeVerificationRules,
} from '../lib/validation';

describe('Security, Input & File Upload Validation', () => {
  it('escapes HTML characters via sanitizeInput', () => {
    expect(sanitizeInput('<script>alert("xss")</script>')).toBe(
      '&lt;script&gt;alert(&quot;xss&quot;)&lt;&#x2F;script&gt;'
    );
  });

  it('validates HTTP/HTTPS URLs and emails', () => {
    expect(isValidHttpUrl('https://pmkisan.gov.in/')).toBe(true);
    expect(isValidHttpUrl('javascript:alert(1)')).toBe(false);
    expect(isValidEmail('admin@civicassist.org')).toBe(true);
    expect(isValidEmail('bad-email')).toBe(false);
  });

  it('blocks SQL injection and script tags in text', () => {
    expect(isSafeText('రైతులకు ప్రభుత్వ పథకాలు').isValid).toBe(true);
    expect(isSafeText('<script>bad()</script>').isValid).toBe(false);
    expect(isSafeText('SELECT * FROM users').isValid).toBe(false);
  });

  it('enforces PDF/JPG/PNG file type and 10MB limit', () => {
    const validPdf = new File(['%PDF'], 'notice.pdf', { type: 'application/pdf' });
    const badExe = new File(['bin'], 'virus.exe', { type: 'application/x-msdownload' });
    expect(validateUploadFile(validPdf, ALLOWED_DOCUMENT_TYPES, MAX_DOCUMENT_SIZE_BYTES).valid).toBe(
      true
    );
    expect(validateUploadFile(badExe, ALLOWED_DOCUMENT_TYPES, MAX_DOCUMENT_SIZE_BYTES)).toEqual({
      valid: false,
      reason: 'type',
    });
  });

  it('validates centralized Knowledge Item input schema', () => {
    const valid = knowledgeItemInputSchema.safeParse({
      officialSchemeName: 'PM-KISAN',
      officialSchemeNameTe: 'పి.ఎం. కిసాన్',
      serviceType: 'welfare_scheme',
      category: 'farmers_agriculture',
      governmentLevel: 'central',
      state: 'All India',
      department: 'Ministry of Agriculture',
      description: 'Income support for eligible farmers.',
      benefits: '₹6,000 per year',
      officialApplicationUrl: 'https://pmkisan.gov.in/',
      officialSourceUrl: 'https://pmkisan.gov.in/',
    });
    expect(valid.success).toBe(true);

    const checkPlaceholderDate = validateSchemeVerificationRules({
      verificationStatus: 'verified',
      applicationMode: 'online',
      officialApplicationUrl: 'https://pmkisan.gov.in/',
      officialSourceUrl: 'https://pmkisan.gov.in/',
      lastVerifiedAt: '2026-04-01',
    });
    expect(checkPlaceholderDate.valid).toBe(false);
  });
});
