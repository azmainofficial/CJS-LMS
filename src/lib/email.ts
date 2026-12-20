/** Emails are stored trimmed + lowercase everywhere (allowlist and users). */
export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}
