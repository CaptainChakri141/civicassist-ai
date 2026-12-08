import { z } from 'zod';

/**
 * Escapes HTML special characters for plain-text safety in non-React contexts.
 */
export function sanitizeInput(str: string): string {
  if (typeof str !== 'string') return '';
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#x27;')
    .replace(/\//g, '&#x2F;');
}

export function isValidEmail(email: string): boolean {
  if (!email) return false;
  const emailRegex = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;
  return emailRegex.test(email.trim());
}

export function isValidHttpUrl(url: string): boolean {
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function isSafeText(
  text: string,
  maxLength: number = 2000
): { isValid: boolean; error?: string } {
  if (!text || text.trim() === '') {
    return { isValid: false, error: 'Input cannot be empty.' };
  }

  if (text.length > maxLength) {
    return { isValid: false, error: `Input exceeds maximum length of ${maxLength} characters.` };
  }

  const lowerText = text.toLowerCase();
  const injectionPatterns = [
    '<script',
    'javascript:',
    'onload=',
    'onerror=',
    'onclick=',
    'union select',
    'insert into',
    'drop table',
    'select * from',
  ];

  for (const pattern of injectionPatterns) {
    if (lowerText.includes(pattern)) {
      return { isValid: false, error: 'Potential malicious content detected.' };
    }
  }

  return { isValid: true };
}

export const ALLOWED_DOCUMENT_TYPES = ['application/pdf', 'image/jpeg', 'image/png'] as const;
export const MAX_DOCUMENT_SIZE_BYTES = 10 * 1024 * 1024;

export function validateUploadFile(
  file: File,
  allowedTypes: readonly string[] = ALLOWED_DOCUMENT_TYPES,
  maxBytes: number = MAX_DOCUMENT_SIZE_BYTES
): { valid: boolean; reason?: 'type' | 'size' } {
  if (!allowedTypes.includes(file.type)) {
    return { valid: false, reason: 'type' };
  }
  if (file.size <= 0 || file.size > maxBytes) {
    return { valid: false, reason: 'size' };
  }
  return { valid: true };
}

export const knowledgeItemInputSchema = z.object({
  officialSchemeName: z.string().trim().min(3).max(200),
  officialSchemeNameTe: z.string().trim().min(3).max(200),
  serviceType: z.enum(['welfare_scheme', 'educational_assistance']),
  category: z.string().trim().min(2),
  governmentLevel: z.enum(['central', 'state', 'joint']),
  state: z.string().trim().min(2).max(100),
  department: z.string().trim().min(2).max(200),
  description: z.string().trim().min(10).max(2000),
  benefits: z.string().trim().min(5).max(1500),
  officialApplicationUrl: z
    .string()
    .nullable()
    .refine((val) => val === null || val === '' || isValidHttpUrl(val), {
      message: 'Valid URL required',
    }),
  officialSourceUrl: z.string().refine(isValidHttpUrl, { message: 'Valid source URL required' }),
});

export function validateSchemeVerificationRules(item: {
  verificationStatus: string;
  applicationMode: string;
  officialApplicationUrl: string | null;
  officialSourceUrl: string;
  sourcesDetailed?: Array<{ officialSourceUrl: string }>;
  lastVerifiedAt: string;
}): { valid: boolean; errors: string[] } {
  const errors: string[] = [];

  if (!/^\d{4}-\d{2}-\d{2}$/.test(item.lastVerifiedAt) || item.lastVerifiedAt === '2026-04-01') {
    errors.push('Invalid or placeholder verification date.');
  }

  const hasValidSource =
    isValidHttpUrl(item.officialSourceUrl) ||
    Boolean(item.sourcesDetailed?.some((s) => isValidHttpUrl(s.officialSourceUrl)));

  if (item.verificationStatus === 'verified' && !hasValidSource) {
    errors.push('Verified schemes require at least one valid official source URL.');
  }

  if (
    item.verificationStatus === 'verified' &&
    item.applicationMode === 'online' &&
    (!item.officialApplicationUrl || !isValidHttpUrl(item.officialApplicationUrl))
  ) {
    errors.push('Online schemes cannot be marked verified without a valid official application URL.');
  }

  return { valid: errors.length === 0, errors };
}

export function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(typeof reader.result === 'string' ? reader.result : '');
    reader.onerror = () => reject(new Error('Failed to read file'));
    reader.readAsDataURL(file);
  });
}
