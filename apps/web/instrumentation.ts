/** Runs once when the server starts. Refuses to go live with a missing or weak setting. */
export function register() {
  if (process.env.NODE_ENV !== 'production' || process.env.NEXT_RUNTIME === 'edge') return;
  const problems = [
    !process.env.DATABASE_URL && 'DATABASE_URL is missing.',
    (process.env.SESSION_SECRET ?? '').length < 32 && 'SESSION_SECRET must be at least 32 characters.',
  ].filter(Boolean);
  if (problems.length > 0) throw new Error(`The app can't start:\n- ${problems.join('\n- ')}`);
}
