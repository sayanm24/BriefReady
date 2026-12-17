import 'dotenv/config';
import express from 'express';
import { handleApi } from './api/router';
import { handleAnalyze } from './handler';

const app = express();
app.use(express.json({ limit: '64kb' }));

app.post('/api/analyze', async (req, res) => {
  const forwarded = req.headers['x-forwarded-for'];
  const first = (Array.isArray(forwarded) ? forwarded[0] : forwarded)?.split(',')[0]?.trim();
  const ip = first || req.socket.remoteAddress || 'unknown';
  const { status, json } = await handleAnalyze(req.body, ip);
  res.status(status).json(json);
});

app.post('/api/:group/:action', async (req, res) => {
  const { status, json } = await handleApi(
    `${req.params.group}/${req.params.action}`,
    req.body,
    req.headers.authorization,
  );
  res.status(status).json(json);
});

// Express only treats a four-argument function as an error handler.
app.use(
  (err: unknown, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
    const tooBig =
      typeof err === 'object' &&
      err !== null &&
      (err as { type?: string }).type === 'entity.too.large';
    res.status(tooBig ? 400 : 500).json({
      error: tooBig
        ? 'That message is too long to review.'
        : 'Something went wrong. Please try again.',
    });
  },
);

const port = 8787;
app.listen(port, () => {
  console.log(`API listening on http://localhost:${port}`);
});
