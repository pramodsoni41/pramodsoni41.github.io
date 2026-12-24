// Online rooms for this website: direct links between the players' devices, everyone to the host's, which passes messages on.
// The PeerJS service only introduces the devices to each other. Aiming updates may be skipped on a slow link; everything else always goes.
window.siteRoom = !window.RTCPeerConnection ? null : (() => {
  const obj = v => v && typeof v === 'object' && !Array.isArray(v), later = (f, ms) => setTimeout(() => { try { f(); } catch { } }, ms), KEYS = ['id', 'role', 'nick', 'pick', 'opp', 'st', 'shot', 'aim', 'again'], live = new Set();
  const opts = () => { const o = { debug: 0 }; return o; };
  const load = () => window.Peer ? Promise.resolve() : new Promise((ok, no) => { const s = document.createElement('script'); s.src = 'lib/peerjs.min.js'; s.onload = ok; s.onerror = () => { s.remove(); no(Error('net')); }; document.head.append(s); });
  const send = (c, m, must) => { const d = c.dataChannel; if (c.open && (must || !d || d.bufferedAmount < 60000)) c.send(m); };
  const sure = v => !(Object.keys(v).length === 1 && 'aim' in v), pickKeys = v => { const o = {}; for (const k of KEYS) if (k in v) o[k] = v[k]; return o; };
  async function join(code, role) {
    await load(); const host = role === 'host', id = 'kanche-psoni-' + code.toLowerCase(), list = new Map(), links = new Map(); let me = host ? 'h' : '', cb = null, seq = 0, left = false, count = 0;
    const add = (peer, own) => { const p = { peer, sameTab: !!own, presence: {}, s: 0, heard: performance.now() }; list.set(peer, p); return p; }, fire = () => { if (cb && !left) cb(); }, drop = k => { if (list.delete(k)) fire(); };
    const hold = (q, m) => { q.s = m.s; q.heard = performance.now(); Object.assign(q.presence, pickKeys(m.v)); };
    const p = host ? new Peer(id, opts()) : new Peer(opts());
    const ch = {
      peers: () => [...list.values()], onPeers(f) { cb = f; }, get gone() { return left || p.destroyed || (!host && !list.has('h')); },
      wake() { if (host && !left && !p.destroyed && p.disconnected) p.reconnect(); list.forEach(q => { q.heard = performance.now(); }); },
      presence(v) { if (left || !me) return Promise.resolve(); Object.assign(list.get(me).presence, v); const m = { i: me, s: ++seq, v }; links.forEach(c => send(c, m, sure(v))); return Promise.resolve(); },
      leave() { if (left) return Promise.resolve(); left = true; live.delete(ch); links.forEach(c => { try { send(c, { i: me, x: 1 }, true); } catch { } }); later(() => p.destroy(), 250); return Promise.resolve(); }
    };
    const greet = c => {
      const who = 'p' + ++count, others = m => links.forEach((q, k) => { if (k !== who) send(q, m, !!m.x || sure(m.v)); }), gone = () => { if (links.delete(who)) { others({ i: who, x: 1 }); drop(who); } };
      c.on('open', () => { if (left) return c.close(); if (links.size >= 10) { send(c, { z: 1 }, true); return later(() => c.close(), 500); } links.set(who, c); send(c, { y: who }, true); list.forEach((q, k) => send(c, { i: k, s: k === me ? Math.max(1, seq) : q.s || 1, v: q.presence }, true)); add(who); fire(); });
      c.on('close', gone); c.on('error', gone);
      c.on('data', m => { const q = list.get(who); if (!q || left || !obj(m)) return; if (m.x) { ch.bye = q.presence.id; gone(); return later(() => c.close(), 100); } if (!(m.s > q.s) || !obj(m.v)) return; hold(q, m); others({ i: who, s: m.s, v: pickKeys(m.v) }); fire(); });
    };
    await new Promise((ok, no) => {
      let up = false; const fail = w => { if (!up) { up = true; clearTimeout(t); left = true; p.destroy(); no(Error(w)); } }, done = () => { if (!up) { up = true; clearTimeout(t); ok(); } }, t = setTimeout(() => fail(host ? 'net' : 'slow'), 14000);
      p.on('error', e => fail({ 'peer-unavailable': 'none', 'unavailable-id': 'taken' }[e.type] || 'net')); p.on('disconnected', () => { if (host && up) later(() => { if (!left && !p.destroyed && p.disconnected) p.reconnect(); }, 1500); });
      if (host) { add('h', true); p.on('connection', greet); p.on('open', done); return; }
      p.on('open', () => { if (up || links.size) return; const c = p.connect(id, { reliable: true, serialization: 'json' });
        c.on('open', () => links.set('h', c)); c.on('close', () => { if (up) drop('h'); else fail('slow'); });
        c.on('data', m => { if (left || !obj(m)) return; if (m.z) return fail('full'); if (typeof m.y === 'string' && !me) { me = m.y.slice(0, 8); add(me, true); if (!list.has('h')) add('h'); done(); return fire(); }
          if (typeof m.i !== 'string' || m.i === me || m.i.length > 8) return; if (m.x) { const q = list.get(m.i); if (q) ch.bye = q.presence.id; return drop(m.i); } if (!(m.s > 0) || !obj(m.v)) return; const q = list.get(m.i) || add(m.i); if (m.s <= q.s) return; hold(q, m); fire(); }); });
    });
    live.add(ch); return ch;
  }
  addEventListener('pagehide', () => live.forEach(c => c.leave())); document.addEventListener('visibilitychange', () => { if (!document.hidden) live.forEach(c => c.wake()); });
  return { join };
})();
