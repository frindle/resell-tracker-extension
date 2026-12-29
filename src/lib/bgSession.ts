// BuyingGroup's password login wants a CAPTCHA, so the tracker can't start a session by itself. When its session
// has run out and a person signs in at buyinggroup.com, this hands that session to the tracker. Only then: the
// refresh token works once, so taking it signs the tab out sooner or later.

export function isBgSite(url: string | undefined): boolean {
  try {
    const { protocol, hostname } = new URL(url ?? '');
    return protocol === 'https:' && (hostname === 'buyinggroup.com' || hostname.endsWith('.buyinggroup.com'));
  } catch { return false; }
}

const RECHECK_MS = 60_000;

export type BgSessionDeps = {
  /** Calls the tracker's /api/buyinggroup/session as the paired user; null when the extension isn't set up. */
  call: (method: 'GET' | 'POST', body?: { refresh: string }) => Promise<Response | null>;
  /** localStorage.refresh_token of the tab. */
  readToken: () => Promise<string | null>;
  now?: () => number;
};

/** One hand-over per service worker life: remembers when the tracker last said it is fine, and what was sent. */
export function createBgSessionHandover() {
  let fineUntil = 0;
  let sent = '';
  return async ({ call, readToken, now = Date.now }: BgSessionDeps): Promise<'skipped' | 'sent' | 'refused'> => {
    if (now() < fineUntil) return 'skipped';
    const token = await readToken();
    if (!token || token === sent) return 'skipped';
    const status = await call('GET');
    if (!status?.ok) return 'skipped';
    if (((await status.json()) as { state?: string }).state === 'ok') {
      fineUntil = now() + RECHECK_MS;
      return 'skipped';
    }
    sent = token;
    return (await call('POST', { refresh: token }))?.ok ? 'sent' : 'refused';
  };
}
