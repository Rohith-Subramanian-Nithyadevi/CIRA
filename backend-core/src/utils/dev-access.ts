// Temporary dev/testing allowlist for profile editing access.
// Remove once development is complete.
export const DEV_FEATURE_ALLOWED_EMAILS = new Set([
  'ch.sc.u4cse24118@ch.students.amrita.edu',
  'ch.sc.u4cse24142@ch.students.amrita.edu',
  'ch.sc.u4cse24142@ch.amrita.edu',
  'faculty@amrita.edu',
]);

export const hasDevFeatureAccess = (email?: string | null): boolean => {
  if (!email || typeof email !== 'string') return false;
  return DEV_FEATURE_ALLOWED_EMAILS.has(email.trim().toLowerCase());
};
