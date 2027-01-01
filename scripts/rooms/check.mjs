// Two pretend players in a room on Cloudflare: node scripts/rooms/check.mjs [address]
// Uses the game's own connection (src/net/cloudRooms.ts). Takes a few seconds.
import { CloudChannel } from '../../src/net/cloudRooms.ts';

const base = process.argv[2] ?? 'http://127.0.0.1:8787';
const code = Array.from({ length: 6 }, () => 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'[Math.floor(Math.random() * 31)]).join('');
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
let bad = 0;
const ok = (what, yes, more = '') => {
  if (!yes) bad++;
  console.log(`${yes ? 'ok  ' : 'FAIL'} ${what}${more ? ` (${more})` : ''}`);
};
async function until(test, ms = 5000) {
  const end = Date.now() + ms;
  while (!test() && Date.now() < end) await wait(20);
  return test();
}
function player(id) {
  const ch = new CloudChannel(base, code, id);
  const p = { ch, got: [], status: '', why: '' };
  ch.on('broadcast', { event: 's' }, (m) => p.got.push({ ...m.payload, late: performance.now() - m.payload.t }));
  ch.subscribe((s, err) => ((p.status = s), (p.why = err?.message ?? '')));
  return p;
}
const names = (p) => Object.keys(p.ch.presenceState()).sort().join();

const a = player('anna');
ok('first player joins', await until(() => a.status === 'SUBSCRIBED', 10000), a.why);
await a.ch.track({ nick: 'Anna', joinedAt: 9e12 }); // her phone's clock is far ahead
ok('sees itself', await until(() => names(a) === 'anna'));
const b = player('balu');
ok('second player joins', await until(() => b.status === 'SUBSCRIBED', 10000), b.why);
ok('newcomer sees who is here at once', names(b) === 'anna');
await b.ch.track({ nick: 'Balu', joinedAt: 1 }); // and his far behind
ok('both see both', await until(() => names(a) === 'anna,balu' && names(b) === 'anna,balu'));
const since = (id) => a.ch.presenceState()[id]?.[0].joinedAt;
ok('the room says who came first, not their clocks', since('anna') < since('balu') && Math.abs(since('balu') - Date.now()) < 3600e3);
const baluSince = since('balu');

for (let i = 0; i < 50; i++) {
  void a.ch.send({ type: 'broadcast', event: 's', payload: { i, t: performance.now(), pad: 'x'.repeat(2000) } });
  await wait(100);
}
await until(() => b.got.length === 50, 3000);
ok('50 messages arrive, in order', b.got.length === 50 && b.got.every((m, i) => m.i === i), `${b.got.length}`);
ok('sender does not hear itself', a.got.length === 0);
const late = b.got.map((m) => m.late).sort((x, y) => x - y);
console.log(`     one way through the room: middle ${late[25]?.toFixed(0)} ms, slowest ${late.at(-1)?.toFixed(0)} ms; there and back ${a.ch.pingMs?.toFixed(0)} ms; room runs in ${a.ch.place}`);

const b2 = player('balu');
ok('same player comes back', await until(() => b2.status === 'SUBSCRIBED'));
ok('old connection is closed', await until(() => b.status === 'CLOSED'), b.why);
await b2.ch.track({ nick: 'Balu' });
ok('still two players', await until(() => names(a) === 'anna,balu'));
ok('and he keeps his place in the order', since('balu') === baluSince);

// Who is host, and what the room remembers.
ok('the first is host', a.ch.host === 'anna' && b2.ch.host === 'anna');
a.ch.hidden(true);
await wait(1000);
ok('a short look away changes nothing', b2.ch.host === 'anna');
ok('a locked phone hands over the host', await until(() => a.ch.host === 'balu' && b2.ch.host === 'balu', 6000));
a.ch.hidden(false);
await a.ch.upToDate();
ok('back again it knows who is host', a.ch.host === 'balu');
a.ch.remember('room', { from: 'anna' }); // no longer the host: not taken
b2.ch.remember('room', { from: 'balu' });
b2.ch.remember('me', { money: 740 });
a.ch.remember('me', { money: 5 });
await b2.ch.upToDate();
b2.ch.close();
ok('a drop is seen, the place is kept', await until(() => names(a) === 'anna' && a.ch.held.balu?.nick === 'Balu'));
ok('and the host goes to who is left', a.ch.host === 'anna');
const c = player('chitti');
await until(() => c.status === 'SUBSCRIBED');
ok('a newcomer hears what the room and the one who dropped had', c.ch.memory.room?.v.from === 'balu' && c.ch.memory.gone.balu?.v.money === 740 && c.ch.memory.me === null);
c.ch.close();
const b3 = player('balu');
await until(() => b3.status === 'SUBSCRIBED');
ok('back after a drop: own save', b3.ch.memory.me?.v.money === 740 && b3.ch.memory.me.ago >= 0 && b3.ch.memory.me.ago < 20000);
await b3.ch.track({ nick: 'Balu' });
ok('and the old place in the order', await until(() => since('balu') === baluSince) && !a.ch.held.balu);
// Everybody drops at once; the room still knows.
b3.ch.close();
a.ch.close();
await wait(500);
const a2 = player('anna');
await until(() => a2.status === 'SUBSCRIBED');
ok('everybody dropped: it is all still there', a2.ch.memory.me?.v.money === 5 && a2.ch.memory.room?.v.from === 'balu' && !!a2.ch.memory.gone.balu);
await a2.ch.track({ nick: 'Anna' });
await a2.ch.untrack();
await a2.ch.upToDate();
a2.ch.close();
await wait(300);
Object.assign(a, player('anna'));
await until(() => a.status === 'SUBSCRIBED');
ok('left on purpose: nothing of hers is kept', a.ch.memory.me === null);
await a.ch.track({ nick: 'Anna' });
await until(() => names(a) === 'anna');

for (let i = 0; i < 200; i++) void a.ch.send({ type: 'broadcast', event: 's', payload: { i } });
const more = Array.from({ length: 12 }, (_, i) => player(`p${i}`));
await until(() => more.every((p) => p.status), 8000);
ok('too many connections are refused', more.filter((p) => p.status === 'SUBSCRIBED').length === 9, `${more.filter((p) => p.status === 'SUBSCRIBED').length} of 12 got in`);
for (const p of [a, ...more]) p.ch.close();

const from = (origin) => fetch(`${base}/room/${code}?id=x`, { headers: { Origin: origin } }).then((r) => r.status);
ok('another website is refused', (await from('https://example.com')) === 403);
ok('our site is let through', (await from('https://kurnool-chaos.vercel.app')) === 426);
console.log(bad ? `${bad} failed` : 'all fine');
process.exit(bad ? 1 : 0);
