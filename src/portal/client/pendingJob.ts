// A job just posted, kept until the live My jobs list has it (Firestore can lag a second or two).
const KEY = 'briefready.pendingJob';
const MAX_AGE_MS = 60_000;

export interface PendingJob {
  id: string;
  title: string;
  message: string;
  at: number;
}

let memory: PendingJob | null = null;

export function savePendingJob(job: PendingJob): void {
  memory = job;
  try {
    sessionStorage.setItem(KEY, JSON.stringify(job));
  } catch {
    // Storage blocked: the module copy still covers the jump to My jobs.
  }
}

export function readPendingJob(): PendingJob | null {
  let job = memory;
  if (!job) {
    try {
      const raw = sessionStorage.getItem(KEY);
      job = raw ? (JSON.parse(raw) as PendingJob) : null;
    } catch {
      job = null;
    }
  }
  if (job && Date.now() - job.at > MAX_AGE_MS) {
    clearPendingJob();
    return null;
  }
  return job;
}

export function clearPendingJob(): void {
  memory = null;
  try {
    sessionStorage.removeItem(KEY);
  } catch {
    // Nothing to clear.
  }
}
