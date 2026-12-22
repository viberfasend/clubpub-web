// UI-level kill switch for the registration section. Spec: §3, §5.10

/** The `[web] verify_email` page; email changes need it too (§5.10). */
const VERIFY_EMAIL_PATH = '/registrieren/bestaetigen';

/** Whether `pathname` is hidden because registration is disabled. */
export function registrationBlocked(pathname: string, enabled: boolean): boolean {
  if (enabled || !pathname.startsWith('/registrieren')) return false;
  return pathname.replace(/\/$/, '') !== VERIFY_EMAIL_PATH;
}
