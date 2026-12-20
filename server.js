'use strict';

var http = require('http');
var fs = require('fs');
var path = require('path');
var crypto = require('crypto');

var PORT = parseInt(process.env.PORT || '3000', 10);
var ROOT = __dirname;
var WS_MAGIC = '258EAFA5-E914-47DA-95CA-C5AB0DC85B11';

var MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon'
};

var rooms = {}; // code -> { hostId, clients: { clientId: socket } }
var clientMeta = new WeakMap(); // socket -> { id, roomCode, isHost }
var nextClientId = 1;

function randomCode() {
  var chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  var out = '';
  for (var i = 0; i < 6; i++) {
    out += chars[Math.floor(Math.random() * chars.length)];
  }
  return out;
}

function sendFrame(socket, text) {
  if (!socket || socket.destroyed || !socket.writable) return;
  var payload = Buffer.from(text, 'utf8');
  var len = payload.length;
  var header;
  if (len < 126) {
    header = Buffer.alloc(2);
    header[0] = 0x81; // FIN + text
    header[1] = len;
  } else if (len < 65536) {
    header = Buffer.alloc(4);
    header[0] = 0x81;
    header[1] = 126;
    header.writeUInt16BE(len, 2);
  } else {
    header = Buffer.alloc(10);
    header[0] = 0x81;
    header[1] = 127;
    header.writeBigUInt64BE(BigInt(len), 2);
  }
  try {
    socket.write(Buffer.concat([header, payload]));
  } catch (e) {
    // ignore broken pipe
  }
}

function sendJson(socket, obj) {
  sendFrame(socket, JSON.stringify(obj));
}

function sendPong(socket, payload) {
  if (!socket || socket.destroyed || !socket.writable) return;
  var len = Math.min(payload.length, 125);
  var header = Buffer.alloc(2);
  header[0] = 0x8a;
  header[1] = len;
  try {
    socket.write(Buffer.concat([header, payload.subarray(0, len)]));
  } catch (e) {
    // ignore
  }
}

function handleMessage(socket, raw) {
  var msg;
  try {
    msg = JSON.parse(raw);
  } catch (e) {
    return;
  }
  var meta = clientMeta.get(socket);
  if (!meta) return;

  if (msg.type === 'CREATE_ROOM') {
    var code = (msg.code && typeof msg.code === 'string' && msg.code.length === 6)
      ? msg.code.toUpperCase()
      : randomCode();
    while (rooms[code]) code = randomCode();
    rooms[code] = { hostId: meta.id, clients: {} };
    rooms[code].clients[meta.id] = socket;
    meta.roomCode = code;
    meta.isHost = true;
    sendJson(socket, { type: 'ROOM_CREATED', code: code, clientId: meta.id });
    return;
  }

  if (msg.type === 'JOIN_ROOM') {
    var rcode = String(msg.code || '').trim().toUpperCase();
    var room = rooms[rcode];
    if (!room) {
      sendJson(socket, { type: 'ROOM_ERROR', error: '找不到此房號：' + rcode });
      return;
    }
    room.clients[meta.id] = socket;
    meta.roomCode = rcode;
    meta.isHost = false;
    sendJson(socket, { type: 'ROOM_JOINED', code: rcode, clientId: meta.id });
    var hostSock = room.clients[room.hostId];
    if (hostSock) {
      sendJson(hostSock, { type: 'PEER_JOINED', clientId: meta.id });
    }
    return;
  }

  if (msg.type === 'RELAY') {
    var r = rooms[meta.roomCode];
    if (!r) return;
    if (msg.to) {
      var target = r.clients[msg.to];
      if (target) {
        sendJson(target, { type: 'RELAY', from: meta.id, payload: msg.payload });
      }
    } else if (meta.isHost) {
      var ids = Object.keys(r.clients);
      for (var i = 0; i < ids.length; i++) {
        if (ids[i] !== meta.id) {
          sendJson(r.clients[ids[i]], { type: 'RELAY', from: meta.id, payload: msg.payload });
        }
      }
    } else {
      var h = r.clients[r.hostId];
      if (h) {
        sendJson(h, { type: 'RELAY', from: meta.id, payload: msg.payload });
      }
    }
  }
}

