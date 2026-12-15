// GET /api/keep-alive?key=YOUR_SECRET
// Pinged by a free external scheduler (e.g. cron-job.org) every few days so Supabase
// sees real database activity and never hits its 7-day free-tier inactivity pause.
// This does a trivial, harmless read — it doesn't touch or modify any lead data.
//
// Required environment variables:
//   SUPABASE_URL
//   SUPABASE_SERVICE_ROLE_KEY
//   KEEPALIVE_SECRET   — any password you make up, so random visitors can't spam this endpoint.
//                        Put the same value in the scheduler's URL as ?key=...

export default async function handler(req, res) {
  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET');
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const key = req.query.key;
  if (!process.env.KEEPALIVE_SECRET || key !== process.env.KEEPALIVE_SECRET) {
    return res.status(401).json({
      error: 'Unauthorized',
      debug: {
        secretConfiguredOnServer: !!process.env.KEEPALIVE_SECRET,
        keyReceivedInUrl: !!key,
      },
    });
  }

  const supabaseUrl = process.env.SUPABASE_URL;
  const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!supabaseUrl || !supabaseKey) {
    return res.status(500).json({ error: 'Server not configured.' });
  }

  try {
    // Smallest possible real query — just counts rows, touches nothing.
    const resp = await fetch(`${supabaseUrl}/rest/v1/leads?select=id&limit=1`, {
      headers: {
        apikey: supabaseKey,
        Authorization: `Bearer ${supabaseKey}`,
      },
    });
    if (!resp.ok) {
      const errText = await resp.text();
      console.error('Keep-alive ping failed:', errText);
      return res.status(502).json({ error: 'Supabase ping failed.' });
    }
    return res.status(200).json({ ok: true, pinged_at: new Date().toISOString() });
  } catch (err) {
    console.error('keep-alive.js error:', err);
    return res.status(500).json({ error: 'Unexpected server error.' });
  }
}
