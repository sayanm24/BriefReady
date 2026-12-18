import { describe, expect, it } from 'vitest';
import { ProfileSchema, RoleInputSchema } from '../server/api/users';
import { isValidPhone, isValidUrl, parseSkills } from '../shared/flow/profile';

describe('isValidPhone', () => {
  it.each(['9876543210', '+91 98765 43210', '098765-43210', '+1 415 555 0123', '+44 20 7946 0958'])(
    'accepts %s',
    (phone) => expect(isValidPhone(phone)).toBe(true),
  );
  it.each(['12345', '5876543210', 'call me', '+91 9876', '98765432101234567'])(
    'rejects %s',
    (phone) => expect(isValidPhone(phone)).toBe(false),
  );
});

describe('users/profile schema', () => {
  it('trims fields and allows empty optional ones', () => {
    const out = ProfileSchema.parse({ name: '  Asha  ', phone: '', city: ' Pune ', bio: '' });
    expect(out).toMatchObject({ name: 'Asha', phone: '', city: 'Pune', bio: '' });
  });
  it('rejects a blank name, a bad phone, a long bio and a bad link', () => {
    expect(ProfileSchema.safeParse({ name: '   ' }).success).toBe(false);
    expect(ProfileSchema.safeParse({ name: 'A', phone: '12345' }).success).toBe(false);
    expect(ProfileSchema.safeParse({ name: 'A', bio: 'x'.repeat(301) }).success).toBe(false);
    expect(
      ProfileSchema.safeParse({ name: 'A', portfolioUrl: 'javascript:alert(1)' }).success,
    ).toBe(false);
    expect(ProfileSchema.safeParse({ name: 'A', skills: Array(21).fill('x') }).success).toBe(false);
  });
  it('accepts a full freelancer profile', () => {
    const ok = ProfileSchema.safeParse({
      name: 'Arjun',
      phone: '+91 98765 43210',
      skills: ['React', 'SEO'],
      portfolioUrl: 'https://arjun.dev',
    });
    expect(ok.success).toBe(true);
  });
});

describe('users/role schema', () => {
  it('requires both the terms and the 18+ check', () => {
    expect(RoleInputSchema.safeParse({ role: 'client' }).success).toBe(false);
    expect(RoleInputSchema.safeParse({ role: 'client', acceptedTerms: true }).success).toBe(false);
    expect(
      RoleInputSchema.safeParse({ role: 'client', acceptedTerms: true, adult: false }).success,
    ).toBe(false);
    expect(
      RoleInputSchema.safeParse({ role: 'client', acceptedTerms: true, adult: true }).success,
    ).toBe(true);
  });
});

describe('helpers', () => {
  it('parses skills and checks links', () => {
    expect(parseSkills('React, Figma , ,SEO, React')).toEqual(['React', 'Figma', 'SEO']);
    expect(isValidUrl('https://example.com/work')).toBe(true);
    expect(isValidUrl('example.com')).toBe(false);
  });
});
