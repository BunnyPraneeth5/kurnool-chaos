import { describe, expect, it } from 'vitest';
import { EVENT_KINDS, EVENT_MS, EVENT_PAY, EventDirector, FIRST_GAP_MS, SHOW_MS, SOLO_ID, parseEvents, type EventKind, type Payout } from '../src/events/events';

// Random city events (F.10): the host's schedule, first claim wins, payouts reach the right
// phone once, and the wire is checked.

function room(): { host: EventDirector; guest: EventDirector; paid: { host: Payout[]; guest: Payout[] }; send: (now: number) => void } {
  const host = new EventDirector();
  const guest = new EventDirector();
  host.myId = 'A';
  guest.myId = 'B';
  host.isHost = () => true;
  guest.isHost = () => false;
  host.hostId = guest.hostId = () => 'A';
  const players = () => [
    { id: 'A', x: 0, z: 0 },
    { id: 'B', x: 50, z: 0 },
  ];
  host.players = guest.players = players;
  host.rand = () => 0.5;
  const paid = { host: [] as Payout[], guest: [] as Payout[] };
  host.onPaid = (p) => paid.host.push(p);
  guest.onPaid = (p) => paid.guest.push(p);
  // Both ways, as JSON, like the real messages.
  const send = (now: number): void => {
    const toHost = JSON.parse(JSON.stringify(guest.pack(now)));
    host.receive('B', parseEvents(toHost), now);
    const toGuest = JSON.parse(JSON.stringify(host.pack(now)));
    guest.receive('A', parseEvents(toGuest), now);
    host.update(now);
    guest.update(now);
  };
  return { host, guest, paid, send };
}

describe('events', () => {
  it('the host waits, then starts an event on its own', () => {
    const d = new EventDirector();
    d.players = () => [{ id: SOLO_ID, x: 0, z: 0 }];
    let started: EventKind | null = null;
    d.onStart = (e) => (started = e.kind);
    d.update(1000);
    expect(d.live).toBeNull();
    d.update(1000 + FIRST_GAP_MS + 1);
    expect(started).not.toBeNull();
    expect(d.left(1000 + FIRST_GAP_MS + 1)).toBe(EVENT_MS[started!]);
  });

  it('a kind that cannot start here lets another one go', () => {
    const d = new EventDirector();
    d.players = () => [{ id: SOLO_ID, x: 0, z: 0 }];
    d.pickStart = (k) => (k === 'wanted' ? 0 : -1);
    expect(d.begin(0)).toBe(true);
    expect(d.live?.kind).toBe('wanted');
  });

  it('the guest sees the event, claims the crate first and gets paid once', () => {
    const { host, guest, paid, send } = room();
    host.begin(0, 'drop');
    send(10);
    expect(guest.live?.kind).toBe('drop');
    guest.claim('got', 20);
    send(30);
    send(40); // repeated payouts are not paid twice
    expect(host.live?.winner).toBe('B');
    expect(host.live?.over).toBe(true);
    expect(paid.guest.map((p) => p.money)).toEqual([EVENT_PAY.drop]);
    expect(paid.host).toEqual([]);
    expect(guest.live?.over).toBe(true);
    // A late claim from the host does not pay again.
    host.claim('got', 50);
    expect(paid.host).toEqual([]);
  });

  it('after the result the next gap starts', () => {
    const { host, send } = room();
    host.begin(0, 'drop');
    host.claim('got', 100);
    send(100 + SHOW_MS + 1);
    expect(host.live).toBeNull();
    expect(host.nextAt).toBeGreaterThan(100 + SHOW_MS);
  });

  it('most wanted: knocking them out pays the bounty; surviving pays the target', () => {
    const a = room();
    a.host.begin(0, 'wanted');
    const who = a.host.live!.who;
    const hunter = who === 'A' ? a.guest : a.host;
    a.send(10);
    hunter.koed(who);
    a.send(20);
    const hunterPaid = hunter === a.host ? a.paid.host : a.paid.guest;
    expect(hunterPaid.map((p) => p.why)).toEqual(['wanted']);

    const b = room();
    b.host.begin(0, 'wanted');
    const target = b.host.live!.who;
    b.send(EVENT_MS.wanted + 1);
    b.send(EVENT_MS.wanted + 2);
    const targetPaid = target === 'A' ? b.paid.host : b.paid.guest;
    expect(targetPaid.map((p) => p.why)).toEqual(['survive']);
  });

  it('most wanted taken down by the police ends with nobody paid', () => {
    const d = new EventDirector();
    d.players = () => [{ id: SOLO_ID, x: 0, z: 0 }];
    const paid: Payout[] = [];
    d.onPaid = (p) => paid.push(p);
    d.begin(0, 'wanted');
    d.down('#police');
    expect(d.live?.over).toBe(true);
    d.update(EVENT_MS.wanted + 1);
    expect(paid).toEqual([]);
  });

  it('a guest who joins late sees the running event, and drops bad fields', () => {
    const { host, guest } = room();
    host.begin(0, 'festival');
    const w = JSON.parse(JSON.stringify(host.pack(5000)));
    guest.receive('A', parseEvents(w), 6000);
    expect(guest.live?.kind).toBe('festival');
    expect(guest.left(6000)).toBe(EVENT_MS.festival - 5000);
    expect(parseEvents({ ev: [1, 9, 0, 0, '', '', 0, 0] })).toEqual({});
    expect(parseEvents({ evp: [[1, 1, 'B', 99999, 0]], evc: [[1, 1, 42]] })).toEqual({});
  });

  it('the station race, the gang convoy, the rice lorry and the cows are no city events any more', () => {
    expect(EVENT_KINDS).toEqual(['drop', 'wanted', 'festival']);
    // One from an old version is dropped, not shown as something else.
    expect(parseEvents({ ev: [1, 3, 1000, 0, '', '', 0, 0] })).toEqual({});
  });

  it('only the host event counts', () => {
    const { guest } = room();
    const fake = new EventDirector();
    fake.myId = 'C';
    fake.players = () => [{ id: 'C', x: 0, z: 0 }];
    fake.begin(0, 'drop');
    guest.receive('C', parseEvents(JSON.parse(JSON.stringify(fake.pack(1)))), 1);
    expect(guest.live).toBeNull();
  });
});
