(function (global) {
  'use strict';

  var PEER_PREFIX = 'twmj16-room-';

  function generateRoomCode() {
    var chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    var code = '';
    for (var i = 0; i < 6; i++) {
      code += chars[Math.floor(Math.random() * chars.length)];
    }
    return code;
  }

  function NetManager(callbacks) {
    this.cb = callbacks || {};
    this.mode = 'local'; // local | ws | p2p
    this.role = 'host'; // host | guest
    this.roomCode = '';
    this.ws = null;
    this.peer = null;
    this.peerConns = {}; // clientId -> DataConnection (host)
    this.hostConn = null; // DataConnection (guest)
    this.myClientId = 'local-host';
  }

  NetManager.prototype.detectWsAvailable = function () {
    if (typeof location === 'undefined') return Promise.resolve(false);
    if (location.protocol !== 'http:' && location.protocol !== 'https:') return Promise.resolve(false);
    // Static hosts like GitHub Pages have no WebSocket backend; use PeerJS P2P directly
    if (/\.github\.io$/i.test(location.hostname)) return Promise.resolve(false);
    return fetch('./health', { cache: 'no-store' })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (j) { return !!(j && j.ok && j.mode === 'ws'); })
      .catch(function () { return false; });
  };

  NetManager.prototype.close = function () {
    if (this.ws) {
      try { this.ws.close(); } catch (e) {}
      this.ws = null;
    }
    if (this.hostConn) {
      try { this.hostConn.close(); } catch (e) {}
      this.hostConn = null;
    }
    var keys = Object.keys(this.peerConns);
    for (var i = 0; i < keys.length; i++) {
      try { this.peerConns[keys[i]].close(); } catch (e) {}
    }
    this.peerConns = {};
    if (this.peer) {
      try { this.peer.destroy(); } catch (e) {}
      this.peer = null;
    }
    this.roomCode = '';
  };

  NetManager.prototype.createRoom = function (preferredCode) {
    var self = this;
    self.close();
    self.role = 'host';
    var code = (preferredCode || generateRoomCode()).toUpperCase();

    return self.detectWsAvailable().then(function (hasWs) {
      if (hasWs) {
        return self._createWsRoom(code);
      }
      return self._createP2PRoom(code);
    });
  };

  NetManager.prototype.joinRoom = function (code) {
    var self = this;
    self.close();
    self.role = 'guest';
    var cleanCode = String(code || '').trim().toUpperCase();
    if (!cleanCode) return Promise.reject(new Error('請輸入房號'));

    return self.detectWsAvailable().then(function (hasWs) {
      if (hasWs) {
        return self._joinWsRoom(cleanCode);
      }
      return self._joinP2PRoom(cleanCode);
    });
  };

  NetManager.prototype._wsUrl = function () {
    var proto = location.protocol === 'https:' ? 'wss:' : 'ws:';
    return proto + '//' + location.host + '/ws';
  };

  NetManager.prototype._createWsRoom = function (code) {
    var self = this;
    return new Promise(function (resolve, reject) {
      self.mode = 'ws';
      var ws = new WebSocket(self._wsUrl());
      self.ws = ws;
      var settled = false;

      ws.onopen = function () {
        ws.send(JSON.stringify({ type: 'CREATE_ROOM', code: code }));
      };
      ws.onmessage = function (ev) {
        var msg;
        try { msg = JSON.parse(ev.data); } catch (e) { return; }
        if (msg.type === 'ROOM_CREATED') {
          self.roomCode = msg.code;
          self.myClientId = msg.clientId;
          settled = true;
          resolve({ mode: 'ws', code: msg.code });
        } else if (msg.type === 'PEER_JOINED') {
          if (self.cb.onPeerJoined) self.cb.onPeerJoined(msg.clientId);
        } else if (msg.type === 'PEER_LEFT') {
          if (self.cb.onPeerLeft) self.cb.onPeerLeft(msg.clientId);
        } else if (msg.type === 'RELAY') {
          if (self.cb.onMessage) self.cb.onMessage(msg.from, msg.payload);
        } else if (msg.type === 'ROOM_ERROR' && !settled) {
          settled = true;
          reject(new Error(msg.error || '建立房間失敗'));
        }
      };
      ws.onerror = function () {
        if (!settled) {
          settled = true;
          reject(new Error('WebSocket 連線失敗'));
        }
      };
      ws.onclose = function () {
        if (self.cb.onDisconnect) self.cb.onDisconnect('連線已中斷');
      };
    });
  };

  NetManager.prototype._joinWsRoom = function (code) {
    var self = this;
    return new Promise(function (resolve, reject) {
      self.mode = 'ws';
      var ws = new WebSocket(self._wsUrl());
      self.ws = ws;
      var settled = false;

      ws.onopen = function () {
        ws.send(JSON.stringify({ type: 'JOIN_ROOM', code: code }));
      };
      ws.onmessage = function (ev) {
        var msg;
        try { msg = JSON.parse(ev.data); } catch (e) { return; }
        if (msg.type === 'ROOM_JOINED') {
          self.roomCode = msg.code;
          self.myClientId = msg.clientId;
          settled = true;
          resolve({ mode: 'ws', code: msg.code });
        } else if (msg.type === 'ROOM_ERROR') {
          if (!settled) {
            settled = true;
            reject(new Error(msg.error || '找不到房間'));
          }
        } else if (msg.type === 'ROOM_CLOSED') {
          if (self.cb.onDisconnect) self.cb.onDisconnect(msg.reason || '房間已關閉');
        } else if (msg.type === 'RELAY') {
          if (self.cb.onMessage) self.cb.onMessage(msg.from, msg.payload);
        }
      };
      ws.onerror = function () {
        if (!settled) {
          settled = true;
          reject(new Error('WebSocket 連線失敗'));
        }
      };
      ws.onclose = function () {
        if (self.cb.onDisconnect) self.cb.onDisconnect('與房間連線中斷');
      };
    });
  };

  NetManager.prototype._createP2PRoom = function (code) {
    var self = this;
    return new Promise(function (resolve, reject) {
      if (typeof global.Peer === 'undefined') {
        reject(new Error('目前無法連線至線上 P2P 服務（可能處於離線模式）。請使用單人模式，或執行 node server.js 進行區網/本機好友連線。'));
        return;
      }
      self.mode = 'p2p';
      var peerId = PEER_PREFIX + code;
      var peer = new global.Peer(peerId);
      self.peer = peer;
      var settled = false;

      var timer = setTimeout(function () {
        if (!settled) {
          settled = true;
          reject(new Error('連線至 PeerJS 逾時，請稍後再試或使用 node server.js。'));
        }
      }, 10000);

      peer.on('open', function (id) {
        clearTimeout(timer);
        self.roomCode = code;
        self.myClientId = id;
        settled = true;
        resolve({ mode: 'p2p', code: code });
      });

      peer.on('connection', function (conn) {
        var cid = conn.peer;
        self.peerConns[cid] = conn;
        conn.on('open', function () {
          if (self.cb.onPeerJoined) self.cb.onPeerJoined(cid);
        });
        conn.on('data', function (data) {
          if (self.cb.onMessage) self.cb.onMessage(cid, data);
        });
        conn.on('close', function () {
          delete self.peerConns[cid];
          if (self.cb.onPeerLeft) self.cb.onPeerLeft(cid);
        });
        conn.on('error', function () {
          delete self.peerConns[cid];
          if (self.cb.onPeerLeft) self.cb.onPeerLeft(cid);
        });
      });

      peer.on('error', function (err) {
        clearTimeout(timer);
        if (!settled) {
          settled = true;
          reject(new Error('建立 P2P 房間失敗：' + (err && err.type ? err.type : err)));
        }
      });
    });
  };

  NetManager.prototype._joinP2PRoom = function (code) {
    var self = this;
    return new Promise(function (resolve, reject) {
      if (typeof global.Peer === 'undefined') {
        reject(new Error('目前無法連線至線上 P2P 服務（可能處於離線模式）。請使用單人模式，或執行 node server.js。'));
        return;
      }
      self.mode = 'p2p';
      var peer = new global.Peer();
      self.peer = peer;
      var settled = false;

      var timer = setTimeout(function () {
        if (!settled) {
          settled = true;
          reject(new Error('加入房間逾時，請確認房號是否正確。'));
        }
      }, 10000);

      peer.on('open', function (id) {
        self.myClientId = id;
        var conn = peer.connect(PEER_PREFIX + code, { reliable: true });
        self.hostConn = conn;
        conn.on('open', function () {
          clearTimeout(timer);
          self.roomCode = code;
          settled = true;
          resolve({ mode: 'p2p', code: code });
        });
        conn.on('data', function (data) {
          if (self.cb.onMessage) self.cb.onMessage('host', data);
        });
        conn.on('close', function () {
          if (self.cb.onDisconnect) self.cb.onDisconnect('與房主連線中斷');
        });
        conn.on('error', function (err) {
          clearTimeout(timer);
          if (!settled) {
            settled = true;
            reject(new Error('無法連線至房主：' + err));
          }
        });
      });

      peer.on('error', function (err) {
        clearTimeout(timer);
        if (!settled) {
          settled = true;
          reject(new Error('加入房間失敗：' + (err && err.type ? err.type : err)));
        }
      });
    });
  };

  NetManager.prototype.sendTo = function (clientId, payload) {
    if (this.mode === 'ws' && this.ws && this.ws.readyState === 1) {
      this.ws.send(JSON.stringify({ type: 'RELAY', to: clientId, payload: payload }));
    } else if (this.mode === 'p2p') {
      var conn = this.peerConns[clientId];
      if (conn && conn.open) conn.send(payload);
    }
  };

  NetManager.prototype.sendToHost = function (payload) {
    if (this.mode === 'ws' && this.ws && this.ws.readyState === 1) {
      this.ws.send(JSON.stringify({ type: 'RELAY', payload: payload }));
    } else if (this.mode === 'p2p' && this.hostConn && this.hostConn.open) {
      this.hostConn.send(payload);
    }
  };

  NetManager.prototype.broadcast = function (payload) {
    if (this.mode === 'ws' && this.ws && this.ws.readyState === 1) {
      this.ws.send(JSON.stringify({ type: 'RELAY', payload: payload }));
    } else if (this.mode === 'p2p') {
      var keys = Object.keys(this.peerConns);
      for (var i = 0; i < keys.length; i++) {
        var c = this.peerConns[keys[i]];
        if (c && c.open) c.send(payload);
      }
    }
  };

  var api = {
    NetManager: NetManager,
    generateRoomCode: generateRoomCode
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  }
  if (typeof global !== 'undefined') {
    global.MJ = global.MJ || {};
    global.MJ.Net = api;
  }
})(typeof window !== 'undefined' ? window : globalThis);