function handleDisconnect(socket) {
  var meta = clientMeta.get(socket);
  if (!meta || !meta.roomCode) return;
  var room = rooms[meta.roomCode];
  if (!room) return;
  delete room.clients[meta.id];
  if (meta.isHost) {
    var ids = Object.keys(room.clients);
    for (var i = 0; i < ids.length; i++) {
      sendJson(room.clients[ids[i]], { type: 'ROOM_CLOSED', reason: '房主已離線' });
    }
    delete rooms[meta.roomCode];
  } else {
    var hostSock = room.clients[room.hostId];
    if (hostSock) {
      sendJson(hostSock, { type: 'PEER_LEFT', clientId: meta.id });
    }
  }
}

function attachWebSocket(socket) {
  var meta = { id: 'c' + (nextClientId++), roomCode: null, isHost: false };
  clientMeta.set(socket, meta);
  var buffer = Buffer.alloc(0);

  socket.on('data', function (chunk) {
    buffer = Buffer.concat([buffer, chunk]);
    while (buffer.length >= 2) {
      var b0 = buffer[0];
      var b1 = buffer[1];
      var opcode = b0 & 0x0f;
      var masked = (b1 & 0x80) !== 0;
      var payloadLen = b1 & 0x7f;
      var offset = 2;

      if (payloadLen === 126) {
        if (buffer.length < 4) return;
        payloadLen = buffer.readUInt16BE(2);
        offset = 4;
      } else if (payloadLen === 127) {
        if (buffer.length < 10) return;
        payloadLen = Number(buffer.readBigUInt64BE(2));
        offset = 10;
      }

      var maskOffset = offset;
      if (masked) offset += 4;
      if (buffer.length < offset + payloadLen) return;

      var payload = Buffer.from(buffer.subarray(offset, offset + payloadLen));
      if (masked) {
        var mask = buffer.subarray(maskOffset, maskOffset + 4);
        for (var i = 0; i < payload.length; i++) {
          payload[i] ^= mask[i & 3];
        }
      }
      buffer = buffer.subarray(offset + payloadLen);

      if (opcode === 0x08) {
        socket.end();
        return;
      }
      if (opcode === 0x09) {
        sendPong(socket, payload);
        continue;
      }
      if (opcode === 0x01) {
        handleMessage(socket, payload.toString('utf8'));
      }
    }
  });

  socket.on('close', function () { handleDisconnect(socket); });
  socket.on('error', function () { handleDisconnect(socket); });
}

var server = http.createServer(function (req, res) {
  var reqUrl = (req.url || '/').split('?')[0];
  if (reqUrl === '/health') {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ ok: true, mode: 'ws', rooms: Object.keys(rooms).length }));
    return;
  }

  var safePath = path.normalize(reqUrl).replace(/^(\.\.[\/\\])+/, '');
  if (safePath === '/' || safePath === '\\') safePath = '/index.html';
  var filePath = path.join(ROOT, safePath);
  if (!filePath.startsWith(ROOT)) {
    res.writeHead(403);
    res.end('Forbidden');
    return;
  }

  fs.readFile(filePath, function (err, data) {
    if (err) {
      res.writeHead(404);
      res.end('Not found');
      return;
    }
    var ext = path.extname(filePath).toLowerCase();
    res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream' });
    res.end(data);
  });
});

server.on('upgrade', function (req, socket) {
  var reqUrl = (req.url || '').split('?')[0];
  if (reqUrl !== '/ws') {
    socket.destroy();
    return;
  }
  var key = req.headers['sec-websocket-key'];
  if (!key) {
    socket.destroy();
    return;
  }
  var accept = crypto.createHash('sha1').update(key + WS_MAGIC).digest('base64');
  socket.write(
    'HTTP/1.1 101 Switching Protocols\r\n' +
    'Upgrade: websocket\r\n' +
    'Connection: Upgrade\r\n' +
    'Sec-WebSocket-Accept: ' + accept + '\r\n\r\n'
  );
  attachWebSocket(socket);
});

if (require.main === module) {
  server.listen(PORT, '0.0.0.0', function () {
    console.log('Taiwan 16-Tile Mahjong server running at http://localhost:' + PORT);
  });
}

module.exports = { server: server };
