// BuyingGroup and BigSky want a CAPTCHA at sign-in, so the tracker can't start a session there by itself. When its
// session has run out and a person is signed in on the site, this hands that session to the tracker. Only then:
// BuyingGroup's refresh token works once, so taking it signs the tab out sooner or later.

export function isSite(url: string | undefined, domain: string): boolean {
  try {
    const { protocol, hostname } = new URL(url ?? '');
    return protocol === 'https:' && (hostname === domain || hostname.endsWith(`.${domain}`));
  } catch { return false; }
}

const RECHECK_MS = 60_000;

export type SessionHandoverDeps = {
  /** Calls the tracker's /api/<site>/session as the paired user; null when the extension isn't set up. */
  call: (method: 'GET' | 'POST', body?: Record<string, string>) => Promise<Response | null>;
  /** The site's session in this browser; null when signed out. */
  readToken: () => Promise<string | null>;
  now?: () => number;
};

/** One hand-over per service worker life: remembers when the tracker last said it is fine, and what was sent.
 *  `field` is the name the tracker's address takes the session under. */
export function createSessionHandover(field: 'refresh' | 'cookie') {
  let fineUntil = 0;
  let sent = '';
  return async ({ call, readToken, now = Date.now }: SessionHandoverDeps): Promise<'skipped' | 'sent' | 'refused'> => {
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
    return (await call('POST', { [field]: token }))?.ok ? 'sent' : 'refused';
  };
}

/** The session cookies out of a site's cookies, as one Cookie header; null when signed out. */
export function sessionCookie(cookies: { name: string; value: string }[]): string | null {
  return cookies.filter(c => /session/i.test(c.name)).map(c => `${c.name}=${c.value}`).join('; ') || null;
}
