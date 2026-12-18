// Profile field rules shared by the Profile screen and the users/profile API.

export const PROFILE_LIMITS = {
  name: 80,
  phone: 24,
  city: 80,
  company: 120,
  bio: 300,
  skill: 40,
  skills: 20,
  portfolioUrl: 300,
} as const;

const PHONE_PATTERNS = [/^(\+91|0)?[6-9]\d{9}$/, /^\+[1-9]\d{7,14}$/];

/** Indian mobile (10 digits, optional +91 or 0) or an international +country number. */
export function isValidPhone(raw: string): boolean {
  const compact = raw.replace(/[\s().-]/g, '');
  return PHONE_PATTERNS.some((p) => p.test(compact));
}

export function isValidUrl(raw: string): boolean {
  return /^https?:\/\/[^\s/]+\.[^\s]+$/i.test(raw);
}

/** "React, Figma , ,SEO" -> ["React", "Figma", "SEO"] */
export function parseSkills(raw: string): string[] {
  return [
    ...new Set(
      raw
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean),
    ),
  ];
}
