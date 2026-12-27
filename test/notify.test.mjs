// Against `pnpm serve`. Each test is another visitor, or the limit would mix them.
import assert from 'node:assert/strict';
import { test } from 'node:test';

const url = `${process.env.BASE ?? 'http://localhost:4391'}/api/notify`;
let visitor = Math.floor(Math.random() * 1e6);
const send = (fields, headers = {}, ip = `2001:db8::${(visitor++).toString(16).slice(-4)}`) =>
  fetch(url, { method: 'POST', redirect: 'manual', body: new URLSearchParams(fields), headers: { Accept: 'application/json', 'CF-Connecting-IP': ip, ...headers } });

test('saves an address, and says the same the second time', async () => {
  for (const email of ['Ana@Example.com ', 'ana@example.com']) {
    const response = await send({ email });
    assert.equal(response.status, 200);
    assert.deepEqual(await response.json(), { saved: true });
  }
});
test('refuses what is not an address', async () => {
  for (const email of ['', 'ana', 'ana@example', 'a b@example.com', '<x>@example.com', `${'a'.repeat(65)}@example.com`, 'a@b.com, c@d.com']) {
    assert.equal((await send({ email })).status, 422, email);
  }
});
test('refuses other sites, other methods and other bodies', async () => {
  assert.equal((await send({ email: 'x@example.com' }, { 'Sec-Fetch-Site': 'cross-site' })).status, 403);
  assert.equal((await fetch(url)).status, 405);
  assert.equal((await send({ email: 'x@example.com', more: 'x'.repeat(3000) })).status, 400);
  assert.equal((await fetch(url, { method: 'POST', body: '{}', headers: { 'Content-Type': 'application/json', 'CF-Connecting-IP': '2001:db8::ffff' } })).status, 400);
});
test('sends whoever has no scripts to a page', async () => {
  const response = await send({ email: 'noscript@example.com' }, { Accept: 'text/html' });
  assert.equal(response.status, 303);
  assert.equal(response.headers.get('location'), '/saved');
});
test('limits the tries of one visitor', async () => {
  const seen = [];
  for (let i = 0; i < 12; i++) seen.push((await send({ email: 'x' }, {}, '2001:db8::beef')).status);
  assert.ok(seen.includes(429), seen.join());
});
