import type { VercelRequest, VercelResponse } from '@vercel/node';
import { handleApi } from '../../server/api/router';

export default async function handler(req: VercelRequest, res: VercelResponse): Promise<void> {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    res.status(405).json({ error: 'Please send a POST request.' });
    return;
  }
  const { group, action } = req.query;
  const { status, json } = await handleApi(
    `${String(group)}/${String(action)}`,
    req.body,
    req.headers.authorization,
  );
  res.status(status).json(json);
}
