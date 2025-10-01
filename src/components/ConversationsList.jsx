// CHANGED: src/components/ConversationsList.jsx
import { useEffect, useState } from 'react';
import { useSupaSafe } from '../services/supaSafe';
import { useAuth } from '../hooks/useAuth';

export default function ConversationsList() {
  const { authReady, user } = useAuth();
  const { safeSelect } = useSupaSafe();
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let ignore = false;

    async function load() {
      if (!authReady || !user) return;             // NEW: hard gate
      setLoading(true);

      const { data, error } = await safeSelect('conversations', q =>
        q.select('*').order('updated_at', { ascending: false })
      );

      if (!ignore) {
        if (error) {
          // IMPORTANT: don't render the scary auth card here—log and show empty state
          console.error('load conversations error', error);
          setRows([]);
        } else {
          setRows(data || []);
        }
        setLoading(false);
      }
    }

    load();
    return () => { ignore = true; };
  }, [authReady, user]); // CHANGED

  if (!authReady) return null;  // prevents flicker
  if (loading) return <div>Loading…</div>;
  if (!rows.length) return <div className="text-sm text-gray-500">No conversations yet.</div>;

  return <ul>{rows.map(r => <li key={r.id}>{r.title || 'Untitled'}</li>)}</ul>;
}
