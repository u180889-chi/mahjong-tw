(function (global) {
  'use strict';

  var Tiles = global.MJ.Tiles;
  var Wallet = global.MJ.Wallet;
  var Avatars = global.MJ.Avatars;

  var WIND_TEXT = ['東', '南', '西', '北'];
  var INK = '#1d2226';
  var BLUE = '#15549c';
  var GREEN = '#177245';
  var RED = '#b82124';
  var GOLD = '#c8962e';

  function renderCirclePip(cx, cy, r, color) {
    var inner = (r * 0.42).toFixed(2);
    var dot = (r * 0.17).toFixed(2);
    return (
      '<circle cx="' + cx + '" cy="' + cy + '" r="' + r + '" fill="' + color + '" stroke="#ffffff" stroke-width="0.6"/>' +
      '<circle cx="' + cx + '" cy="' + cy + '" r="' + (r * 0.68).toFixed(2) + '" fill="none" stroke="#fff9eb" stroke-width="1.3"/>' +
      '<circle cx="' + cx + '" cy="' + cy + '" r="' + inner + '" fill="none" stroke="#fff9eb" stroke-width="1.1"/>' +
      '<circle cx="' + cx + '" cy="' + cy + '" r="' + dot + '" fill="#fff9eb"/>'
    );
  }

  function renderPinSvg(rank) {
    var body = '';
    if (rank === 1) {
      // Ornate imperial medallion for 1筒
      var petals = '';
      for (var i = 0; i < 8; i++) {
        var ang = i * 45;
        petals += '<ellipse cx="22" cy="14" rx="3.4" ry="7.2" fill="' + (i % 2 === 0 ? BLUE : GREEN) + '" transform="rotate(' + ang + ' 22 30)"/>';
      }
      body =
        '<circle cx="22" cy="30" r="17.5" fill="none" stroke="' + GOLD + '" stroke-width="2.2"/>' +
        '<circle cx="22" cy="30" r="15.2" fill="' + BLUE + '" fill-opacity="0.1"/>' +
        petals +
        '<circle cx="22" cy="30" r="8.2" fill="' + RED + '" stroke="#fff8e6" stroke-width="1.8"/>' +
        '<circle cx="22" cy="30" r="4.4" fill="none" stroke="' + GOLD + '" stroke-width="1.4"/>' +
        '<circle cx="22" cy="30" r="2.1" fill="#fff8e6"/>';
    } else {
      var layouts = {
        2: [[22, 18, 7.6, GREEN], [22, 42, 7.6, BLUE]],
        3: [[12, 15, 6.6, BLUE], [22, 30, 6.6, RED], [32, 45, 6.6, GREEN]],
        4: [[13, 18, 6.8, BLUE], [31, 18, 6.8, GREEN], [13, 42, 6.8, GREEN], [31, 42, 6.8, BLUE]],
        5: [[12, 15, 6.0, BLUE], [32, 15, 6.0, GREEN], [22, 30, 6.2, RED], [12, 45, 6.0, GREEN], [32, 45, 6.0, BLUE]],
        6: [[13, 14, 5.9, GREEN], [31, 14, 5.9, GREEN], [13, 30, 5.9, RED], [31, 30, 5.9, RED], [13, 46, 5.9, RED], [31, 46, 5.9, RED]],
        7: [[11, 13, 5.0, GREEN], [22, 16, 5.0, GREEN], [33, 19, 5.0, GREEN], [13, 33, 5.3, RED], [31, 33, 5.3, RED], [13, 47, 5.3, RED], [31, 47, 5.3, RED]],
        8: [[14, 11.5, 5.0, BLUE], [30, 11.5, 5.0, BLUE], [14, 24, 5.0, BLUE], [30, 24, 5.0, BLUE], [14, 36.5, 5.0, BLUE], [30, 36.5, 5.0, BLUE], [14, 49, 5.0, BLUE], [30, 49, 5.0, BLUE]],
        9: [
          [11, 14, 5.0, BLUE], [22, 14, 5.0, BLUE], [33, 14, 5.0, BLUE],
          [11, 30, 5.0, RED], [22, 30, 5.0, RED], [33, 30, 5.0, RED],
          [11, 46, 5.0, GREEN], [22, 46, 5.0, GREEN], [33, 46, 5.0, GREEN]
        ]
      };
      var pts = layouts[rank] || [];
      for (var j = 0; j < pts.length; j++) {
        body += renderCirclePip(pts[j][0], pts[j][1], pts[j][2], pts[j][3]);
      }
    }
    return '<svg class="tile-svg" viewBox="0 0 44 60" aria-hidden="true">' + body + '</svg>';
  }

  function renderBambooStick(cx, cy, h, color, tilt) {
    var w = h > 22 ? 6.2 : 5.4;
    var x = cx - w / 2;
    var y = cy - h / 2;
    var rx = w / 2;
    var tf = tilt ? ' transform="rotate(' + tilt + ' ' + cx + ' ' + cy + ')"' : '';
    return (
      '<g' + tf + '>' +
        '<rect x="' + x.toFixed(1) + '" y="' + y.toFixed(1) + '" width="' + w + '" height="' + h + '" rx="' + rx + '" fill="' + color + '"/>' +
        '<line x1="' + (x - 1).toFixed(1) + '" y1="' + cy.toFixed(1) + '" x2="' + (x + w + 1).toFixed(1) + '" y2="' + cy.toFixed(1) + '" stroke="#fffaf0" stroke-width="1.6"/>' +
        '<line x1="' + cx.toFixed(1) + '" y1="' + (y + 2.2).toFixed(1) + '" x2="' + cx.toFixed(1) + '" y2="' + (cy - 2).toFixed(1) + '" stroke="#ffffff" stroke-opacity="0.45" stroke-width="1.1"/>' +
        '<line x1="' + cx.toFixed(1) + '" y1="' + (cy + 2).toFixed(1) + '" x2="' + cx.toFixed(1) + '" y2="' + (y + h - 2.2).toFixed(1) + '" stroke="#ffffff" stroke-opacity="0.45" stroke-width="1.1"/>' +
      '</g>'
    );
  }

  function renderSouSvg(rank) {
    var body = '';
    if (rank === 1) {
      // Stylized jade-and-gold sparrow/peacock emblem for 1條
      body =
        '<ellipse cx="22" cy="30" rx="15" ry="20" fill="none" stroke="' + GOLD + '" stroke-width="1.4" stroke-dasharray="2.5 2"/>' +
        '<path d="M22 10 C28 16, 30 24, 24 31 L22 50 L20 31 C14 24, 16 16, 22 10 Z" fill="' + GREEN + '"/>' +
        '<path d="M22 25 C11 22, 9 32, 18 37 C17 31, 19 28, 22 25 Z" fill="#218c54"/>' +
        '<path d="M22 25 C33 22, 35 32, 26 37 C27 31, 25 28, 22 25 Z" fill="#218c54"/>' +
        '<path d="M22 11 C25 13, 27 17, 22 20 C17 17, 19 13, 22 11 Z" fill="' + RED + '"/>' +
        '<circle cx="22" cy="14" r="1.4" fill="#fff8e6"/>' +
        '<path d="M22 39 L15 47 L22 44 L29 47 Z" fill="' + GOLD + '"/>';
    } else {
      var layouts = {
        2: [[22, 17, 20, GREEN, 0], [22, 43, 20, GREEN, 0]],
        3: [[22, 17, 18, BLUE, 0], [13, 42, 18, GREEN, 0], [31, 42, 18, GREEN, 0]],
        4: [[14, 18, 18, BLUE, 0], [30, 18, 18, GREEN, 0], [14, 42, 18, GREEN, 0], [30, 42, 18, BLUE, 0]],
        5: [[12, 17, 17, GREEN, 0], [32, 17, 17, BLUE, 0], [22, 30, 17, RED, 0], [12, 43, 17, BLUE, 0], [32, 43, 17, GREEN, 0]],
        6: [[12, 18, 19, GREEN, 0], [22, 18, 19, GREEN, 0], [32, 18, 19, GREEN, 0], [12, 42, 19, GREEN, 0], [22, 42, 19, GREEN, 0], [32, 42, 19, GREEN, 0]],
        7: [[22, 12.5, 13.5, RED, 0], [12, 30.5, 14, GREEN, 0], [22, 30.5, 14, BLUE, 0], [32, 30.5, 14, GREEN, 0], [12, 47.5, 14, GREEN, 0], [22, 47.5, 14, BLUE, 0], [32, 47.5, 14, GREEN, 0]],
        8: [[13, 16, 15, GREEN, 0], [31, 16, 15, GREEN, 0], [17, 22, 13, GREEN, -35], [27, 22, 13, GREEN, 35], [13, 44, 15, BLUE, 0], [31, 44, 15, BLUE, 0], [17, 38, 13, BLUE, 35], [27, 38, 13, BLUE, -35]],
        9: [[12, 12.5, 13.5, RED, 0], [22, 12.5, 13.5, BLUE, 0], [32, 12.5, 13.5, GREEN, 0], [12, 30, 13.5, RED, 0], [22, 30, 13.5, BLUE, 0], [32, 30, 13.5, GREEN, 0], [12, 47.5, 13.5, RED, 0], [22, 47.5, 13.5, BLUE, 0], [32, 47.5, 13.5, GREEN, 0]]
      };
      var sticks = layouts[rank] || [];
      for (var i = 0; i < sticks.length; i++) {
        body += renderBambooStick(sticks[i][0], sticks[i][1], sticks[i][2], sticks[i][3], sticks[i][4]);
      }
    }
    return '<svg class="tile-svg" viewBox="0 0 44 60" aria-hidden="true">' + body + '</svg>';
  }

  function createTileEl(id, sizeClass, extraClass) {
    var m = Tiles.tileMeta(id);
    var el = document.createElement('div');
    var cls = 'tile ' + sizeClass;

    if (m.suit === 'm') cls += ' tile-m';
    else if (m.suit === 'p') cls += ' tile-p';
    else if (m.suit === 's') cls += ' tile-s';
    else if (m.subSuit === 'wind') cls += ' tile-wind';
    else if (m.subSuit === 'dragon') cls += ' tile-dragon-' + m.code;
    else if (m.suit === 'f') cls += ' tile-flower-' + m.flowerGroup;

    if (extraClass) cls += ' ' + extraClass;
    el.className = cls;
    el.title = m.label;

    if (m.suit === 'p') {
      el.innerHTML = renderPinSvg(m.rank);
    } else if (m.suit === 's') {
      el.innerHTML = renderSouSvg(m.rank);
    } else if (m.suit === 'm') {
      var top = document.createElement('span');
      top.className = 'tile-top tile-wan-num';
      top.textContent = m.top;
      var bot = document.createElement('span');
      bot.className = 'tile-bottom tile-wan-char';
      bot.textContent = m.bottom;
      el.appendChild(top);
      el.appendChild(bot);
    } else if (m.subSuit === 'dragon' && m.code === 'z7') {
      // Ornate blue notched porcelain frame for 白板
      el.innerHTML =
        '<svg class="tile-svg" viewBox="0 0 44 60" aria-hidden="true">' +
          '<rect x="7" y="9" width="30" height="42" rx="3" fill="none" stroke="' + BLUE + '" stroke-width="2.6"/>' +
          '<rect x="11" y="13" width="22" height="34" rx="1.5" fill="none" stroke="' + BLUE + '" stroke-width="1.2" stroke-dasharray="4 2.5"/>' +
          '<circle cx="10" cy="12" r="1.4" fill="' + BLUE + '"/>' +
          '<circle cx="34" cy="12" r="1.4" fill="' + BLUE + '"/>' +
          '<circle cx="10" cy="48" r="1.4" fill="' + BLUE + '"/>' +
          '<circle cx="34" cy="48" r="1.4" fill="' + BLUE + '"/>' +
        '</svg>';
    } else if (m.suit === 'z') {
      var single = document.createElement('span');
      single.className = 'tile-single';
      single.textContent = m.top;
      el.appendChild(single);
    } else {
      var fTop = document.createElement('span');
      fTop.className = 'tile-top';
      fTop.textContent = m.top;
      var fBot = document.createElement('span');
      fBot.className = 'tile-bottom tile-flower-idx';
      fBot.textContent = m.bottom;
      el.appendChild(fTop);
      el.appendChild(fBot);
    }

    return el;
  }

  function createBackEl(type) {
    var el = document.createElement('div');
    el.className = 'tile ' + type;
    return el;
  }

  function createMeldEl(meld, sizeClass) {
    var group = document.createElement('div');
    group.className = 'meld-group';
    var tiles = meld.tiles || [];
    for (var i = 0; i < tiles.length; i++) {
      if (meld.hidden && (i === 1 || i === 2)) {
        group.appendChild(createBackEl('tile-back-meld'));
      } else if (meld.hidden && sizeClass !== 'tile-mini') {
        group.appendChild(createBackEl('tile-back-meld'));
      } else {
        group.appendChild(createTileEl(tiles[i], sizeClass || 'tile-meld'));
      }
    }
    return group;
  }

  function renderBadge(container, seat, isTurn, isDealer, lianZhuang, deltaFloat) {
    container.innerHTML = '';
    container.classList.toggle('active-turn', !!isTurn);

    if (Avatars && seat.avatar) {
      var avWrap = document.createElement('span');
      avWrap.innerHTML = Avatars.renderAvatarHtml(seat.avatar, 'avatar-sm');
      if (avWrap.firstChild) container.appendChild(avWrap.firstChild);
    }

    var wind = document.createElement('span');
    wind.className = 'wind-tag';
    wind.textContent = WIND_TEXT[seat.seatWind % 4];
    container.appendChild(wind);

    if (isDealer) {
      var d = document.createElement('span');
      d.className = 'dealer-tag';
      d.textContent = lianZhuang > 0 ? '莊' + lianZhuang : '莊';
      container.appendChild(d);
    }

    var name = document.createElement('span');
    name.className = 'seat-name';
    name.textContent = seat.name;
    container.appendChild(name);

    if (seat.avatar && seat.avatar.title) {
      var titleEl = document.createElement('span');
      titleEl.className = 'title-tag';
      titleEl.textContent = seat.avatar.title;
      container.appendChild(titleEl);
    }

    if (seat.isBot) {
      var ai = document.createElement('span');
      ai.className = 'ai-tag';
      ai.textContent = 'AI';
      container.appendChild(ai);
    }

    var coins = document.createElement('span');
    coins.className = 'seat-coins';
    coins.innerHTML = '<span class="coin-dot" aria-hidden="true">金</span>' + Wallet.formatCoins(seat.coins);
    container.appendChild(coins);

    if (typeof deltaFloat === 'number' && deltaFloat !== 0) {
      var fl = document.createElement('div');
      fl.className = 'coin-delta-float ' + (deltaFloat > 0 ? 'pos' : 'neg');
      fl.textContent = Wallet.formatCoins(deltaFloat, true);
      container.appendChild(fl);
    }
  }

  function renderTable(state, opts) {
    opts = opts || {};
    var viewer = state.viewerSeat || 0;
    var selectedIdx = typeof opts.selectedIdx === 'number' ? opts.selectedIdx : -1;
    var onTileClick = opts.onTileClick;
    var onTileDblClick = opts.onTileDblClick;
    var showDelta = !!opts.showDelta;
    var deltaMap = showDelta && state.lastResult ? state.lastResult.payouts : null;

    // Compass & directional turn indicators
    document.getElementById('compass-round').textContent = WIND_TEXT[state.roundWind % 4] + '風圈 · 第' + state.roundNumber + '局';
    var dealerName = state.seats[state.dealerSeat] ? state.seats[state.dealerSeat].name : '-';
    document.getElementById('compass-dealer').textContent = '莊:' + dealerName.slice(0, 4);
    document.getElementById('compass-wall').textContent = '餘 ' + state.wallRemaining + ' 張';
    var turnSeatObj = state.seats[state.turnSeat];
    document.getElementById('compass-turn').textContent = state.phase === 'ROUND_OVER'
      ? '本局結束'
      : state.waitingForClaim
        ? '等待吃/碰/槓/胡'
        : '輪到：' + (turnSeatObj ? turnSeatObj.name : '-');
    document.getElementById('compass-stake').textContent =
      state.stakeName + ' ' + Wallet.formatCoins(state.baseCoins) + '/' + Wallet.formatCoins(state.fanCoins);

    var relTurn = (state.turnSeat - viewer + 4) % 4;
    for (var di = 0; di < 4; di++) {
      var dirEl = document.getElementById('dir-' + di);
      if (dirEl) {
        dirEl.classList.toggle('lit', state.phase === 'PLAYING' && di === relTurn);
      }
    }

    // 4 seats relative to viewer
    for (var rel = 0; rel < 4; rel++) {
      var absSeat = (viewer + rel) % 4;
      var seat = state.seats[absSeat];
      var isTurn = state.phase === 'PLAYING' && state.turnSeat === absSeat;
      var isDealer = state.dealerSeat === absSeat;
      var dFloat = deltaMap ? deltaMap[absSeat] : 0;

      renderBadge(document.getElementById('badge-' + rel), seat, isTurn, isDealer, state.lianZhuang, dFloat);

      // Flowers
      var flowerEl = document.getElementById('flowers-' + rel);
      flowerEl.innerHTML = '';
      for (var f = 0; f < seat.flowers.length; f++) {
        flowerEl.appendChild(createTileEl(seat.flowers[f], 'tile-flower'));
      }

      // Melds
      var meldEl = document.getElementById('melds-' + rel);
      meldEl.innerHTML = '';
      for (var m = 0; m < seat.melds.length; m++) {
        meldEl.appendChild(createMeldEl(seat.melds[m], 'tile-meld'));
      }

      // Discards
      var discEl = document.getElementById('discards-' + rel);
      discEl.innerHTML = '';
      for (var d = 0; d < seat.discards.length; d++) {
        var isLast = state.lastDiscard && state.lastDiscard.seat === absSeat && d === seat.discards.length - 1;
        discEl.appendChild(createTileEl(seat.discards[d], 'tile-discard', isLast ? 'last-discard' : ''));
      }

      // Hand
      var handEl = document.getElementById('hand-' + rel);
      handEl.innerHTML = '';
      if (rel === 0) {
        var myTurnDiscard = state.phase === 'PLAYING' && state.subPhase === 'WAIT_DISCARD' && state.turnSeat === viewer;
        handEl.classList.toggle('my-turn-glow', !!myTurnDiscard);
        var hand = seat.hand || [];
        var drawnMarked = false;
        var drawTile = state.lastDrawTile;
        var ordered = [];
        for (var i = 0; i < hand.length; i++) {
          ordered.push({ tile: hand[i], origIdx: i, isDrawn: false });
        }
        if (myTurnDiscard && drawTile !== null) {
          for (var j = ordered.length - 1; j >= 0; j--) {
            if (ordered[j].tile === drawTile) {
              var picked = ordered.splice(j, 1)[0];
              picked.isDrawn = true;
              ordered.push(picked);
              drawnMarked = true;
              break;
            }
          }
        }

        // Count own hand for accurate remaining live wait counts
        var myCounts = new Array(34);
        for (var mc = 0; mc < 34; mc++) myCounts[mc] = 0;
        for (var mh = 0; mh < hand.length; mh++) {
          if (hand[mh] >= 0 && hand[mh] < 34) myCounts[hand[mh]]++;
        }
        var visCounts = state.visibleCounts || [];

        for (var h = 0; h < ordered.length; h++) {
          var item = ordered[h];
          var extra = '';
          if (h === selectedIdx) extra += ' selected';
          if (item.isDrawn && drawnMarked) extra += ' drawn-gap';
          if (!myTurnDiscard) extra += ' disabled';

          var tEl = createTileEl(item.tile, 'tile-hand', extra);
          var tileWaits = (myTurnDiscard && state.tingMap && state.tingMap[item.tile]) ? state.tingMap[item.tile] : null;
          if (tileWaits) {
            var dot = document.createElement('span');
            dot.className = 'tile-ting-dot';
            dot.textContent = '聽';
            tEl.appendChild(dot);

            (function (elRef, waitsArr) {
              elRef.addEventListener('mouseenter', function () {
                showTingTooltip(elRef, waitsArr, myCounts, visCounts);
              });
              elRef.addEventListener('mouseleave', hideTingTooltip);
            })(tEl, tileWaits);
          }

          (function (visualIdx, tileId) {
            tEl.addEventListener('click', function () {
              hideTingTooltip();
              if (myTurnDiscard && onTileClick) onTileClick(visualIdx, tileId);
            });
            tEl.addEventListener('dblclick', function () {
              hideTingTooltip();
              if (myTurnDiscard && onTileDblClick) onTileDblClick(visualIdx, tileId);
            });
          })(h, item.tile);

          handEl.appendChild(tEl);
        }
      } else {
        if (seat.hand && state.phase === 'ROUND_OVER') {
          for (var oh = 0; oh < seat.hand.length; oh++) {
            handEl.appendChild(createTileEl(seat.hand[oh], 'tile-mini'));
          }
        } else {
          var backClass = (rel === 2) ? 'tile-back-h' : 'tile-back-v';
          for (var bc = 0; bc < seat.handCount; bc++) {
            handEl.appendChild(createBackEl(backClass));
          }
        }
      }
    }

    // Ting Bar
    var tingBar = document.getElementById('ting-bar');
    var waits = [];
    if (state.phase === 'PLAYING') {
      if (state.subPhase === 'WAIT_DISCARD' && state.turnSeat === viewer && selectedIdx >= 0) {
        var handSelf = state.seats[viewer].hand || [];
        var selEl = document.querySelectorAll('#hand-0 .tile-hand')[selectedIdx];
        if (selEl && selEl.title) {
          for (var tk in state.tingMap) {
            if (Object.prototype.hasOwnProperty.call(state.tingMap, tk)) {
              if (Tiles.tileMeta(parseInt(tk, 10)).label === selEl.title) {
                waits = state.tingMap[tk];
                break;
              }
            }
          }
        } else if (handSelf.length > 0 && state.tingMap[handSelf[0]]) {
          waits = state.tingMap[handSelf[0]];
        }
      } else if (state.currentWaits && state.currentWaits.length > 0) {
        waits = state.currentWaits;
      }
    }

    if (waits.length > 0) {
      tingBar.classList.remove('hidden');
      tingBar.innerHTML = '<span>聽牌：</span>';
      for (var w = 0; w < waits.length; w++) {
        tingBar.appendChild(createTileEl(waits[w], 'tile-mini'));
      }
    } else {
      tingBar.classList.add('hidden');
      tingBar.innerHTML = '';
    }
  }

  function renderActionBar(state, handlers) {
    var bar = document.getElementById('action-bar');
    var chiPicker = document.getElementById('chi-picker');
    bar.innerHTML = '';
    chiPicker.innerHTML = '';
    chiPicker.classList.add('hidden');

    var buttons = [];
    var sa = state.selfActions || {};

    if (sa.canZiMo) {
      buttons.push({ label: '自摸', cls: 'act-btn-hu', fn: handlers.onZiMo });
    }
    if (sa.anGang && sa.anGang.length > 0) {
      sa.anGang.forEach(function (t) {
        buttons.push({
          label: '暗槓 ' + Tiles.tileMeta(t).label,
          cls: 'act-btn-gang',
          fn: function () { handlers.onAnGang(t); }
        });
      });
    }
    if (sa.buGang && sa.buGang.length > 0) {
      sa.buGang.forEach(function (t) {
        buttons.push({
          label: '加槓 ' + Tiles.tileMeta(t).label,
          cls: 'act-btn-gang',
          fn: function () { handlers.onBuGang(t); }
        });
      });
    }

    var opts = state.claimOptions;
    if (opts && opts.length > 0) {
      var hasHu = opts.find(function (o) { return o.type === 'hu'; });
      var hasGang = opts.find(function (o) { return o.type === 'minggang'; });
      var hasPeng = opts.find(function (o) { return o.type === 'peng'; });
      var chis = opts.filter(function (o) { return o.type === 'chi'; });

      if (hasHu) {
        buttons.push({ label: '胡！', cls: 'act-btn-hu', fn: function () { handlers.onClaim(hasHu); } });
      }
      if (hasGang) {
        buttons.push({ label: '槓', cls: 'act-btn-gang', fn: function () { handlers.onClaim(hasGang); } });
      }
      if (hasPeng) {
        buttons.push({ label: '碰', cls: 'act-btn-peng', fn: function () { handlers.onClaim(hasPeng); } });
      }
      if (chis.length === 1) {
        buttons.push({ label: '吃', cls: 'act-btn-chi', fn: function () { handlers.onClaim(chis[0]); } });
      } else if (chis.length > 1) {
        buttons.push({
          label: '吃 (' + chis.length + ')',
          cls: 'act-btn-chi',
          fn: function () {
            chiPicker.innerHTML = '<span style="font-size:12px;color:#f3d27c;font-weight:700;">選擇吃牌：</span>';
            chis.forEach(function (co) {
              var cb = document.createElement('button');
              cb.className = 'chi-combo-btn';
              cb.type = 'button';
              var all = [co.tiles[0], co.tiles[1], co.tile].sort(function (a, b) { return a - b; });
              all.forEach(function (tid) { cb.appendChild(createTileEl(tid, 'tile-mini')); });
              cb.addEventListener('click', function () { handlers.onClaim(co); });
              chiPicker.appendChild(cb);
            });
            chiPicker.classList.remove('hidden');
          }
        });
      }
      buttons.push({ label: '過', cls: 'act-btn-pass', fn: function () { handlers.onClaim({ type: 'pass' }); } });
    }

    if (buttons.length === 0) {
      bar.classList.add('hidden');
      return;
    }

    bar.classList.remove('hidden');
    buttons.forEach(function (b) {
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'act-btn ' + b.cls;
      btn.textContent = b.label;
      btn.addEventListener('click', b.fn);
      bar.appendChild(btn);
    });
  }

  function renderResult(state, isHost) {
    var res = state.lastResult;
    if (!res) return;

    var title = document.getElementById('result-title');
    var sub = document.getElementById('result-subtitle');
    var handArea = document.getElementById('result-hand-area');
    var fansEl = document.getElementById('result-fans');
    var tbody = document.getElementById('payout-tbody');

    handArea.innerHTML = '';
    fansEl.innerHTML = '';
    tbody.innerHTML = '';

    if (res.type === 'draw') {
      title.textContent = '流局（臭莊）';
      sub.textContent = '牌牆已摸盡，莊家連莊，本局無人輸贏金幣。';
    } else {
      title.textContent = res.isZiMo ? res.winnerName + ' 自摸！' : res.winnerName + ' 胡牌！';
      sub.textContent = (res.isZiMo ? '三家各付' : '放槍者：' + res.loserName) +
        ' · 共 ' + res.totalFan + ' 台 · 底 ' + Wallet.formatCoins(res.baseCoins) + ' / 台 ' + Wallet.formatCoins(res.fanCoins);

      var wSeat = state.seats[res.winnerSeat];
      if (wSeat && wSeat.hand) {
        var displayHand = wSeat.hand.slice();
        displayHand.forEach(function (tid) {
          handArea.appendChild(createTileEl(tid, 'tile-mini'));
        });
        if (!res.isZiMo && res.winTile >= 0) {
          var sep = document.createElement('div');
          sep.className = 'result-hand-sep';
          handArea.appendChild(sep);
          handArea.appendChild(createTileEl(res.winTile, 'tile-mini', 'last-discard'));
        }
        if (wSeat.melds.length > 0) {
          var sep2 = document.createElement('div');
          sep2.className = 'result-hand-sep';
          handArea.appendChild(sep2);
          wSeat.melds.forEach(function (m) {
            handArea.appendChild(createMeldEl(m, 'tile-mini'));
          });
        }
        if (wSeat.flowers.length > 0) {
          var sep3 = document.createElement('div');
          sep3.className = 'result-hand-sep';
          handArea.appendChild(sep3);
          wSeat.flowers.forEach(function (fl) {
            handArea.appendChild(createTileEl(fl, 'tile-flower'));
          });
        }
      }

      res.items.forEach(function (it) {
        var chip = document.createElement('span');
        chip.className = 'fan-chip';
        chip.textContent = it.name + ' +' + it.fan + '台';
        fansEl.appendChild(chip);
      });
    }

    for (var s = 0; s < 4; s++) {
      var st = state.seats[s];
      var delta = res.payouts[s] || 0;
      var roleTag = s === res.winnerSeat ? (res.isZiMo ? '自摸贏家' : '胡牌贏家')
        : s === res.loserSeat ? '放槍'
        : s === res.dealerSeat ? '莊家'
        : (st.isBot ? 'AI' : '貴賓');
      var tr = document.createElement('tr');
      var dClass = delta > 0 ? 'delta-pos' : delta < 0 ? 'delta-neg' : 'delta-zero';
      var avHtml = (Avatars && st.avatar) ? Avatars.renderAvatarHtml(st.avatar, 'avatar-xs') : '';
      tr.innerHTML =
        '<td><span class="payout-player-cell">' + avHtml + '<span>' + st.name + (s === state.viewerSeat ? ' (你)' : '') + '</span></span></td>' +
        '<td>' + roleTag + '</td>' +
        '<td class="num ' + dClass + '">' + Wallet.formatCoins(delta, true) + '</td>' +
        '<td class="num">' + Wallet.formatCoins(res.updatedCoins[s]) + '</td>';
      tbody.appendChild(tr);
    }

    var reliefBtn = document.getElementById('btn-relief-result');
    reliefBtn.classList.toggle('hidden', !Wallet.canClaimRelief());

    document.getElementById('btn-next-round').classList.toggle('hidden', !isHost);
    document.getElementById('result-wait-host').classList.toggle('hidden', !!isHost);
    document.getElementById('result-overlay').classList.remove('hidden');
  }

  var fxTimer = null;

  function playWinEffect(effectId, winnerName, isZiMo) {
    var layer = document.getElementById('win-fx-layer');
    if (!layer) return;
    clearTimeout(fxTimer);
    layer.innerHTML = '';
    layer.classList.remove('hidden');

    var banner = document.createElement('div');
    banner.className = 'fx-banner';
    var label = (winnerName ? winnerName + ' ' : '') + (isZiMo ? '自摸大吉！' : '胡牌！');
    banner.textContent = effectId === 'dragon-roar' ? '🐉 ' + label : effectId === 'fireworks' ? '🎆 ' + label : effectId === 'gold-rain' ? '🪙 ' + label : label;
    layer.appendChild(banner);

    if (effectId === 'gold-rain' || effectId === 'dragon-roar') {
      var coinCount = effectId === 'dragon-roar' ? 28 : 34;
      for (var i = 0; i < coinCount; i++) {
        var c = document.createElement('div');
        c.className = 'fx-coin';
        c.textContent = '金';
        c.style.left = Math.round(Math.random() * 96) + '%';
        c.style.animationDuration = (1.3 + Math.random() * 1.1).toFixed(2) + 's';
        c.style.animationDelay = (Math.random() * 0.6).toFixed(2) + 's';
        layer.appendChild(c);
      }
    }

    if (effectId === 'fireworks' || effectId === 'dragon-roar') {
      var colors = ['#ffe066', '#ff8787', '#74c0fc', '#63e6be', '#fcc419'];
      var centers = effectId === 'dragon-roar' ? [[50, 48]] : [[25, 32], [75, 30], [50, 42]];
      centers.forEach(function (pt, ci) {
        for (var j = 0; j < 18; j++) {
          var s = document.createElement('div');
          s.className = 'fx-spark';
          var ang = (Math.PI * 2 * j) / 18;
          var dist = 90 + Math.random() * 110;
          s.style.left = pt[0] + '%';
          s.style.top = pt[1] + '%';
          s.style.background = colors[(j + ci) % colors.length];
          s.style.setProperty('--dx', Math.round(Math.cos(ang) * dist) + 'px');
          s.style.setProperty('--dy', Math.round(Math.sin(ang) * dist) + 'px');
          s.style.animationDelay = (ci * 0.22) + 's';
          layer.appendChild(s);
        }
      });
    }

    if (effectId === 'dragon-roar') {
      var r1 = document.createElement('div');
      r1.className = 'fx-ring';
      layer.appendChild(r1);
      var r2 = document.createElement('div');
      r2.className = 'fx-ring';
      r2.style.animationDelay = '0.32s';
      layer.appendChild(r2);
    }

    fxTimer = setTimeout(function () {
      layer.classList.add('hidden');
      layer.innerHTML = '';
    }, 2500);
  }

  function showTingTooltip(anchorEl, waitsArr, myCounts, visCounts) {
    var tip = document.getElementById('ting-tooltip');
    if (!tip || !waitsArr || waitsArr.length === 0) return;
    tip.innerHTML = '';
    var head = document.createElement('div');
    head.className = 'ting-tooltip-head';
    head.textContent = '打出此張可聽牌：';
    tip.appendChild(head);

    var row = document.createElement('div');
    row.className = 'ting-tooltip-row';
    waitsArr.forEach(function (wt) {
      var chip = document.createElement('div');
      chip.className = 'ting-wait-chip';
      chip.appendChild(createTileEl(wt, 'tile-mini'));
      var rem = Math.max(0, 4 - (myCounts[wt] || 0) - (visCounts[wt] || 0));
      var span = document.createElement('span');
      span.textContent = '餘 ' + rem + ' 張';
      chip.appendChild(span);
      row.appendChild(chip);
    });
    tip.appendChild(row);
    tip.classList.remove('hidden');

    var rect = anchorEl.getBoundingClientRect();
    var tipRect = tip.getBoundingClientRect();
    var left = Math.max(8, Math.min(window.innerWidth - tipRect.width - 8, rect.left + rect.width / 2 - tipRect.width / 2));
    var top = Math.max(54, rect.top - tipRect.height - 14);
    tip.style.left = left + 'px';
    tip.style.top = top + 'px';
  }

  function hideTingTooltip() {
    var tip = document.getElementById('ting-tooltip');
    if (tip) tip.classList.add('hidden');
  }

  function showActionStamp(relSeat, text, isHu) {
    var layer = document.getElementById('action-stamp-layer');
    if (!layer) return;
    var el = document.createElement('div');
    el.className = 'callig-stamp stamp-' + (relSeat % 4) + (isHu ? ' hu' : '');
    el.textContent = text;
    layer.appendChild(el);
    setTimeout(function () {
      if (el.parentNode) el.parentNode.removeChild(el);
    }, 1200);
  }

  function showAiBubble(relSeat, text) {
    var badge = document.getElementById('badge-' + (relSeat % 4));
    if (!badge || !text) return;
    var old = badge.querySelector('.ai-bubble');
    if (old) old.remove();
    var b = document.createElement('div');
    b.className = 'ai-bubble';
    b.textContent = text;
    badge.appendChild(b);
    setTimeout(function () {
      if (b.parentNode) b.parentNode.removeChild(b);
    }, 2650);
  }

  function playPropFlight(fromRel, toRel, emoji) {
    var layer = document.getElementById('prop-fx-layer');
    var fromEl = document.getElementById('badge-' + (fromRel % 4));
    var toEl = document.getElementById('badge-' + (toRel % 4));
    if (!layer || !fromEl || !toEl) return;

    var fr = fromEl.getBoundingClientRect();
    var tr = toEl.getBoundingClientRect();
    var sx = fr.left + fr.width / 2;
    var sy = fr.top + fr.height / 2;
    var ex = tr.left + tr.width / 2;
    var ey = tr.top + tr.height / 2;

    var p = document.createElement('div');
    p.className = 'flying-prop';
    p.textContent = emoji;
    p.style.left = sx + 'px';
    p.style.top = sy + 'px';
    layer.appendChild(p);

    requestAnimationFrame(function () {
      requestAnimationFrame(function () {
        p.style.left = ex + 'px';
        p.style.top = ey + 'px';
        p.style.transform = 'translate(-50%, -50%) rotate(360deg) scale(1.15)';
      });
    });

    setTimeout(function () {
      if (p.parentNode) p.parentNode.removeChild(p);
      var imp = document.createElement('div');
      imp.className = 'prop-impact';
      imp.textContent = emoji;
      imp.style.left = ex + 'px';
      imp.style.top = ey + 'px';
      layer.appendChild(imp);
      setTimeout(function () {
        if (imp.parentNode) imp.parentNode.removeChild(imp);
      }, 720);
    }, 560);
  }

  var api = {
    createTileEl: createTileEl,
    renderTable: renderTable,
    renderActionBar: renderActionBar,
    renderResult: renderResult,
    playWinEffect: playWinEffect,
    showActionStamp: showActionStamp,
    showAiBubble: showAiBubble,
    playPropFlight: playPropFlight,
    hideTingTooltip: hideTingTooltip
  };

  global.MJ = global.MJ || {};
  global.MJ.UI = api;
})(window);
