import type { VercelRequest, VercelResponse } from '@vercel/node';

export default async function handler(req: VercelRequest, res: VercelResponse): Promise<void> {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    res.status(405).json({ error: 'Please send a POST request.' });
    return;
  }
  try {
    // Loaded here so a startup failure is reported as JSON instead of crashing the function.
    const { handleApi } = await import('../../server/api/router.js');
    const { group, action } = req.query;
    const { status, json } = await handleApi(
      `${String(group)}/${String(action)}`,
      req.body,
      req.headers.authorization,
    );
    res.status(status).json(json);
  } catch (err) {
    console.error('API failed:', err);
    const message = err instanceof Error ? err.message : String(err);
    res.status(500).json({ error: 'Server error.', detail: message.slice(0, 300) });
  }
}
