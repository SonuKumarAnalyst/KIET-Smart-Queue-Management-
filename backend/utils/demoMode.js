/**
 * Centralized Demo Mode & Data Isolation Helpers.
 * Demo Mode is disabled by default unless DEMO_MODE=true is explicitly configured.
 */

export const isDemoModeEnabled = () =>
  String(process.env.DEMO_MODE || "").toLowerCase() === "true";

/**
 * Returns a strict MongoDB filter isolating demo records from production records.
 * - Demo users ONLY see records with { isDemo: true }.
 * - Non-demo (production) users ONLY see records with { isDemo: { $ne: true } }.
 */
export const getDemoScopeFilter = (isDemoUser = false) =>
  isDemoUser ? { isDemo: true } : { isDemo: { $ne: true } };

/**
 * Safely determines whether an incoming authenticated request belongs to a demo user.
 */
export const isDemoRequest = (req) => Boolean(req?.user?.isDemo);
