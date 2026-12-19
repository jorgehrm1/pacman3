// Cliente de red para el cooperativo en Wi-Fi local (ver server/server.js).
// El anfitrión (el primero en conectarse) simula las criaturas y la misión; los demás
// envían su posición y sus golpes, y reciben el estado del mundo ~10 veces por segundo.
export const net = {
  ws: null, on: false, id: 0, hostId: 0, name: '', peers: new Map(), handlers: {},
  get host() { return this.on && this.id === this.hostId; },
  get client() { return this.on && this.id !== this.hostId; },
  connect(addr, name) {
    return new Promise((resolve, reject) => {
      let url = addr.trim();
      if (!/^wss?:\/\//.test(url)) url = `ws://${url.replace(/^https?:\/\//, '').replace(/\/.*$/, '')}`;
      if (!/:\d+$/.test(url)) url += ':8080';
      url += '/ws';
      let ws;
      try { ws = new WebSocket(url); } catch (e) { reject(e); return; }
      const timer = setTimeout(() => { ws.close(); reject(new Error('Sin respuesta del servidor')); }, 6000);
      ws.onopen = () => ws.send(JSON.stringify({ t: 'hello', name }));
      ws.onerror = () => { clearTimeout(timer); reject(new Error('No se pudo conectar')); };
      ws.onclose = () => { const was = this.on; this.on = false; this.peers.clear(); if (was) this.emit('close', {}); };
      ws.onmessage = (ev) => {
        let m; try { m = JSON.parse(ev.data); } catch { return; }
        if (m.t === 'welcome') {
          clearTimeout(timer);
          this.ws = ws; this.on = true; this.id = m.id; this.hostId = m.host; this.name = name;
          this.peers.clear(); for (const p of m.peers) this.peers.set(p.id, { id: p.id, name: p.name });
          resolve(m); this.emit('roster', m);
          return;
        }
        if (m.t === 'join') { this.peers.set(m.id, { id: m.id, name: m.name }); this.emit('roster', m); }
        if (m.t === 'leave') { const p = this.peers.get(m.id); this.peers.delete(m.id); this.emit('leave', { ...m, peer: p }); this.emit('roster', m); }
        if (m.t === 'host') { this.hostId = m.id; this.emit('host', m); this.emit('roster', m); }
        this.emit(m.t, m);
      };
    });
  },
  disconnect() { if (this.ws) this.ws.close(); this.ws = null; this.on = false; this.peers.clear(); },
  send(o) { if (this.ws && this.ws.readyState === 1) this.ws.send(JSON.stringify(o)); },
  toHost(o) { this.send({ ...o, to: this.hostId }); },
  onMsg(t, fn) { (this.handlers[t] = this.handlers[t] || []).push(fn); },
  emit(t, m) { (this.handlers[t] || []).forEach((fn) => fn(m)); },
};
