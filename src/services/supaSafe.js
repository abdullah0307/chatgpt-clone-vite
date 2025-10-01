// NEW FILE: src/services/supaSafe.js
import { supabase } from '../supabase';
import { useAuth } from '../hooks/useAuth';

/**
 * Hook that returns safe query helpers which:
 *  - wait for authReady & user
 *  - perform the query
 *  - if 401/403, refresh session & retry once
 */
export function useSupaSafe() {
  const { authReady, user, waitForAuthReady } = useAuth();

  async function ensureReady() {
    if (!authReady) await waitForAuthReady?.();
    if (!user) throw new Error('Not authenticated');
  }

  async function withRetry(fn) {
    let { data, error, status } = await fn();
    if ((status === 401 || status === 403) || (error && /permission|auth/i.test(error.message))) {
      // session might not be fully restored yet — force a refresh once
      await supabase.auth.getSession();
      ({ data, error, status } = await fn());
    }
    return { data, error, status };
  }

  /** Example: safeSelect('conversations', q => q.select('*').order(...)) */
  async function safeSelect(table, build) {
    await ensureReady();
    return withRetry(() => {
      let q = supabase.from(table);
      q = build(q);
      return q;
    });
  }

  async function safeInsert(table, build) {
    await ensureReady();
    return withRetry(() => {
      let q = supabase.from(table);
      q = build(q);
      return q;
    });
  }

  async function safeUpdate(table, build) {
    await ensureReady();
    return withRetry(() => {
      let q = supabase.from(table);
      q = build(q);
      return q;
    });
  }

  async function safeDelete(table, build) {
    await ensureReady();
    return withRetry(() => {
      let q = supabase.from(table);
      q = build(q);
      return q;
    });
  }

  return { safeSelect, safeInsert, safeUpdate, safeDelete };
}
