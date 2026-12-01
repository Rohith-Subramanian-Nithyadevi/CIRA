// Temporary dev/testing allowlist for Demo Data toggle and Edit Profile access.
// Remove once development is complete.
const DEV_FEATURE_ALLOWED_EMAILS = new Set([
  'ch.sc.u4cse24118@ch.students.amrita.edu',
  'ch.sc.u4cse24142@ch.students.amrita.edu',
  'ch.sc.u4cse24142@ch.amrita.edu',
  'faculty@amrita.edu',
]);

export const hasDevFeatureAccess = (email?: string | null): boolean => {
  if (!email || typeof email !== 'string') return false;
  return DEV_FEATURE_ALLOWED_EMAILS.has(email.trim().toLowerCase());
};
