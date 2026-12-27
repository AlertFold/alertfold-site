// Everything is a static file except this: the form that keeps an email.

const MAX_BODY = 2_000;
const EMAIL = /^[^\s@<>"(),:;\\[\]]{1,64}@(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z][a-z0-9-]{0,61}[a-z0-9]$/;

export default {
  async fetch(request, env): Promise<Response> {
    const { pathname } = new URL(request.url);
    if (pathname !== '/api/notify') return env.ASSETS.fetch(request);
    if (request.method !== 'POST') return answer(request, 405, 'Use the form.', { Allow: 'POST' });
    // A browser says where a request comes from. Other sites may not use the form.
    if ((request.headers.get('Sec-Fetch-Site') ?? 'same-origin') !== 'same-origin') {
      return answer(request, 403, 'Use the form at alertfold.com.');
    }
    // Only to count: the address is not kept.
    const ip = request.headers.get('CF-Connecting-IP') ?? 'unknown';
    if (!(await env.LIMIT.limit({ key: ip })).success) {
      return answer(request, 429, 'Too many tries. Wait a minute and send it again.');
    }

    const form = await read(request);
    if (!form) return answer(request, 400, 'That could not be read. Try again.');
    // People do not see this field. Programs that fill in everything do.
    if (form.get('website')) return answer(request, 200);
    const email = String(form.get('email') ?? '').trim().toLowerCase();
    if (email.length > 254 || !EMAIL.test(email)) {
      return answer(request, 422, 'Check the address: it should look like name@example.com.');
    }

    try {
      await env.DB.prepare('INSERT INTO waiting (email) VALUES (?1) ON CONFLICT DO NOTHING').bind(email).run();
    } catch (error) {
      console.error('could not save an address', error);
      return answer(request, 503, 'It could not be saved. Try again in a moment.');
    }
    // The same answer if it was there, so that nobody can find out who is.
    return answer(request, 200);
  },
} satisfies ExportedHandler<Env>;

async function read(request: Request): Promise<URLSearchParams | null> {
  if (!request.headers.get('Content-Type')?.startsWith('application/x-www-form-urlencoded')) return null;
  if (Number(request.headers.get('Content-Length') ?? Infinity) > MAX_BODY) return null;
  return new URLSearchParams(await request.text());
}

/** JSON for the script of the page, and a page for whoever has no scripts. */
function answer(request: Request, status: number, problem?: string, headers: Record<string, string> = {}): Response {
  const common = { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', ...headers };
  if (request.headers.get('Accept') === 'application/json') {
    return Response.json(problem ? { problem } : { saved: true }, { status, headers: common });
  }
  if (!problem) return new Response(null, { status: 303, headers: { ...common, Location: '/saved' } });
  return new Response(`${problem}\n`, { status, headers: { ...common, 'Content-Type': 'text/plain; charset=utf-8' } });
}
