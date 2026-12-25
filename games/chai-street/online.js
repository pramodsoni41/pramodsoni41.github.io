'use strict';
// Rooms over direct links between the players' devices. Every room has the same four calls:
//   set(patch)  merge into my shared object     peers()  [{id, me, p}] everyone's object, mine included
//   on(fn)      called when anything changes    leave()
// One device answers for the room code and passes messages on. If it goes away, the others open the same code again between them.
// The PeerJS service only introduces the devices to each other.
const Net = (() => {
  const newId = () => Array.from(crypto.getRandomValues(new Uint8Array(8)), b => (b % 36).toString(36)).join('');

  class WireRoom {
    constructor(name, id, post, ttl) {
      Object.assign(this, { name, id, post, ttl, mine: {}, map: new Map(), fns: new Set(), dirty: true, last: 0 });
      this.timer = setInterval(() => this.flush(), 33);
    }
    set(patch) { for (const k in patch) patch[k] === null ? delete this.mine[k] : this.mine[k] = patch[k]; this.dirty = true; }
    flush() {
      const now = Date.now();
      if (this.dirty || now - this.last > 2500) { this.dirty = false; this.last = now; this.post({ k: 'p', r: this.name, id: this.id, p: this.mine }); }
      if (this.ttl) for (const [id, e] of this.map) if (now - e.t > this.ttl) { this.map.delete(id); this.fire(); }
    }
    recv(m) {
      if (m.r !== this.name || m.id === this.id || typeof m.id !== 'string' || m.id.length > 20) return;
      if (m.k === 'x') this.map.delete(m.id);
      else if (m.k === 'p' && m.p && typeof m.p === 'object') { if (!this.map.has(m.id)) { if (this.map.size > 12) return; this.dirty = true; } this.map.set(m.id, { p: m.p, t: Date.now() }); }
      this.fire();
    }
    fire() { this.fns.forEach(f => f()); }
    on(fn) { this.fns.add(fn); return () => this.fns.delete(fn); }
    peers() { return [{ id: this.id, me: true, p: this.mine }, ...[...this.map].map(([id, e]) => ({ id, me: false, p: e.p }))]; }
    leave() { clearInterval(this.timer); this.post({ k: 'x', r: this.name, id: this.id }); this.fns.clear(); this.onleave?.(); }
  }

  const N = { mode: 'online', lobby: null, fns: new Set(), newId, onStatus(f) { this.fns.add(f); f(); } };
  const status = m => { if (N.mode === m) return; N.mode = m; N.fns.forEach(f => f()); };
  const wait = ms => new Promise(f => setTimeout(f, ms));
  const opts = () => { const o = { debug: 0 }; return o; };
  const load = () => window.Peer ? Promise.resolve() : new Promise((ok, no) => { const s = document.createElement('script'); s.src = 'lib/peerjs.min.js'; s.onload = ok; s.onerror = () => { s.remove(); no(Error('net')); }; document.head.append(s); });

  N.solo = () => new WireRoom('solo', newId(), () => {});
  // how: 'new' opens the code, 'join' needs somebody there, 'back' joins or, if nobody is there, opens it again
  N.join = async (code, how = 'join') => {
    await load(); const hub = 'chai-street-psoni-' + code.toLowerCase(), id = newId(); let peer = null, out = null, conns = new Map(), dead = false, heard = 0, fixing = false, boss = '';
    const send = (c, m) => { try { if (c.open && !(m.k === 'p' && c.dataChannel?.bufferedAmount > 60000 && (room.dirty = true))) c.send(m); } catch { /* closing */ } };
    // Steering goes at full speed only to the device that runs the game. The rest get it now and then, which keeps a full room light.
    const sent = new Map(), relay = (c, m) => {
      const now = Date.now(), old = sent.get(m.id); let slow = false; if (m.k === 'p' && m.p && typeof m.p === 'object' && !m.p.s) { const { i, ...rest } = m.p, key = JSON.stringify(rest); slow = !!old && old.key === key && now - old.t < 500; if (!slow) sent.set(m.id, { key, t: now }); }
      conns.forEach((who, q) => { if (q !== c && (!slow || room.map.get(who)?.p.s)) send(q, m); });
    };
    const room = new WireRoom(hub, id, m => { if (out) send(out, m); else conns.forEach((_, c) => send(c, m)); }, 30000);
    // answer for the code
    const open = () => new Promise((ok, no) => {
      let up = false; const p = new Peer(hub, opts()), t = setTimeout(() => bad('net'), 14000), bad = w => { if (up) return; up = true; clearTimeout(t); p.destroy(); no(Error(w)); };
      p.on('open', () => { if (up) return; up = true; clearTimeout(t); if (dead) return p.destroy(); peer = p; out = null; conns = new Map(); room.dirty = true; ok(); });
      p.on('error', e => { const w = { 'unavailable-id': 'taken' }[e.type] || 'net'; if (!up) bad(w); else if (w === 'taken' && peer === p) lost(p); });
      p.on('disconnected', () => { if (peer === p && !dead && !p.destroyed) setTimeout(() => { if (peer === p && !dead && !p.destroyed && p.disconnected) p.reconnect(); }, 1500); });
      p.on('connection', c => {
        c.on('open', () => { if (dead) return c.close(); if (conns.size >= 8) { send(c, { k: 'full' }); return setTimeout(() => c.close(), 500); } conns.set(c, null); send(c, { k: 'hi', by: id }); for (const e of room.peers()) send(c, { k: 'p', r: hub, id: e.id, p: e.p }); });
        const gone = () => { const who = conns.get(c); if (!conns.delete(c) || !who || [...conns.values()].includes(who)) return; const x = { k: 'x', r: hub, id: who }; room.recv(x); conns.forEach((_, q) => send(q, x)); };
        c.on('data', m => { if (!m || typeof m !== 'object' || !conns.has(c) || typeof m.id !== 'string') return; if (!conns.get(c)) conns.set(c, m.id); if (m.id !== conns.get(c)) return; room.recv(m); relay(c, m); if (m.k === 'x') conns.set(c, null); });
        c.on('close', gone); c.on('error', gone);
      });
    });
    // link to whoever answers
    const link = () => new Promise((ok, no) => {
      let up = false; const p = new Peer(opts()), t = setTimeout(() => bad('slow'), 14000), bad = w => { if (up) return; up = true; clearTimeout(t); p.destroy(); no(Error(w)); };
      p.on('error', e => bad(e.type === 'peer-unavailable' ? 'none' : 'net'));
      p.on('open', () => {
        const c = p.connect(hub, { reliable: true, serialization: 'json' });
        c.on('data', m => { if (m && m.k === 'full') return bad('full'); heard = performance.now(); if (!up) { up = true; clearTimeout(t); if (dead) return p.destroy(); peer = p; out = c; room.dirty = true; const since = Date.now(); setTimeout(() => { if (out === c) { room.map.forEach((e, k) => { if (e.t < since) room.map.delete(k); }); room.fire(); } }, 6000); ok(); } if (m && m.k === 'hi') boss = m.by; if (m && typeof m === 'object' && out === c) room.recv(m); });
        c.on('close', () => { if (up) lost(p); else bad('slow'); });
      });
    });
    const back = async () => { for (let i = 0; ; i++) { try { return await link(); } catch (e) { if (e.message !== 'none') throw e; } try { return await open(); } catch (e) { if (e.message !== 'taken' || i > 3) throw e; await wait(600 + Math.random() * 600); } } };
    async function lost(p) {
      if (dead || fixing || peer !== p) return; fixing = true; const was = out ? boss : ''; peer = out = null; conns = new Map(); p.destroy(); status('connecting');
      for (let i = 0; i < 60 && !dead; i++) { await wait(i ? 2500 : 200 + Math.random() * 1200); if (dead) break; if (i === 1 && was) { room.map.delete(was); room.fire(); } try { await back(); if (was && !out) { room.map.delete(was); room.fire(); } break; } catch { /* try again */ } }
      fixing = false; if (!dead) status('online');
    }
    const watch = setInterval(() => { if (out && performance.now() - heard > 12000) lost(peer); }, 1500);
    const wake = () => { if (document.hidden) return; heard = performance.now(); room.dirty = true; if (peer && !out && !peer.destroyed && peer.disconnected) peer.reconnect(); }; document.addEventListener('visibilitychange', wake);
    room.onleave = () => { dead = true; clearInterval(watch); document.removeEventListener('visibilitychange', wake); const p = peer; if (p) setTimeout(() => p.destroy(), 250); if (N.mode !== 'offline') status('online'); };
    try { await (how === 'new' ? open() : how === 'back' ? back() : link()); } catch (e) { room.leave(); throw e; }
    return room;
  };

  return N;
})();

// The shape the game expects of a room. Text from other players loses every < and ", so it can never become page code.
window.siteRoom = !window.RTCPeerConnection ? null : (() => {
  const live = new Set(); addEventListener('pagehide', () => live.forEach(r => r.leave())); addEventListener('pageshow', e => { if (e.persisted && live.size) location.reload(); });
  const clean = p => JSON.parse(JSON.stringify(p), (k, v) => typeof v === 'string' ? v.replace(/[<"]/g, '') : v);
  return { join: async (code, how) => {
    const w = await Net.join(code, how), seen = new WeakMap(); live.add(w);
    const peers = () => w.peers().map(p => { if (p.me) return { peer: p.id, sameTab: true, presence: p.p }; if (!seen.has(p.p)) seen.set(p.p, clean(p.p)); return { peer: p.id, sameTab: false, presence: seen.get(p.p) }; });
    return { peers, onPeers: f => w.on(() => f({ peers: peers() })), onConnection: f => Net.onStatus(() => { if (live.has(w)) f(Net.mode !== 'connecting'); }), presence: v => w.set(JSON.parse(JSON.stringify(v))), leave: () => { live.delete(w); w.leave(); } };
  } };
})();
