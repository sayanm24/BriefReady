// The two shared demo accounts judges sign in with. Only these may use "Reset demo".
export const DEMO_CLIENT_EMAIL = 'client.demo@example.com';
export const DEMO_FREELANCER_EMAIL = 'freelancer.demo@example.com';
export const DEMO_ACCOUNT_EMAILS: readonly string[] = [DEMO_CLIENT_EMAIL, DEMO_FREELANCER_EMAIL];

export function isDemoAccountEmail(email: string | null | undefined): boolean {
  return !!email && DEMO_ACCOUNT_EMAILS.includes(email.trim().toLowerCase());
}
