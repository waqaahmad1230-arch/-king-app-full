export interface UpstashRedisConfig {
  url: string;
  token: string;
  configured: boolean;
}

const DEFAULT_UPSTASH_TIMEOUT_MS = 4_000;

export function getUpstashConfig(): UpstashRedisConfig {
  const url = (process.env.UPSTASH_REDIS_REST_URL || '').trim().replace(/\/+$/, '');
  const token = (process.env.UPSTASH_REDIS_REST_TOKEN || '').trim();
  return {
    url,
    token,
    configured: Boolean(url && token),
  };
}

export function scrubUpstashErrorText(text: string): string {
  return String(text || '')
    .replace(/Bearer\s+[A-Za-z0-9._~+/=-]{8,}/gi, 'Bearer [REDACTED]')
    .replace(/https?:\/\/[^\s/$.?#].[^\s]*/gi, '[REDACTED_URL]');
}

export async function executeUpstashCommand<T = unknown>(
  command: Array<string | number>,
  options: { timeoutMs?: number } = {}
): Promise<T> {
  const upstash = getUpstashConfig();
  if (!upstash.configured) {
    throw new Error('Upstash Redis credentials (UPSTASH_REDIS_REST_URL / UPSTASH_REDIS_REST_TOKEN) are not configured.');
  }

  const timeoutMs = Math.max(500, Math.min(15_000, Number(options.timeoutMs) || DEFAULT_UPSTASH_TIMEOUT_MS));
  const resp = await fetch(upstash.url, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${upstash.token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(command),
    signal: AbortSignal.timeout(timeoutMs),
  });

  if (!resp.ok) {
    throw new Error(`Upstash Redis REST request failed with HTTP ${resp.status}.`);
  }

  const body = (await resp.json().catch(() => null)) as { result?: T; error?: string } | null;
  if (!body || typeof body !== 'object') {
    throw new Error('Malformed JSON response from Upstash Redis.');
  }
  if (body.error) {
    throw new Error(`Upstash Redis error: ${scrubUpstashErrorText(String(body.error))}`);
  }

  return body.result as T;
}
