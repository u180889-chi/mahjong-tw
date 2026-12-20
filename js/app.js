(function () {
  'use strict';

  var Engine = window.MJ.Engine.MahjongEngine;
  var Wallet = window.MJ.Wallet;
  var Shop = window.MJ.Shop;
  var Avatars = window.MJ.Avatars;
  var NetManager = window.MJ.Net.NetManager;
  var UI = window.MJ.UI;

  var BOT_NAMES = ['阿明 (AI)', '小美 (AI)', '老王 (AI)', '大雄 (AI)'];

  var TABLE_PROPS = [
    { id: 'tomato', emoji: '🍅', name: '番茄', cost: 50, reply: ['喂！別砸我啦！', '這顆很甜喔？', '可惡記住了！'] },
    { id: 'egg', emoji: '🥚', name: '雞蛋', cost: 50, reply: ['差點變荷包蛋！', '這手氣不靠譜啦！', '下次輪到我砸你！'] },
    { id: 'slipper', emoji: '🩴', name: '拖鞋', cost: 50, reply: ['哎呀！好痛！', '藍白拖飛來啦！', '再丟我就要放槍了喔！'] },
    { id: 'rose', emoji: '🌹', name: '玫瑰', cost: 50, reply: ['謝謝老闆～', '好浪漫喔！', '給你一個飛吻！'] },
    { id: 'cheers', emoji: '🍻', name: '乾杯', cost: 50, reply: ['乾杯！再戰三圈！', '爽啦！', '喝完繼續胡！'] },
    { id: 'cash', emoji: '💵', name: '撒鈔', cost: 100, reply: ['老闆大氣！！', '感謝乾爹贊助！', '手氣立刻旺起來！'] }
  ];

  var AI_LINES = {
    peng: ['這張剛好！', '先收下啦！', '謝啦～', '不好意思碰一下！'],
    chi: ['順手吃一張！', '快聽牌囉～', '謝啦上家！'],
    gang: ['開槓補財庫！', '槓上開花預備備！', '發財啦～'],
    hu: ['承讓啦各位！', '這把賺飽飽！', '牌神站在我這邊！'],
    loser: ['居然放槍了…', '這張你居然聽這張！', '太狠了吧…'],
    taunt: ['這張你敢打？', '小心放槍喔～', '我快聽牌了，怕了吧！', '這局金幣歸我啦！', '差一點就自摸了！']
  };

  // Sound Synthesizer (Web Audio API)
  var soundEnabled = true;
  var audioCtx = null;

  function playTone(freq, dur, type, vol) {
    if (!soundEnabled) return;
    try {
      if (!audioCtx) {
        var AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return;
        audioCtx = new AC();
      }
      if (audioCtx.state === 'suspended') audioCtx.resume();
      var osc = audioCtx.createOscillator();
      var gain = audioCtx.createGain();
      osc.type = type || 'triangle';
      osc.frequency.setValueAtTime(freq, audioCtx.currentTime);
      gain.gain.setValueAtTime(vol || 0.12, audioCtx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + dur);
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start();
      osc.stop(audioCtx.currentTime + dur);
    } catch (e) {}
  }

  function sfxDiscard() { playTone(520, 0.055, 'triangle', 0.16); setTimeout(function () { playTone(320, 0.04, 'sine', 0.08); }, 18); }
  function sfxDraw() { playTone(380, 0.04, 'sine', 0.06); }
  function sfxAction() { playTone(660, 0.09, 'triangle', 0.15); setTimeout(function () { playTone(880, 0.12, 'triangle', 0.12); }, 65); }
  function sfxTing() { playTone(784, 0.12, 'sine', 0.14); setTimeout(function () { playTone(1174, 0.24, 'sine', 0.12); }, 90); }
  function sfxProp() { playTone(587, 0.07, 'triangle', 0.12); setTimeout(function () { playTone(740, 0.09, 'sine', 0.1); }, 80); }
  function sfxHu() {
    [523, 659, 784, 1046].forEach(function (f, i) {
      setTimeout(function () { playTone(f, 0.22, 'triangle', 0.16); }, i * 85);
    });
  }
  function sfxLoss() {
    [392, 349, 311].forEach(function (f, i) {
      setTimeout(function () { playTone(f, 0.22, 'sawtooth', 0.06); }, i * 110);
    });
  }

  // App State
  var mode = 'local'; // local | host | guest
  var stake = { baseCoins: 300, fanCoins: 100, name: '標準場' };
  var engine = null;
  var mySeat = 0;
  var selectedIdx = -1;
  var botTimer = null;
  var toastTimer = null;
  var lastRoundSettled = -1;
  var lastSeenEventTs = 0;
  var hadTingAlert = false;
  var guestState = null;
  var propTargetSeat = -1;
  var clientToSeat = {}; // clientId -> seatIndex (host only)
  var profile = Avatars.loadProfile();
  var modalDraft = { avatarId: profile.avatarId, frameId: profile.frameId };
  var currentShopCat = 'table';

  var net = new NetManager({
    onPeerJoined: function (clientId) {
      if (mode !== 'host' || !engine) return;
      // Assign first available bot seat
      var seatIdx = -1;
      for (var i = 1; i < 4; i++) {
        if (engine.seats[i].isBot) {
          seatIdx = i;
          break;
        }
      }
      if (seatIdx === -1) {
        net.sendTo(clientId, { type: 'ROOM_FULL' });
        return;
      }
      clientToSeat[clientId] = seatIdx;
      engine.setSeatBot(seatIdx, false, '好友 ' + (seatIdx + 1));
      broadcastLobby();
      showToast('好友加入座位 ' + (seatIdx + 1));
    },
    onPeerLeft: function (clientId) {
      if (mode !== 'host' || !engine) return;
      var seatIdx = clientToSeat[clientId];
      if (typeof seatIdx === 'number') {
        delete clientToSeat[clientId];
        var oldName = engine.seats[seatIdx].name;
        engine.setSeatBot(seatIdx, true, BOT_NAMES[seatIdx]);
        if (engine.phase === 'LOBBY') {
          broadcastLobby();
          showToast(oldName + ' 已離開，由 AI 補位');
        } else {
          showToast(oldName + ' 已離線，由 AI 接手繼續對局');
          broadcastGameState();
          scheduleBotStep();
        }
      }
    },
    onMessage: function (from, payload) {
      if (!payload || !payload.type) return;
      if (mode === 'host') {
        handleHostMessage(from, payload);
      } else if (mode === 'guest') {
        handleGuestMessage(payload);
      }
    },
    onDisconnect: function (reason) {
      if (mode === 'guest') {
        showLobbyError(reason || '與房間連線中斷');
        returnToLobby();
      }
    }
  });

  function showToast(text) {
    var el = document.getElementById('event-toast');
    el.textContent = text;
    el.classList.remove('hidden');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () {
      el.classList.add('hidden');
    }, 1500);
  }

  function showLobbyError(msg) {
    var el = document.getElementById('lobby-error');
    el.textContent = msg;
    el.classList.remove('hidden');
  }

  function clearLobbyError() {
    document.getElementById('lobby-error').classList.add('hidden');
  }

  function updateStakeGuard() {
    var coins = Wallet.load().coins;
    var cards = document.querySelectorAll('.stake-card');
    var activeCard = null;
    var firstAffordable = null;

    cards.forEach(function (card) {
      var minCoins = parseInt(card.getAttribute('data-min') || '0', 10);
      var locked = coins < minCoins;
      card.classList.toggle('locked', locked);
      card.disabled = locked;
      var tag = card.querySelector('.stake-lock-tag');
      if (tag) tag.classList.toggle('hidden', !locked);
      if (!locked && !firstAffordable) firstAffordable = card;
      if (card.classList.contains('active')) activeCard = card;
    });

    if (activeCard && activeCard.disabled) {
      activeCard.classList.remove('active');
      if (firstAffordable) {
        firstAffordable.classList.add('active');
        stake = {
          baseCoins: parseInt(firstAffordable.getAttribute('data-base'), 10),
          fanCoins: parseInt(firstAffordable.getAttribute('data-fan'), 10),
          name: firstAffordable.getAttribute('data-name')
        };
        updateStakePill();
      }
    }

    var soloBtn = document.getElementById('btn-solo');
    if (soloBtn) soloBtn.disabled = !firstAffordable;
  }

  function updateWalletUI() {
    var w = Wallet.load();
    document.getElementById('hud-coins').textContent = Wallet.formatCoins(w.coins);
    document.getElementById('lobby-coins').textContent = Wallet.formatCoins(w.coins);
    var shopCoinsEl = document.getElementById('shop-coins');
    if (shopCoinsEl) shopCoinsEl.textContent = Wallet.formatCoins(w.coins);
    document.getElementById('lobby-stats').textContent =
      '勝 ' + w.wins + ' · 負 ' + w.losses + ' · 流局 ' + w.draws + ' · 累計 ' + Wallet.formatCoins(w.netCoins, true);
    var needRelief = Wallet.canClaimRelief();
    var rHud = document.getElementById('btn-relief-hud');
    var rLobby = document.getElementById('btn-relief-lobby');
    rHud.classList.toggle('hidden', !needRelief);
    rLobby.classList.toggle('hidden', !needRelief);
    rHud.classList.toggle('btn-relief-pulse', needRelief);
    rLobby.classList.toggle('btn-relief-pulse', needRelief);
    updateStakeGuard();
    if (engine && mode !== 'guest' && engine.phase === 'LOBBY') {
      engine.setSeatCoins(0, w.coins);
    }
  }

  function updateStakePill() {
    document.getElementById('stake-pill').textContent =
      stake.name + ' · ' + Wallet.formatCoins(stake.baseCoins) + '/' + Wallet.formatCoins(stake.fanCoins);
  }

  function getNickname() {
    var val = document.getElementById('input-name').value.trim();
    return val || profile.name || '玩家';
  }

  function getMyAvatarObj() {
    var eq = Shop.getEquipped();
    return {
      id: profile.avatarId,
      frame: profile.frameId,
      winEffect: eq.winEffect || 'classic',
      title: Shop.getEquippedTitleText()
    };
  }

  function applyThemeFromShop() {
    var eq = Shop.getEquipped();
    var tableId = eq.table || 'emerald';
    document.body.setAttribute('data-table-theme', tableId);
    document.body.setAttribute('data-tile-back', eq.tileBack || 'jade');
    var hallEl = document.getElementById('brand-hall');
    var tableItem = Shop.getItem('table', tableId);
    if (hallEl && tableItem) hallEl.textContent = tableItem.name;
  }

  function getUnlockedAvatars() {
    return Avatars.AVATARS.filter(function (av) {
      return !av.vip || Shop.isOwned('avatar', av.id);
    });
  }

  function getUnlockedFrames() {
    return Avatars.FRAMES.filter(function (fr) {
      return !fr.vip || Shop.isOwned('frame', fr.id);
    });
  }

  function updateHudAvatar() {
    document.getElementById('hud-avatar-slot').innerHTML = Avatars.renderAvatarHtml(getMyAvatarObj(), 'avatar-xs');
  }

  function renderAvatarPicker(prefix, stateObj, showLabels, onPickAvatar, onPickFrame) {
    var av = Avatars.findAvatar(stateObj.avatarId);
    document.getElementById(prefix + '-avatar-preview').innerHTML =
      Avatars.renderAvatarHtml({ id: stateObj.avatarId, frame: stateObj.frameId }, 'avatar-lg');
    document.getElementById(prefix + '-avatar-name').textContent = av.name;

    var grid = document.getElementById(prefix + '-avatar-grid');
    grid.innerHTML = '';
    getUnlockedAvatars().forEach(function (item) {
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'avatar-option' + (item.id === stateObj.avatarId ? ' selected' : '');
      btn.title = item.name;
      btn.innerHTML =
        Avatars.renderAvatarHtml({ id: item.id, frame: stateObj.frameId }, showLabels ? 'avatar-md' : 'avatar-sm') +
        (showLabels ? '<span>' + item.name + '</span>' : '');
      btn.addEventListener('click', function () { onPickAvatar(item.id); });
      grid.appendChild(btn);
    });

    var swatches = document.getElementById(prefix + '-frame-swatches');
    swatches.innerHTML = '';
    getUnlockedFrames().forEach(function (fr) {
      var sw = document.createElement('button');
      sw.type = 'button';
      sw.className = 'frame-swatch' + (fr.id === stateObj.frameId ? ' selected' : '');
      sw.innerHTML = '<span class="frame-dot" style="background:' + fr.swatch + '"></span><span>' + fr.name + '</span>';
      sw.addEventListener('click', function () { onPickFrame(fr.id); });
      swatches.appendChild(sw);
    });
  }

  function renderLobbyPicker() {
    renderAvatarPicker(
      'lobby',
      profile,
      false,
      function (id) {
        profile = Avatars.saveProfile({ name: getNickname(), avatarId: id });
        updateHudAvatar();
        renderLobbyPicker();
      },
      function (frameId) {
        profile = Avatars.saveProfile({ name: getNickname(), frameId: frameId });
        updateHudAvatar();
        renderLobbyPicker();
      }
    );
  }

  function renderModalPicker() {
    renderAvatarPicker(
      'modal',
      modalDraft,
      true,
      function (id) {
        modalDraft.avatarId = id;
        renderModalPicker();
      },
      function (frameId) {
        modalDraft.frameId = frameId;
        renderModalPicker();
      }
    );
  }

  function applyProfileUpdate(newName, avatarId, frameId) {
    profile = Avatars.saveProfile({ name: newName, avatarId: avatarId, frameId: frameId });
    document.getElementById('input-name').value = profile.name;
    updateHudAvatar();
    renderLobbyPicker();

    var avObj = getMyAvatarObj();
    if (mode !== 'guest' && engine) {
      engine.setSeatName(mySeat, profile.name);
      engine.setSeatAvatar(mySeat, avObj);
      if (engine.phase === 'LOBBY') broadcastLobby();
      else broadcastGameState();
    } else if (mode === 'guest') {
      net.sendToHost({ type: 'UPDATE_PROFILE', name: profile.name, avatar: avObj });
    }
  }

  function handleClaimRelief() {
    var res = Wallet.claimRelief();
    if (!res.ok) return;
    sfxHu();
    showToast('已領取救濟金 +5,000 🪙！');
    updateWalletUI();
    if (mode !== 'guest' && engine) {
      engine.setSeatCoins(mySeat, res.data.coins);
      if (engine.phase === 'LOBBY') broadcastLobby();
      else renderFromState(engine.getStateForSeat(mySeat));
    } else if (mode === 'guest') {
      net.sendToHost({ type: 'SYNC_COINS', coins: res.data.coins });
    }
    var rb = document.getElementById('btn-relief-result');
    rb.classList.toggle('hidden', !Wallet.canClaimRelief());
  }

  function renderRoster(seats, stakeObj, roomMode) {
    var grid = document.getElementById('roster-grid');
    grid.innerHTML = '';
    for (var i = 0; i < 4; i++) {
      var s = seats[i];
      var card = document.createElement('div');
      card.className = 'roster-card ' + (s.isBot ? 'bot' : 'human');
      var avHtml = Avatars.renderAvatarHtml(s.avatar || Avatars.BOT_AVATARS[i], 'avatar-md');
      card.innerHTML =
        '<div class="roster-player-info">' +
          avHtml +
          '<div>' +
            '<div class="roster-seat">座位 ' + (i + 1) + (i === 0 ? ' · 房主' : '') + '</div>' +
            '<div class="roster-name">' + s.name + (s.isBot ? ' <span class="ai-tag">補位AI</span>' : '') + '</div>' +
          '</div>' +
        '</div>' +
        '<div class="roster-coins">🪙 ' + Wallet.formatCoins(s.coins) + '</div>';
      grid.appendChild(card);
    }
    document.getElementById('room-stake-tag').textContent =
      stakeObj.name + ' · ' + Wallet.formatCoins(stakeObj.baseCoins) + '/' + Wallet.formatCoins(stakeObj.fanCoins);
    document.getElementById('room-mode-hint').textContent =
      roomMode === 'ws' ? '區網/本機 WebSocket 連線（穩定即時）' : '線上 P2P 連線（無需後端）';
  }

  function broadcastLobby() {
    if (!engine) return;
    var payload = {
      type: 'LOBBY_STATE',
      stake: { baseCoins: engine.baseCoins, fanCoins: engine.fanCoins, name: engine.stakeName },
      seats: engine.seats.map(function (s) {
        return { seat: s.seat, name: s.name, avatar: s.avatar, isBot: s.isBot, coins: s.coins };
      })
    };
    renderRoster(payload.seats, payload.stake, net.mode);
    if (mode === 'host') {
      net.broadcast(payload);
    }
  }

  function broadcastGameState() {
    if (!engine) return;
    renderFromState(engine.getStateForSeat(0));
    if (mode === 'host') {
      var cids = Object.keys(clientToSeat);
      for (var i = 0; i < cids.length; i++) {
        var cid = cids[i];
        var sIdx = clientToSeat[cid];
        net.sendTo(cid, { type: 'GAME_STATE', state: engine.getStateForSeat(sIdx) });
      }
    }
  }

  function handleHostMessage(from, msg) {
    if (!engine) return;
    var seatIdx = clientToSeat[from];
    if (typeof seatIdx !== 'number') return;

    if (msg.type === 'JOIN_INFO') {
      if (msg.name) engine.setSeatName(seatIdx, String(msg.name).slice(0, 10));
      if (msg.avatar) engine.setSeatAvatar(seatIdx, msg.avatar);
      if (typeof msg.coins === 'number') engine.setSeatCoins(seatIdx, msg.coins);
      net.sendTo(from, { type: 'ASSIGN_SEAT', seat: seatIdx });
      broadcastLobby();
      return;
    }

    if (msg.type === 'UPDATE_PROFILE') {
      if (msg.name) engine.setSeatName(seatIdx, String(msg.name).slice(0, 10));
      if (msg.avatar) engine.setSeatAvatar(seatIdx, msg.avatar);
      if (engine.phase === 'LOBBY') broadcastLobby();
      else broadcastGameState();
      return;
    }

    if (msg.type === 'SYNC_COINS' && typeof msg.coins === 'number') {
      engine.setSeatCoins(seatIdx, msg.coins);
      if (engine.phase === 'LOBBY') broadcastLobby();
      else broadcastGameState();
      return;
    }

    if (msg.type === 'THROW_PROP') {
      var propPayload = {
        type: 'PROP_EVENT',
        fromSeat: seatIdx,
        toSeat: msg.toSeat,
        propId: msg.propId
      };
      net.broadcast(propPayload);
      handlePropEvent(propPayload, 0);
      return;
    }

    if (msg.type === 'ACTION') {
      executeSeatAction(seatIdx, msg);
    }
  }

  function handleGuestMessage(msg) {
    if (msg.type === 'ROOM_FULL') {
      showLobbyError('房間已滿（4 人）');
      returnToLobby();
      return;
    }
    if (msg.type === 'ASSIGN_SEAT') {
      mySeat = msg.seat;
      return;
    }
    if (msg.type === 'LOBBY_STATE') {
      stake = msg.stake;
      updateStakePill();
      document.getElementById('lobby-overlay').classList.remove('hidden');
      document.getElementById('result-overlay').classList.add('hidden');
      document.getElementById('lobby-home').classList.add('hidden');
      document.getElementById('lobby-room').classList.remove('hidden');
      document.getElementById('btn-start-room').classList.add('hidden');
      document.getElementById('room-wait-hint').classList.remove('hidden');
      renderRoster(msg.seats, msg.stake, net.mode);
      return;
    }
    if (msg.type === 'PROP_EVENT') {
      handlePropEvent(msg, mySeat);
      return;
    }

    if (msg.type === 'GAME_STATE') {
      document.getElementById('lobby-overlay').classList.add('hidden');
      document.getElementById('btn-back-lobby').classList.remove('hidden');
      guestState = msg.state;
      renderFromState(guestState);
    }
  }

  function executeSeatAction(seatIdx, msg) {
    if (!engine) return;
    var ok = false;
    if (msg.action === 'DISCARD') ok = engine.actionDiscard(seatIdx, msg.tile);
    else if (msg.action === 'CLAIM') ok = engine.actionClaim(seatIdx, msg.claim);
    else if (msg.action === 'ZIMO') ok = engine.actionZiMo(seatIdx);
    else if (msg.action === 'ANGANG') ok = engine.actionAnGang(seatIdx, msg.tile);
    else if (msg.action === 'BUGANG') ok = engine.actionBuGang(seatIdx, msg.tile);
    else if (msg.action === 'NEXT_ROUND' && seatIdx === 0) {
      startRoundHost();
      return;
    }

    if (ok) {
      if (seatIdx === mySeat) selectedIdx = -1;
      broadcastGameState();
      scheduleBotStep();
    }
  }

  function sendOrExec(msg) {
    if (mode === 'guest') {
      net.sendToHost(Object.assign({ type: 'ACTION' }, msg));
    } else {
      executeSeatAction(mySeat, msg);
    }
  }

  function scheduleBotStep() {
    clearTimeout(botTimer);
    if (!engine || engine.phase !== 'PLAYING') return;

    // Check if any bot needs to act
    var botNeedsAct = false;
    if (engine.subPhase === 'WAIT_DISCARD' && engine.seats[engine.turnSeat].isBot) {
      botNeedsAct = true;
    } else if (engine.subPhase === 'WAIT_CLAIMS' || engine.subPhase === 'WAIT_QIANG_GANG') {
      var keys = Object.keys(engine.pendingClaims);
      for (var i = 0; i < keys.length; i++) {
        var sIdx = parseInt(keys[i], 10);
        if (engine.seats[sIdx].isBot && engine.pendingClaims[sIdx].response === null) {
          botNeedsAct = true;
          break;
        }
      }
    }

    if (!botNeedsAct) return;
    botTimer = setTimeout(function () {
      if (!engine || engine.phase !== 'PLAYING') return;
      var acted = engine.stepBots();
      if (acted) {
        broadcastGameState();
        scheduleBotStep();
      }
    }, 460);
  }

  function pickLine(arr) {
    return arr[Math.floor(Math.random() * arr.length)];
  }

  function handlePropEvent(ev, viewerSeat) {
    var prop = TABLE_PROPS.find(function (p) { return p.id === ev.propId; });
    if (!prop) return;
    var fromRel = (ev.fromSeat - viewerSeat + 4) % 4;
    var toRel = (ev.toSeat - viewerSeat + 4) % 4;
    sfxProp();
    UI.playPropFlight(fromRel, toRel, prop.emoji);
    setTimeout(function () {
      UI.showAiBubble(toRel, pickLine(prop.reply));
    }, 580);
  }

  function openPropPopover(relSeat, anchorEl, state) {
    if (!state || state.phase !== 'PLAYING' || relSeat === 0) return;
    var targetAbs = (state.viewerSeat + relSeat) % 4;
    propTargetSeat = targetAbs;
    var targetSeatObj = state.seats[targetAbs];
    var pop = document.getElementById('prop-popover');
    if (!pop || !targetSeatObj) return;

    pop.innerHTML = '<div class="prop-pop-head">送道具給 ' + targetSeatObj.name + '</div><div class="prop-pop-grid"></div>';
    var grid = pop.querySelector('.prop-pop-grid');
    TABLE_PROPS.forEach(function (pr) {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'prop-btn';
      b.innerHTML = '<span class="prop-em">' + pr.emoji + '</span><span>' + pr.name + '</span><span class="prop-cost">金' + pr.cost + '</span>';
      b.addEventListener('click', function (e) {
        e.stopPropagation();
        pop.classList.add('hidden');
        var res = Wallet.spendCoins(pr.cost, '牌桌道具：' + pr.name);
        if (!res.ok) {
          showToast('金幣不足，無法使用道具');
          return;
        }
        updateWalletUI();
        var ev = { type: 'PROP_EVENT', fromSeat: state.viewerSeat, toSeat: propTargetSeat, propId: pr.id };
        if (mode === 'guest') {
          net.sendToHost({ type: 'THROW_PROP', toSeat: propTargetSeat, propId: pr.id });
          net.sendToHost({ type: 'SYNC_COINS', coins: res.data.coins });
        } else if (engine) {
          engine.setSeatCoins(mySeat, res.data.coins);
          if (mode === 'host') net.broadcast(ev);
          broadcastGameState();
        }
        handlePropEvent(ev, state.viewerSeat);
      });
      grid.appendChild(b);
    });

    pop.classList.remove('hidden');
    var rect = anchorEl.getBoundingClientRect();
    var pRect = pop.getBoundingClientRect();
    var left = Math.max(8, Math.min(window.innerWidth - pRect.width - 8, rect.left + rect.width / 2 - pRect.width / 2));
    var top = Math.min(window.innerHeight - pRect.height - 10, rect.bottom + 8);
    if (top < 54) top = 54;
    pop.style.left = left + 'px';
    pop.style.top = top + 'px';
  }

  function renderFromState(state) {
    // Sound, calligraphic stamps, toast & AI speech bubbles for new events
    if (state.lastEvent && state.lastEvent.ts && state.lastEvent.ts !== lastSeenEventTs) {
      lastSeenEventTs = state.lastEvent.ts;
      var ev = state.lastEvent;
      var relActor = ev.seat >= 0 ? (ev.seat - state.viewerSeat + 4) % 4 : -1;
      var actorSeat = ev.seat >= 0 ? state.seats[ev.seat] : null;
      var isTaunter = actorSeat && actorSeat.personality === 'taunter';

      if (ev.type === 'discard') {
        sfxDiscard();
        if (actorSeat && actorSeat.isBot && relActor > 0 && Math.random() < (isTaunter ? 0.35 : 0.06)) {
          UI.showAiBubble(relActor, pickLine(AI_LINES.taunt));
        }
      } else if (ev.type === 'draw') {
        sfxDraw();
      } else if (ev.type === 'peng' || ev.type === 'chi' || ev.type === 'minggang' || ev.type === 'angang' || ev.type === 'bugang') {
        sfxAction();
        var stampTxt = ev.type === 'peng' ? '碰' : ev.type === 'chi' ? '吃' : '槓';
        if (relActor >= 0) UI.showActionStamp(relActor, stampTxt, false);
        showToast(ev.text);
        if (actorSeat && actorSeat.isBot && relActor > 0 && Math.random() < (isTaunter ? 0.85 : 0.42)) {
          var pool = ev.type === 'peng' ? AI_LINES.peng : ev.type === 'chi' ? AI_LINES.chi : AI_LINES.gang;
          UI.showAiBubble(relActor, pickLine(pool));
        }
      } else if (ev.type === 'flower') {
        sfxAction();
        showToast(ev.text);
      } else if (ev.type === 'deal' || ev.type === 'round_over') {
        showToast(ev.text);
      }
    }

    // Play Ting bell once when player can enter tenpai on their turn
    var canTingNow = state.phase === 'PLAYING' && state.subPhase === 'WAIT_DISCARD' &&
      state.turnSeat === state.viewerSeat && state.tingMap && Object.keys(state.tingMap).length > 0;
    if (canTingNow && !hadTingAlert) {
      hadTingAlert = true;
      sfxTing();
    } else if (!canTingNow) {
      hadTingAlert = false;
    }

    var isRoundOver = state.phase === 'ROUND_OVER' && state.lastResult;
    var justSettled = isRoundOver && lastRoundSettled !== state.roundNumber;

    if (justSettled) {
      lastRoundSettled = state.roundNumber;
      var myDelta = state.lastResult.payouts[state.viewerSeat] || 0;
      var outcome = state.lastResult.type === 'draw' ? 'draw' : (myDelta > 0 ? 'win' : myDelta < 0 ? 'loss' : 'draw');
      var label = outcome === 'draw' ? '流局'
        : state.lastResult.winnerSeat === state.viewerSeat ? (state.lastResult.isZiMo ? '自摸 ' + state.lastResult.totalFan + '台' : '胡牌 ' + state.lastResult.totalFan + '台')
        : state.lastResult.loserSeat === state.viewerSeat ? '放槍' : '被自摸';
      Wallet.applyDelta(myDelta, {
        outcome: outcome,
        label: label,
        stake: state.stakeName + ' ' + state.baseCoins + '/' + state.fanCoins
      });
      updateWalletUI();
      if (myDelta > 0) sfxHu();
      else if (myDelta < 0) sfxLoss();

      if (state.lastResult.type !== 'draw' && state.lastResult.winnerSeat >= 0) {
        var wSeat = state.seats[state.lastResult.winnerSeat];
        var wRel = (state.lastResult.winnerSeat - state.viewerSeat + 4) % 4;
        var winFx = (wSeat && wSeat.avatar && wSeat.avatar.winEffect) ? wSeat.avatar.winEffect : 'classic';
        UI.showActionStamp(wRel, state.lastResult.isZiMo ? '自摸' : '胡', true);
        UI.playWinEffect(winFx, wSeat ? wSeat.name : '', !!state.lastResult.isZiMo);
        if (wSeat && wSeat.isBot && wRel > 0) UI.showAiBubble(wRel, pickLine(AI_LINES.hu));
        if (state.lastResult.loserSeat >= 0) {
          var lSeat = state.seats[state.lastResult.loserSeat];
          var lRel = (state.lastResult.loserSeat - state.viewerSeat + 4) % 4;
          if (lSeat && lSeat.isBot && lRel > 0) UI.showAiBubble(lRel, pickLine(AI_LINES.loser));
        }
      }
    }

    UI.renderTable(state, {
      selectedIdx: selectedIdx,
      showDelta: justSettled,
      onTileClick: function (visualIdx, tileId) {
        if (selectedIdx === visualIdx) {
          sendOrExec({ action: 'DISCARD', tile: tileId });
          selectedIdx = -1;
        } else {
          selectedIdx = visualIdx;
          renderFromState(state);
        }
      },
      onTileDblClick: function (visualIdx, tileId) {
        selectedIdx = -1;
        sendOrExec({ action: 'DISCARD', tile: tileId });
      }
    });

    UI.renderActionBar(state, {
      onZiMo: function () { sendOrExec({ action: 'ZIMO' }); },
      onAnGang: function (t) { sendOrExec({ action: 'ANGANG', tile: t }); },
      onBuGang: function (t) { sendOrExec({ action: 'BUGANG', tile: t }); },
      onClaim: function (opt) { sendOrExec({ action: 'CLAIM', claim: opt }); }
    });

    if (isRoundOver) {
      var hostFlag = mode !== 'guest';
      setTimeout(function () {
        if ((mode === 'guest' && guestState && guestState.phase === 'ROUND_OVER') ||
            (mode !== 'guest' && engine && engine.phase === 'ROUND_OVER')) {
          UI.renderResult(state, hostFlag);
        }
      }, 650);
    } else {
      document.getElementById('result-overlay').classList.add('hidden');
    }
  }

  function createEngineInstance() {
    var w = Wallet.load();
    var eng = new Engine({
      baseCoins: stake.baseCoins,
      fanCoins: stake.fanCoins,
      stakeName: stake.name,
      initialCoins: 10000
    });
    eng.setSeatBot(0, false, getNickname());
    eng.setSeatAvatar(0, getMyAvatarObj());
    eng.setSeatCoins(0, w.coins);
    var activeRoster = Shop.getEquipped().aiRoster || [];
    for (var i = 1; i < 4; i++) {
      var rosterId = activeRoster[i - 1];
      var aiItem = rosterId ? Shop.getItem('ai', rosterId) : null;
      if (aiItem) {
        eng.setSeatBot(i, true, aiItem.name);
        eng.setSeatAvatar(i, { id: aiItem.avatarId, frame: aiItem.frame, winEffect: 'classic', title: '' });
        eng.setSeatPersonality(i, aiItem.personality);
      } else {
        eng.setSeatBot(i, true, BOT_NAMES[i]);
        eng.setSeatAvatar(i, Avatars.BOT_AVATARS[i]);
        eng.setSeatPersonality(i, 'balanced');
      }
      eng.setSeatCoins(i, Math.max(5000, w.coins));
    }
    return eng;
  }

  function startRoundHost() {
    if (!engine) return;
    selectedIdx = -1;
    lastRoundSettled = -1;
    document.getElementById('lobby-overlay').classList.add('hidden');
    document.getElementById('result-overlay').classList.add('hidden');
    document.getElementById('btn-back-lobby').classList.remove('hidden');
    engine.startRound(false);
    broadcastGameState();
    scheduleBotStep();
  }

  function returnToLobby() {
    clearTimeout(botTimer);
    net.close();
    engine = null;
    guestState = null;
    clientToSeat = {};
    mode = 'local';
    mySeat = 0;
    selectedIdx = -1;
    lastRoundSettled = -1;
    document.getElementById('room-pill').classList.add('hidden');
    document.getElementById('btn-back-lobby').classList.add('hidden');
    document.getElementById('result-overlay').classList.add('hidden');
    document.getElementById('lobby-room').classList.add('hidden');
    document.getElementById('lobby-home').classList.remove('hidden');
    document.getElementById('lobby-overlay').classList.remove('hidden');
    updateWalletUI();
  }

  function renderHistoryModal() {
    var w = Wallet.load();
    document.getElementById('history-summary').innerHTML =
      '<span>目前餘額：<strong style="color:#ffe066">🪙 ' + Wallet.formatCoins(w.coins) + '</strong></span>' +
      '<span>勝/負/流局：<strong>' + w.wins + ' / ' + w.losses + ' / ' + w.draws + '</strong></span>' +
      '<span>累計損益：<strong class="' + (w.netCoins >= 0 ? 'delta-pos' : 'delta-neg') + '">' + Wallet.formatCoins(w.netCoins, true) + '</strong></span>';
    var list = document.getElementById('history-list');
    list.innerHTML = '';
    if (w.history.length === 0) {
      list.innerHTML = '<div style="text-align:center;color:#96b5a7;padding:18px;font-size:13px;">尚無對局紀錄</div>';
      return;
    }
    w.history.forEach(function (h) {
      var div = document.createElement('div');
      div.className = 'history-item';
      var dc = h.delta > 0 ? 'delta-pos' : h.delta < 0 ? 'delta-neg' : 'delta-zero';
      div.innerHTML =
        '<span>' + h.label + (h.stake ? ' <small style="color:#8faea0">(' + h.stake + ')</small>' : '') + '</span>' +
        '<span class="' + dc + '">' + Wallet.formatCoins(h.delta, true) + ' 🪙 → ' + Wallet.formatCoins(h.balance) + '</span>';
      list.appendChild(div);
    });
  }

  function showShopFeedback(msg, isOk) {
    var fb = document.getElementById('shop-feedback');
    fb.textContent = msg;
    fb.className = 'shop-feedback ' + (isOk ? 'ok' : 'err');
    fb.classList.remove('hidden');
  }

  function clearShopFeedback() {
    document.getElementById('shop-feedback').classList.add('hidden');
  }

  function syncAfterShopChange(category, id) {
    applyThemeFromShop();
    updateWalletUI();
    renderLobbyPicker();
    updateHudAvatar();

    if (category === 'avatar') {
      applyProfileUpdate(getNickname(), id, profile.frameId);
    } else if (category === 'frame') {
      applyProfileUpdate(getNickname(), profile.avatarId, id);
    } else if (category === 'winEffect' || category === 'title') {
      applyProfileUpdate(getNickname(), profile.avatarId, profile.frameId);
    }

    // Sync updated coin balance to room
    var w = Wallet.load();
    if (mode !== 'guest' && engine) {
      engine.setSeatCoins(mySeat, w.coins);
      if (engine.phase === 'LOBBY') broadcastLobby();
      else broadcastGameState();
    } else if (mode === 'guest') {
      net.sendToHost({ type: 'SYNC_COINS', coins: w.coins });
    }
  }

  function renderShop() {
    updateWalletUI();
    document.querySelectorAll('#shop-tabs .shop-tab').forEach(function (t) {
      t.classList.toggle('active', t.getAttribute('data-cat') === currentShopCat);
    });

    var grid = document.getElementById('shop-grid');
    var gachaBar = document.getElementById('shop-gacha-bar');
    if (gachaBar) gachaBar.classList.toggle('hidden', currentShopCat !== 'title');
    grid.innerHTML = '';
    var items = Shop.getCatalog(currentShopCat);
    var equipped = Shop.getEquipped();
    var myCoins = Wallet.load().coins;

    items.forEach(function (item) {
      var owned = Shop.isOwned(currentShopCat, item.id);
      var isEq = false;
      if (currentShopCat === 'avatar') isEq = profile.avatarId === item.id;
      else if (currentShopCat === 'frame') isEq = profile.frameId === item.id;
      else if (currentShopCat === 'ai') isEq = (equipped.aiRoster || []).indexOf(item.id) >= 0;
      else isEq = equipped[currentShopCat] === item.id;

      var card = document.createElement('div');
      card.className = 'shop-card' + (isEq ? ' equipped' : '');

      var previewHtml = '';
      if (currentShopCat === 'table') {
        previewHtml = '<div class="shop-swatch" style="background:' + item.swatch + '"></div>';
      } else if (currentShopCat === 'tileBack') {
        previewHtml = '<div class="shop-swatch-tile" style="background:' + item.swatch + '"></div>';
      } else if (currentShopCat === 'avatar') {
        previewHtml = Avatars.renderAvatarHtml({ id: item.id, frame: profile.frameId }, 'avatar-lg');
      } else if (currentShopCat === 'frame') {
        previewHtml = Avatars.renderAvatarHtml({ id: profile.avatarId, frame: item.id }, 'avatar-lg');
      } else if (currentShopCat === 'winEffect') {
        previewHtml = '<div class="shop-fx-badge">' + (item.preview || '印') + '</div>';
      } else if (currentShopCat === 'ai') {
        previewHtml = Avatars.renderAvatarHtml({ id: item.avatarId, frame: item.frame }, 'avatar-lg');
      } else if (currentShopCat === 'title') {
        previewHtml = '<div class="shop-fx-badge">' + (item.badge || '稱') + '</div>' +
          '<span class="rarity-pill rarity-' + item.rarity + '">' + item.rarity + '</span>';
      }

      card.innerHTML =
        previewHtml +
        '<div class="shop-card-name">' + item.name + '</div>' +
        '<div class="shop-card-desc">' + (item.desc || (owned ? '已擁有 · 可裝備於暱稱旁' : '請由上方幸運轉盤抽取')) + '</div>' +
        '<div class="shop-card-actions"></div>';

      var actions = card.querySelector('.shop-card-actions');

      if (currentShopCat === 'winEffect' && item.id !== 'classic') {
        var pvBtn = document.createElement('button');
        pvBtn.type = 'button';
        pvBtn.className = 'btn btn-secondary';
        pvBtn.textContent = '試看';
        pvBtn.addEventListener('click', function () {
          UI.playWinEffect(item.id, getNickname(), true);
        });
        actions.appendChild(pvBtn);
      }

      var mainBtn = document.createElement('button');
      mainBtn.type = 'button';
      if (currentShopCat === 'ai' && owned) {
        mainBtn.className = isEq ? 'btn btn-emerald' : 'btn btn-secondary';
        mainBtn.textContent = isEq ? '出戰中' : '讓他上場';
        mainBtn.addEventListener('click', function () {
          var tRes = Shop.toggleAiRoster(item.id);
          showShopFeedback(item.name + (tRes.active ? ' 已加入單人對戰陣容！' : ' 已設為休息'), true);
          renderShop();
        });
      } else if (currentShopCat === 'title') {
        if (isEq) {
          mainBtn.className = 'btn btn-ghost';
          mainBtn.textContent = '卸下';
          mainBtn.addEventListener('click', function () {
            Shop.equipItem('title', '');
            syncAfterShopChange('title', '');
            showShopFeedback('已卸下稱號', true);
            renderShop();
          });
        } else if (owned) {
          mainBtn.className = 'btn btn-emerald';
          mainBtn.textContent = '裝備';
          mainBtn.addEventListener('click', function () {
            Shop.equipItem('title', item.id);
            syncAfterShopChange('title', item.id);
            showShopFeedback('已裝備稱號「' + item.name + '」', true);
            renderShop();
          });
        } else {
          mainBtn.className = 'btn btn-ghost';
          mainBtn.textContent = '未獲得';
          mainBtn.disabled = true;
        }
      } else if (isEq) {
        mainBtn.className = 'btn btn-ghost';
        mainBtn.textContent = '使用中';
        mainBtn.disabled = true;
      } else if (owned) {
        mainBtn.className = 'btn btn-emerald';
        mainBtn.textContent = '裝備';
        mainBtn.addEventListener('click', function () {
          Shop.equipItem(currentShopCat, item.id);
          syncAfterShopChange(currentShopCat, item.id);
          showShopFeedback('已裝備「' + item.name + '」', true);
          renderShop();
        });
      } else {
        var canAfford = myCoins >= item.price;
        mainBtn.className = canAfford ? 'btn btn-primary' : 'btn btn-secondary';
        mainBtn.textContent = '金 ' + Wallet.formatCoins(item.price);
        mainBtn.addEventListener('click', function () {
          var res = Shop.buyItem(currentShopCat, item.id, Wallet);
          if (!res.ok) {
            showShopFeedback(res.error, false);
            return;
          }
          sfxHu();
          syncAfterShopChange(currentShopCat, item.id);
          showShopFeedback('購買成功！' + (currentShopCat === 'ai' ? '已加入單人對戰陣容：' : '已自動裝備：') + '「' + item.name + '」', true);
          renderShop();
        });
      }
      actions.appendChild(mainBtn);
      grid.appendChild(card);
    });
  }

  function openShop() {
    clearShopFeedback();
    renderShop();
    document.getElementById('shop-overlay').classList.remove('hidden');
  }

  // Bind UI Events
  function init() {
    applyThemeFromShop();
    document.getElementById('input-name').value = profile.name;
    updateHudAvatar();
    renderLobbyPicker();
    updateWalletUI();
    updateStakePill();

    // Save nickname on change
    document.getElementById('input-name').addEventListener('change', function () {
      profile = Avatars.saveProfile({ name: getNickname() });
    });

    // Auto-fill room code from URL query (?room=XXXXXX)
    var params = new URLSearchParams(window.location.search);
    var roomParam = params.get('room');
    if (roomParam) {
      document.getElementById('input-room-code').value = roomParam.toUpperCase().slice(0, 6);
    }

    // Stake cards
    document.querySelectorAll('.stake-card').forEach(function (card) {
      card.addEventListener('click', function () {
        document.querySelectorAll('.stake-card').forEach(function (c) { c.classList.remove('active'); });
        card.classList.add('active');
        stake = {
          baseCoins: parseInt(card.getAttribute('data-base'), 10),
          fanCoins: parseInt(card.getAttribute('data-fan'), 10),
          name: card.getAttribute('data-name')
        };
        updateStakePill();
      });
    });

    // Solo Start
    document.getElementById('btn-solo').addEventListener('click', function () {
      clearLobbyError();
      mode = 'local';
      mySeat = 0;
      engine = createEngineInstance();
      document.getElementById('room-pill').classList.add('hidden');
      startRoundHost();
    });

    // Create Friend Room
    document.getElementById('btn-create-room').addEventListener('click', function () {
      clearLobbyError();
      var btn = document.getElementById('btn-create-room');
      btn.disabled = true;
      btn.textContent = '建立中…';
      mode = 'host';
      mySeat = 0;
      clientToSeat = {};
      engine = createEngineInstance();

      net.createRoom().then(function (info) {
        btn.disabled = false;
        btn.textContent = '🏠 建立好友房間';
        document.getElementById('room-code-display').textContent = info.code;
        document.getElementById('room-code-hud').textContent = info.code;
        document.getElementById('room-pill').classList.remove('hidden');
        document.getElementById('lobby-home').classList.add('hidden');
        document.getElementById('lobby-room').classList.remove('hidden');
        document.getElementById('btn-start-room').classList.remove('hidden');
        document.getElementById('room-wait-hint').classList.add('hidden');
        broadcastLobby();
      }).catch(function (err) {
        btn.disabled = false;
        btn.textContent = '🏠 建立好友房間';
        mode = 'local';
        engine = null;
        showLobbyError(err.message || '建立房間失敗');
      });
    });

    // Join Friend Room
    document.getElementById('btn-join-room').addEventListener('click', function () {
      clearLobbyError();
      var code = document.getElementById('input-room-code').value.trim().toUpperCase();
      if (!code) {
        showLobbyError('請先輸入 6 碼房號');
        return;
      }
      var btn = document.getElementById('btn-join-room');
      btn.disabled = true;
      btn.textContent = '加入中…';
      mode = 'guest';

      net.joinRoom(code).then(function (info) {
        btn.disabled = false;
        btn.textContent = '加入好友房間';
        document.getElementById('room-code-display').textContent = info.code;
        document.getElementById('room-code-hud').textContent = info.code;
        document.getElementById('room-pill').classList.remove('hidden');
        net.sendToHost({
          type: 'JOIN_INFO',
          name: getNickname(),
          avatar: getMyAvatarObj(),
          coins: Wallet.load().coins
        });
      }).catch(function (err) {
        btn.disabled = false;
        btn.textContent = '加入好友房間';
        mode = 'local';
        showLobbyError(err.message || '加入房間失敗');
      });
    });

    // Copy invite link
    document.getElementById('btn-copy-link').addEventListener('click', function () {
      var code = net.roomCode;
      var url = window.location.origin + window.location.pathname + '?room=' + encodeURIComponent(code);
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(url).then(function () {
          showToast('已複製邀請連結！');
        }).catch(function () {
          showToast('房號：' + code);
        });
      } else {
        showToast('房號：' + code);
      }
    });

    document.getElementById('btn-start-room').addEventListener('click', function () {
      if (mode === 'host' && engine) startRoundHost();
    });

    document.getElementById('btn-leave-room').addEventListener('click', returnToLobby);
    document.getElementById('btn-back-lobby').addEventListener('click', returnToLobby);
    document.getElementById('btn-result-lobby').addEventListener('click', returnToLobby);
    document.getElementById('btn-next-round').addEventListener('click', function () {
      if (mode !== 'guest') startRoundHost();
    });

    // Relief buttons
    document.getElementById('btn-relief-hud').addEventListener('click', handleClaimRelief);
    document.getElementById('btn-relief-lobby').addEventListener('click', handleClaimRelief);
    document.getElementById('btn-relief-result').addEventListener('click', handleClaimRelief);

    // Sound toggle
    document.getElementById('btn-sound').addEventListener('click', function () {
      soundEnabled = !soundEnabled;
      this.textContent = soundEnabled ? '🔊 音效' : '🔇 靜音';
    });

    // History modal
    document.getElementById('btn-history').addEventListener('click', function () {
      renderHistoryModal();
      document.getElementById('history-overlay').classList.remove('hidden');
    });
    document.getElementById('btn-close-history').addEventListener('click', function () {
      document.getElementById('history-overlay').classList.add('hidden');
    });
    document.getElementById('btn-reset-wallet').addEventListener('click', function () {
      Wallet.reset();
      updateWalletUI();
      renderHistoryModal();
      showToast('已重置虛擬金幣為 10,000');
    });

    // Rules modal
    document.getElementById('btn-rules').addEventListener('click', function () {
      document.getElementById('rules-overlay').classList.remove('hidden');
    });
    document.getElementById('btn-close-rules').addEventListener('click', function () {
      document.getElementById('rules-overlay').classList.add('hidden');
    });

    // Appearance / Avatar modal
    document.getElementById('btn-profile-hud').addEventListener('click', function () {
      modalDraft = { avatarId: profile.avatarId, frameId: profile.frameId };
      document.getElementById('input-name-modal').value = getNickname();
      renderModalPicker();
      document.getElementById('avatar-overlay').classList.remove('hidden');
    });
    document.getElementById('btn-close-avatar').addEventListener('click', function () {
      document.getElementById('avatar-overlay').classList.add('hidden');
    });
    document.getElementById('btn-save-avatar').addEventListener('click', function () {
      var nextName = document.getElementById('input-name-modal').value.trim() || profile.name;
      applyProfileUpdate(nextName, modalDraft.avatarId, modalDraft.frameId);
      document.getElementById('avatar-overlay').classList.add('hidden');
      showToast('已更新造型：' + Avatars.findAvatar(profile.avatarId).name);
    });
    document.getElementById('btn-avatar-to-shop').addEventListener('click', function () {
      document.getElementById('avatar-overlay').classList.add('hidden');
      currentShopCat = 'avatar';
      openShop();
    });

    // Shop modal
    document.getElementById('btn-shop-hud').addEventListener('click', openShop);
    document.getElementById('btn-shop-lobby').addEventListener('click', openShop);
    document.getElementById('btn-close-shop').addEventListener('click', function () {
      document.getElementById('shop-overlay').classList.add('hidden');
    });
    document.querySelectorAll('#shop-tabs .shop-tab').forEach(function (tab) {
      tab.addEventListener('click', function () {
        currentShopCat = tab.getAttribute('data-cat');
        clearShopFeedback();
        renderShop();
      });
    });

    // Lucky Title Gacha Spin
    document.getElementById('btn-spin-gacha').addEventListener('click', function () {
      var res = Shop.spinTitleGacha(Wallet);
      if (!res.ok) {
        showShopFeedback(res.error, false);
        return;
      }
      sfxHu();
      syncAfterShopChange('title', res.title.id);
      if (res.isDuplicate) {
        showShopFeedback('抽中重複稱號【' + res.title.name + '】，已退回 ' + res.refund + ' 金幣！', true);
      } else {
        showShopFeedback('🎉 恭喜抽中 ' + res.title.rarity + ' 稱號【' + res.title.name + '】！', true);
      }
      renderShop();
    });

    // Click opponent seat badges to throw/gift table props
    [1, 2, 3].forEach(function (rel) {
      var bEl = document.getElementById('badge-' + rel);
      if (!bEl) return;
      bEl.addEventListener('click', function (e) {
        e.stopPropagation();
        var st = mode === 'guest' ? guestState : (engine ? engine.getStateForSeat(mySeat) : null);
        if (st && st.phase === 'PLAYING') {
          openPropPopover(rel, bEl, st);
        }
      });
    });
    document.addEventListener('click', function () {
      var pop = document.getElementById('prop-popover');
      if (pop) pop.classList.add('hidden');
    });

    // PWA Install prompt & Service Worker registration
    var deferredInstallPrompt = null;
    var installBtn = document.getElementById('btn-install-app');
    var isStandalone = (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) || window.navigator.standalone === true;
    if (isStandalone && installBtn) {
      installBtn.classList.add('hidden');
    }
    window.addEventListener('beforeinstallprompt', function (e) {
      e.preventDefault();
      deferredInstallPrompt = e;
      if (installBtn && !isStandalone) installBtn.classList.remove('hidden');
    });
    window.addEventListener('appinstalled', function () {
      deferredInstallPrompt = null;
      if (installBtn) installBtn.classList.add('hidden');
      showToast('已安裝為獨立 App！');
    });
    if (installBtn) {
      installBtn.addEventListener('click', function () {
        if (deferredInstallPrompt) {
          deferredInstallPrompt.prompt();
          deferredInstallPrompt.userChoice.then(function () {
            deferredInstallPrompt = null;
          });
        } else {
          document.getElementById('install-overlay').classList.remove('hidden');
        }
      });
    }
    var closeInstallBtn = document.getElementById('btn-close-install');
    if (closeInstallBtn) {
      closeInstallBtn.addEventListener('click', function () {
        document.getElementById('install-overlay').classList.add('hidden');
      });
    }
    if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.protocol === 'http:')) {
      window.addEventListener('load', function () {
        navigator.serviceWorker.register('./sw.js').catch(function () {});
      });
    }
  }

  document.addEventListener('DOMContentLoaded', init);
})();
