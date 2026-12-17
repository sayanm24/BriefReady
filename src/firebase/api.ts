import { auth } from './client';

export class ApiCallError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
    this.name = 'ApiCallError';
  }
}

/** Calls a checked-write endpoint with the signed-in user's ID token. */
export async function callApi<T = unknown>(path: string, body: object = {}): Promise<T> {
  const user = auth.currentUser;
  if (!user) throw new ApiCallError('Please sign in first.', 401);
  const token = await user.getIdToken();
  let response: Response;
  try {
    response = await fetch(`/api/${path}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify(body),
    });
  } catch {
    throw new ApiCallError('Could not reach the server. Check your connection and try again.', 0);
  }
  const json = (await response.json().catch(() => null)) as { error?: string } | null;
  if (!response.ok)
    throw new ApiCallError(
      json?.error ?? `Something went wrong (error ${response.status}).`,
      response.status,
    );
  return json as T;
}
