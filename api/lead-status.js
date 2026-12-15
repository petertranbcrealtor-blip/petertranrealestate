// PATCH /api/lead-status
// Body: { id: 123, status: "contacted" } and/or { id: 123, notes: "..." }
//       and/or { id: 123, priority: "hot" } and/or { id: 123, follow_up_at: "2026-12-20" }
// Updates a lead's status, notes, priority (Bundle 2), and/or follow-up date (Bundle 2).
// Protected by the same ADMIN_TOKEN as /api/leads.
// priority must be "hot" | "warm" | "cold" | null (null clears it).
// follow_up_at must be a "YYYY-MM-DD" date string or null (null clears it).

const PRIORITIES = ['hot', 'warm', 'cold'];

export default async function handler(req, res) {
  if (req.method !== 'PATCH') {
    res.setHeader('Allow', 'PATCH');
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const auth = req.headers.authorization || '';
  const token = auth.startsWith('Bearer ') ? auth.slice(7) : null;
  if (!process.env.ADMIN_TOKEN || token !== process.env.ADMIN_TOKEN) {
    return res.status(401).json({ error: 'Unauthorized' });
  }

  const { id, status, notes, priority, follow_up_at } = req.body || {};
  if (!id || (status === undefined && notes === undefined && priority === undefined && follow_up_at === undefined)) {
    return res.status(400).json({ error: 'id and at least one of status/notes/priority/follow_up_at are required.' });
  }

  const update = {};
  if (status !== undefined) update.status = status;
  if (notes !== undefined) update.notes = notes;
  if (priority !== undefined) {
    if (priority === null || priority === '') {
      update.priority = null;
    } else if (PRIORITIES.includes(String(priority).toLowerCase())) {
      update.priority = String(priority).toLowerCase();
    } else {
      return res.status(400).json({ error: 'priority must be hot, warm, cold, or null.' });
    }
  }
  if (follow_up_at !== undefined) {
    if (follow_up_at === null || follow_up_at === '') {
      update.follow_up_at = null;
    } else if (/^\d{4}-\d{2}-\d{2}$/.test(String(follow_up_at))) {
      update.follow_up_at = String(follow_up_at);
    } else {
      return res.status(400).json({ error: 'follow_up_at must be a YYYY-MM-DD date or null.' });
    }
  }

  const supabaseUrl = process.env.SUPABASE_URL;
  const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!supabaseUrl || !supabaseKey) {
    return res.status(500).json({ error: 'Server not configured.' });
  }

  try {
    const resp = await fetch(`${supabaseUrl}/rest/v1/leads?id=eq.${encodeURIComponent(id)}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        apikey: supabaseKey,
        Authorization: `Bearer ${supabaseKey}`,
        Prefer: 'return=minimal',
      },
      body: JSON.stringify(update),
    });
    if (!resp.ok) {
      const errText = await resp.text();
      console.error('Supabase update failed:', errText);
      return res.status(502).json({ error: 'Could not update lead. If this mentions priority or follow_up_at, run supabase-migration-bundle2.sql in Supabase first.' });
    }
    return res.status(200).json({ ok: true });
  } catch (err) {
    console.error('lead-status.js error:', err);
    return res.status(500).json({ error: 'Unexpected server error.' });
  }
}
