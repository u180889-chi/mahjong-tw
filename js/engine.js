(function (global) {
  'use strict';

  var Tiles, Rules, AI, Avatars;
  if (typeof module !== 'undefined' && module.exports) {
    Tiles = require('./tiles.js');
    Rules = require('./rules.js');
    AI = require('./ai.js');
    Avatars = require('./avatars.js');
  } else {
    Tiles = global.MJ.Tiles;
    Rules = global.MJ.Rules;
    AI = global.MJ.AI;
    Avatars = global.MJ.Avatars;
  }

  var CLAIM_PRIORITY = {
    hu: 3,
    minggang: 2,
    peng: 2,
    chi: 1,
    pass: 0
  };

  var DEFAULT_NAMES = ['玩家', '阿明 (AI)', '小美 (AI)', '老王 (AI)'];

  function MahjongEngine(options) {
    options = options || {};
    this.rng = typeof options.rng === 'function' ? options.rng : Math.random;
    this.baseCoins = typeof options.baseCoins === 'number' ? options.baseCoins : 300;
    this.fanCoins = typeof options.fanCoins === 'number' ? options.fanCoins : 100;
    this.stakeName = options.stakeName || '標準場';
    this.initialCoins = typeof options.initialCoins === 'number' ? options.initialCoins : 10000;

    this.phase = 'LOBBY'; // LOBBY | PLAYING | ROUND_OVER
    this.subPhase = 'IDLE'; // WAIT_DISCARD | WAIT_CLAIMS | WAIT_QIANG_GANG
    this.roundWind = 0; // 0:東 1:南 2:西 3:北
    this.dealerSeat = 0;
    this.lianZhuang = 0;
    this.roundNumber = 0;
    this.wall = [];
    this.turnSeat = 0;
    this.lastDrawTile = null;
    this.lastDiscard = null; // { seat, tile }
    this.pendingBuGang = null; // { seat, tile }
    this.pendingClaims = {}; // seat -> { options: [...], response: null | action }
    this.lastResult = null;
    this.lastEvent = null; // { type, seat, tile, text, ts }
    this.isFirstTurn = true;
    this.anyActionTaken = false;
    this.drawCountThisTurn = 0;
    this.gangDrawPending = false;
    this.lastActionWasSelfDraw = false;
    this.version = 0;

    this.seats = [];
    for (var i = 0; i < 4; i++) {
      var defAv = (Avatars && Avatars.BOT_AVATARS && Avatars.BOT_AVATARS[i])
        ? { id: Avatars.BOT_AVATARS[i].id, frame: Avatars.BOT_AVATARS[i].frame }
        : { id: 'jade-master', frame: 'gold' };
      this.seats.push({
        seat: i,
        name: DEFAULT_NAMES[i],
        avatar: defAv,
        personality: 'balanced',
        isBot: i !== 0,
        connected: i === 0,
        coins: this.initialCoins,
        hand: [],
        melds: [],
        flowers: [],
        discards: []
      });
    }
  }

  MahjongEngine.prototype.setStake = function (baseCoins, fanCoins, stakeName) {
    if (typeof baseCoins === 'number') this.baseCoins = baseCoins;
    if (typeof fanCoins === 'number') this.fanCoins = fanCoins;
    if (stakeName) this.stakeName = stakeName;
    this.version++;
  };

  MahjongEngine.prototype.setSeatBot = function (seatIndex, isBot, name) {
    var s = this.seats[seatIndex];
    if (!s) return;
    s.isBot = !!isBot;
    s.connected = !isBot;
    if (name) s.name = name;
    this.version++;
  };

  MahjongEngine.prototype.setSeatCoins = function (seatIndex, coins) {
    var s = this.seats[seatIndex];
    if (!s || typeof coins !== 'number' || !isFinite(coins)) return;
    s.coins = Math.round(coins);
    this.version++;
  };

  MahjongEngine.prototype.setSeatName = function (seatIndex, name) {
    var s = this.seats[seatIndex];
    if (!s || !name) return;
    s.name = name;
    this.version++;
  };

  MahjongEngine.prototype.setSeatAvatar = function (seatIndex, avatar) {
    var s = this.seats[seatIndex];
    if (!s || !avatar) return;
    var avId = avatar.id || s.avatar.id;
    var frId = avatar.frame || s.avatar.frame;
    var fxId = avatar.winEffect || (s.avatar && s.avatar.winEffect) || 'classic';
    var titleText = typeof avatar.title === 'string' ? avatar.title : ((s.avatar && s.avatar.title) || '');
    if (Avatars) {
      avId = Avatars.findAvatar(avId).id;
      frId = Avatars.findFrame(frId).id;
    }
    s.avatar = { id: avId, frame: frId, winEffect: fxId, title: titleText };
    this.version++;
  };

  MahjongEngine.prototype.setSeatPersonality = function (seatIndex, personality) {
    var s = this.seats[seatIndex];
    if (!s) return;
    s.personality = personality || 'balanced';
    this.version++;
  };

  MahjongEngine.prototype.getVisibleCounts = function () {
    var vis = new Array(34);
    for (var i = 0; i < 34; i++) vis[i] = 0;
    for (var s = 0; s < 4; s++) {
      var seat = this.seats[s];
      for (var d = 0; d < seat.discards.length; d++) {
        var dt = seat.discards[d];
        if (dt >= 0 && dt < 34) vis[dt]++;
      }
      for (var m = 0; m < seat.melds.length; m++) {
        var meld = seat.melds[m];
        if (meld.type === 'chi') {
          for (var c = 0; c < meld.tiles.length; c++) {
            if (meld.tiles[c] >= 0 && meld.tiles[c] < 34) vis[meld.tiles[c]]++;
          }
        } else if (meld.type === 'peng') {
          if (meld.tile >= 0 && meld.tile < 34) vis[meld.tile] += 3;
        } else if (meld.type === 'minggang' || meld.type === 'bugang') {
          if (meld.tile >= 0 && meld.tile < 34) vis[meld.tile] += 4;
        }
      }
    }
    return vis;
  };

  MahjongEngine.prototype.getSeatWind = function (seatIndex) {
    return (seatIndex - this.dealerSeat + 4) % 4;
  };

  MahjongEngine.prototype._drawFromTailAndReplaceFlowers = function (seatIndex) {
    var seat = this.seats[seatIndex];
    while (this.wall.length > Tiles.DEAD_WALL_COUNT) {
      var tile = this.wall.shift();
      if (Tiles.isFlower(tile)) {
        seat.flowers.push(tile);
        this.lastEvent = {
          type: 'flower',
          seat: seatIndex,
          tile: tile,
          text: seat.name + ' 補花：' + Tiles.tileMeta(tile).label,
          ts: Date.now()
        };
        // Draw replacement from tail (pop)
        continue;
      }
      return tile;
    }
    return null;
  };

  MahjongEngine.prototype._replaceFlowerFromTail = function (seatIndex) {
    var seat = this.seats[seatIndex];
    while (this.wall.length > 0) {
      var tile = this.wall.pop();
      if (Tiles.isFlower(tile)) {
        seat.flowers.push(tile);
        this.lastEvent = {
          type: 'flower',
          seat: seatIndex,
          tile: tile,
          text: seat.name + ' 補花：' + Tiles.tileMeta(tile).label,
          ts: Date.now()
        };
        continue;
      }
      return tile;
    }
    return null;
  };

  MahjongEngine.prototype._replaceInitialFlowers = function () {
    var replacedAny = true;
    var guard = 0;
    while (replacedAny && guard < 32) {
      replacedAny = false;
      guard++;
      for (var i = 0; i < 4; i++) {
        var seatIdx = (this.dealerSeat + i) % 4;
        var seat = this.seats[seatIdx];
        var nextHand = [];
        for (var h = 0; h < seat.hand.length; h++) {
          var t = seat.hand[h];
          if (Tiles.isFlower(t)) {
            seat.flowers.push(t);
            replacedAny = true;
            var rep = this._replaceFlowerFromTail(seatIdx);
            if (rep !== null) {
              nextHand.push(rep);
            }
          } else {
            nextHand.push(t);
          }
        }
        seat.hand = Tiles.sortHand(nextHand);
      }
    }
  };

  MahjongEngine.prototype.startRound = function (resetDealer) {
    if (resetDealer) {
      this.dealerSeat = 0;
      this.lianZhuang = 0;
      this.roundWind = 0;
      this.roundNumber = 0;
    }
    this.roundNumber++;
    this.phase = 'PLAYING';
    this.subPhase = 'WAIT_DISCARD';
    this.wall = Tiles.createWall(this.rng);
    this.lastDiscard = null;
    this.pendingBuGang = null;
    this.pendingClaims = {};
    this.lastResult = null;
    this.isFirstTurn = true;
    this.anyActionTaken = false;
    this.gangDrawPending = false;
    this.lastActionWasSelfDraw = true;
    this.lastDrawTile = null;

    for (var i = 0; i < 4; i++) {
      this.seats[i].hand = [];
      this.seats[i].melds = [];
      this.seats[i].flowers = [];
      this.seats[i].discards = [];
    }

    // Deal 16 tiles each (4 rounds of 4 tiles)
    for (var r = 0; r < 4; r++) {
      for (var s = 0; s < 4; s++) {
        var idx = (this.dealerSeat + s) % 4;
        for (var c = 0; c < 4; c++) {
          this.seats[idx].hand.push(this.wall.shift());
        }
      }
    }

    // Dealer draws 17th tile
    var dealerTile = this.wall.shift();
    this.seats[this.dealerSeat].hand.push(dealerTile);

    // Replace all flowers in deal order
    this._replaceInitialFlowers();

    this.turnSeat = this.dealerSeat;
    var dh = this.seats[this.dealerSeat].hand;
    this.lastDrawTile = dh.length > 0 ? dh[dh.length - 1] : null;
    this.lastEvent = {
      type: 'deal',
      seat: this.dealerSeat,
      tile: null,
      text: '第 ' + this.roundNumber + ' 局開始，莊家：' + this.seats[this.dealerSeat].name,
      ts: Date.now()
    };
    this.version++;
  };

  MahjongEngine.prototype._drawForTurn = function (seatIndex, fromTail) {
    if (this.wall.length <= Tiles.DEAD_WALL_COUNT) {
      this._finishDrawRound();
      return false;
    }

    var tile = fromTail ? this._replaceFlowerFromTail(seatIndex) : this._drawFromTailAndReplaceFlowers(seatIndex);
    if (tile === null) {
      this._finishDrawRound();
      return false;
    }

    var seat = this.seats[seatIndex];
    seat.hand.push(tile);
    this.turnSeat = seatIndex;
    this.lastDrawTile = tile;
    this.lastDiscard = null;
    this.pendingBuGang = null;
    this.pendingClaims = {};
    this.subPhase = 'WAIT_DISCARD';
    this.lastActionWasSelfDraw = true;
    this.gangDrawPending = !!fromTail;
    this.lastEvent = {
      type: 'draw',
      seat: seatIndex,
      tile: null,
      text: seat.name + (fromTail ? ' 槓後補牌' : ' 摸牌'),
      ts: Date.now()
    };
    this.version++;
    return true;
  };

  MahjongEngine.prototype._finishDrawRound = function () {
    this.phase = 'ROUND_OVER';
    this.subPhase = 'IDLE';
    this.pendingClaims = {};
    this.lastResult = {
      type: 'draw',
      winnerSeat: -1,
      loserSeat: -1,
      winTile: -1,
      isZiMo: false,
      totalFan: 0,
      items: [],
      baseCoins: this.baseCoins,
      fanCoins: this.fanCoins,
      payouts: [0, 0, 0, 0],
      updatedCoins: this.seats.map(function (s) { return s.coins; }),
      lianZhuang: this.lianZhuang,
      dealerSeat: this.dealerSeat
    };
    // Dealer stays on 臭莊
    this.lianZhuang++;
    this.lastEvent = {
      type: 'round_over',
      seat: -1,
      tile: null,
      text: '流局（臭莊）！莊家連莊',
      ts: Date.now()
    };
    this.version++;
  };

  MahjongEngine.prototype._finishHu = function (winnerSeat, loserSeat, winTile, isZiMo, flags) {
    flags = flags || {};
    var seat = this.seats[winnerSeat];
    var handForCalc = seat.hand.slice();
    if (!isZiMo) {
      handForCalc.push(winTile);
    }

    var isHaiDi = this.wall.length <= Tiles.DEAD_WALL_COUNT;
    var calc = Rules.calculateFan({
      handTiles: handForCalc,
      melds: seat.melds,
      flowers: seat.flowers,
      winTile: winTile,
      isZiMo: isZiMo,
      winnerSeat: winnerSeat,
      loserSeat: loserSeat,
      dealerSeat: this.dealerSeat,
      lianZhuang: this.lianZhuang,
      seatWind: this.getSeatWind(winnerSeat),
      roundWind: this.roundWind,
      baseCoins: this.baseCoins,
      fanCoins: this.fanCoins,
      isGangKai: !!flags.isGangKai,
      isQiangGang: !!flags.isQiangGang,
      isHaiDi: isHaiDi,
      isTianHu: !!flags.isTianHu,
      isDiHu: !!flags.isDiHu
    });

    // Apply virtual coin payouts
    for (var s = 0; s < 4; s++) {
      this.seats[s].coins += calc.payouts[s];
    }

    var prevDealer = this.dealerSeat;
    var prevLian = this.lianZhuang;
    if (winnerSeat === this.dealerSeat) {
      this.lianZhuang++;
    } else {
      this.dealerSeat = (this.dealerSeat + 1) % 4;
      this.lianZhuang = 0;
      if (this.dealerSeat === 0) {
        this.roundWind = (this.roundWind + 1) % 4;
      }
    }

    this.phase = 'ROUND_OVER';
    this.subPhase = 'IDLE';
    this.pendingClaims = {};
    this.pendingBuGang = null;

    this.lastResult = {
      type: isZiMo ? 'zimo' : 'hu',
      winnerSeat: winnerSeat,
      winnerName: seat.name,
      loserSeat: loserSeat,
      loserName: loserSeat >= 0 ? this.seats[loserSeat].name : '',
      winTile: winTile,
      isZiMo: isZiMo,
      isGangKai: !!flags.isGangKai,
      isQiangGang: !!flags.isQiangGang,
      totalFan: calc.totalFan,
      items: calc.items,
      baseCoins: calc.baseCoins,
      fanCoins: calc.fanCoins,
      unitWin: calc.unitWin,
      payouts: calc.payouts,
      updatedCoins: this.seats.map(function (st) { return st.coins; }),
      dealerSeat: prevDealer,
      lianZhuang: prevLian,
      nextDealerSeat: this.dealerSeat
    };

    this.lastEvent = {
      type: isZiMo ? 'zimo' : 'hu',
      seat: winnerSeat,
      tile: winTile,
      text: seat.name + (isZiMo ? ' 自摸！' : ' 胡牌！') + ' (' + calc.totalFan + ' 台)',
      ts: Date.now()
    };
    this.version++;
  };

  MahjongEngine.prototype.getSelfActions = function (seatIndex) {
    if (this.phase !== 'PLAYING' || this.subPhase !== 'WAIT_DISCARD' || this.turnSeat !== seatIndex) {
      return { canZiMo: false, anGang: [], buGang: [] };
    }
    var seat = this.seats[seatIndex];
    var counts = Rules.toCounts(seat.hand);
    var canZiMo = this.lastActionWasSelfDraw && Rules.canHu(counts, seat.melds.length);
    var anGang = this.lastActionWasSelfDraw ? Rules.canAnGang(seat.hand) : [];
    var buGang = this.lastActionWasSelfDraw ? Rules.canBuGang(seat.hand, seat.melds) : [];
    return { canZiMo: canZiMo, anGang: anGang, buGang: buGang };
  };

  MahjongEngine.prototype.actionDiscard = function (seatIndex, tile) {
    if (this.phase !== 'PLAYING' || this.subPhase !== 'WAIT_DISCARD') return false;
    if (this.turnSeat !== seatIndex) return false;
    var seat = this.seats[seatIndex];
    var idx = seat.hand.indexOf(tile);
    if (idx === -1) return false;

    seat.hand.splice(idx, 1);
    seat.hand = Tiles.sortHand(seat.hand);
    seat.discards.push(tile);
    this.lastDiscard = { seat: seatIndex, tile: tile };
    this.lastDrawTile = null;
    this.gangDrawPending = false;
    this.lastActionWasSelfDraw = false;
    if (seatIndex === this.dealerSeat && this.isFirstTurn) {
      this.isFirstTurn = false;
    }

    this.lastEvent = {
      type: 'discard',
      seat: seatIndex,
      tile: tile,
      text: seat.name + ' 打出 ' + Tiles.tileMeta(tile).label,
      ts: Date.now()
    };

    // Collect claims from other 3 seats
    this.pendingClaims = {};
    var nextSeat = (seatIndex + 1) % 4;
    var anyClaim = false;

    for (var offset = 1; offset <= 3; offset++) {
      var sIdx = (seatIndex + offset) % 4;
      var other = this.seats[sIdx];
      var opts = [];

      // Check Hu
      var c = Rules.toCounts(other.hand);
      c[tile]++;
      if (Rules.canHu(c, other.melds.length)) {
        opts.push({ type: 'hu', tile: tile });
      }
      // Check MingGang
      if (this.wall.length > Tiles.DEAD_WALL_COUNT && Rules.canMingGang(other.hand, tile)) {
        opts.push({ type: 'minggang', tile: tile });
      }
      // Check Peng
      if (Rules.canPeng(other.hand, tile)) {
        opts.push({ type: 'peng', tile: tile });
      }
      // Check Chi (only next seat)
      if (sIdx === nextSeat) {
        var chis = Rules.canChi(other.hand, tile);
        for (var ci = 0; ci < chis.length; ci++) {
          opts.push({ type: 'chi', tile: tile, tiles: chis[ci] });
        }
      }

      if (opts.length > 0) {
        this.pendingClaims[sIdx] = { options: opts, response: null };
        anyClaim = true;
      }
    }

    if (anyClaim) {
      this.subPhase = 'WAIT_CLAIMS';
      this.version++;
      return true;
    }

    // No claims -> next seat draws
    this._drawForTurn(nextSeat, false);
    return true;
  };

  MahjongEngine.prototype.actionZiMo = function (seatIndex) {
    var sa = this.getSelfActions(seatIndex);
    if (!sa.canZiMo) return false;
    var winTile = this.lastDrawTile !== null ? this.lastDrawTile : this.seats[seatIndex].hand[this.seats[seatIndex].hand.length - 1];
    this._finishHu(seatIndex, -1, winTile, true, {
      isGangKai: this.gangDrawPending,
      isTianHu: seatIndex === this.dealerSeat && this.isFirstTurn && !this.anyActionTaken
    });
    return true;
  };

  MahjongEngine.prototype.actionAnGang = function (seatIndex, tile) {
    var sa = this.getSelfActions(seatIndex);
    if (sa.anGang.indexOf(tile) === -1) return false;
    var seat = this.seats[seatIndex];
    var removed = 0;
    var nextHand = [];
    for (var i = 0; i < seat.hand.length; i++) {
      if (seat.hand[i] === tile && removed < 4) {
        removed++;
      } else {
        nextHand.push(seat.hand[i]);
      }
    }
    seat.hand = Tiles.sortHand(nextHand);
    seat.melds.push({ type: 'angang', tile: tile, tiles: [tile, tile, tile, tile], fromSeat: seatIndex });
    this.anyActionTaken = true;
    this.lastEvent = {
      type: 'angang',
      seat: seatIndex,
      tile: tile,
      text: seat.name + ' 暗槓！',
      ts: Date.now()
    };
    this._drawForTurn(seatIndex, true);
    return true;
  };

  MahjongEngine.prototype.actionBuGang = function (seatIndex, tile) {
    var sa = this.getSelfActions(seatIndex);
    if (sa.buGang.indexOf(tile) === -1) return false;
    var seat = this.seats[seatIndex];
    var idx = seat.hand.indexOf(tile);
    if (idx === -1) return false;

    // Check 搶槓 from other 3 seats
    this.pendingClaims = {};
    var anyHu = false;
    for (var offset = 1; offset <= 3; offset++) {
      var sIdx = (seatIndex + offset) % 4;
      var other = this.seats[sIdx];
      var c = Rules.toCounts(other.hand);
      c[tile]++;
      if (Rules.canHu(c, other.melds.length)) {
        this.pendingClaims[sIdx] = { options: [{ type: 'hu', tile: tile }], response: null };
        anyHu = true;
      }
    }

    if (anyHu) {
      this.pendingBuGang = { seat: seatIndex, tile: tile };
      this.subPhase = 'WAIT_QIANG_GANG';
      this.version++;
      return true;
    }

    this._executeBuGang(seatIndex, tile);
    return true;
  };

  MahjongEngine.prototype._executeBuGang = function (seatIndex, tile) {
    var seat = this.seats[seatIndex];
    var idx = seat.hand.indexOf(tile);
    if (idx !== -1) seat.hand.splice(idx, 1);
    for (var m = 0; m < seat.melds.length; m++) {
      if (seat.melds[m].type === 'peng' && seat.melds[m].tile === tile) {
        seat.melds[m].type = 'bugang';
        seat.melds[m].tiles = [tile, tile, tile, tile];
        break;
      }
    }
    this.pendingBuGang = null;
    this.anyActionTaken = true;
    this.lastEvent = {
      type: 'bugang',
      seat: seatIndex,
      tile: tile,
      text: seat.name + ' 加槓 ' + Tiles.tileMeta(tile).label,
      ts: Date.now()
    };
    this._drawForTurn(seatIndex, true);
  };

  MahjongEngine.prototype.actionClaim = function (seatIndex, action) {
    if (this.phase !== 'PLAYING') return false;
    if (this.subPhase !== 'WAIT_CLAIMS' && this.subPhase !== 'WAIT_QIANG_GANG') return false;
    var entry = this.pendingClaims[seatIndex];
    if (!entry || entry.response !== null) return false;

    if (!action || action.type === 'pass') {
      entry.response = { type: 'pass' };
    } else {
      // Validate action matches one of entry.options
      var valid = false;
      for (var i = 0; i < entry.options.length; i++) {
        var opt = entry.options[i];
        if (opt.type === action.type) {
          if (opt.type === 'chi') {
            if (action.tiles && opt.tiles[0] === action.tiles[0] && opt.tiles[1] === action.tiles[1]) {
              valid = opt;
              break;
            }
          } else {
            valid = opt;
            break;
          }
        }
      }
      if (!valid) return false;
      entry.response = valid;
    }

    // Check if all pending seats responded (or short-circuit if impossible to beat)
    var seats = Object.keys(this.pendingClaims);
    for (var k = 0; k < seats.length; k++) {
      if (this.pendingClaims[seats[k]].response === null) {
        this.version++;
        return true;
      }
    }

    this._resolvePendingClaims();
    return true;
  };

  MahjongEngine.prototype._resolvePendingClaims = function () {
    var originSeat = this.subPhase === 'WAIT_QIANG_GANG'
      ? (this.pendingBuGang ? this.pendingBuGang.seat : this.turnSeat)
      : (this.lastDiscard ? this.lastDiscard.seat : this.turnSeat);
    var tile = this.subPhase === 'WAIT_QIANG_GANG'
      ? (this.pendingBuGang ? this.pendingBuGang.tile : -1)
      : (this.lastDiscard ? this.lastDiscard.tile : -1);

    // Choose highest priority claim; break ties by closest seat after originSeat
    var bestSeat = -1;
    var bestAction = null;
    var bestPriority = 0;

    for (var offset = 1; offset <= 3; offset++) {
      var sIdx = (originSeat + offset) % 4;
      var entry = this.pendingClaims[sIdx];
      if (!entry || !entry.response) continue;
      var prio = CLAIM_PRIORITY[entry.response.type] || 0;
      if (prio > bestPriority) {
        bestPriority = prio;
        bestSeat = sIdx;
        bestAction = entry.response;
      }
    }

    var wasQiangGang = this.subPhase === 'WAIT_QIANG_GANG';
    this.pendingClaims = {};

    if (!bestAction || bestPriority === 0) {
      if (wasQiangGang && this.pendingBuGang) {
        this._executeBuGang(this.pendingBuGang.seat, this.pendingBuGang.tile);
      } else {
        this._drawForTurn((originSeat + 1) % 4, false);
      }
      return;
    }

    var claimant = this.seats[bestSeat];
    if (bestAction.type === 'hu') {
      if (!wasQiangGang) {
        // Remove claimed tile from discarder's visible discards
        var discSeat = this.seats[originSeat];
        if (discSeat.discards.length > 0 && discSeat.discards[discSeat.discards.length - 1] === tile) {
          discSeat.discards.pop();
        }
      }
      this._finishHu(bestSeat, originSeat, tile, false, {
        isQiangGang: wasQiangGang,
        isDiHu: !this.anyActionTaken && this.isFirstTurn === false && this.seats[this.dealerSeat].discards.length === 1 && originSeat === this.dealerSeat
      });
      return;
    }

    // Remove tile from discarder's discards
    var origin = this.seats[originSeat];
    if (origin.discards.length > 0 && origin.discards[origin.discards.length - 1] === tile) {
      origin.discards.pop();
    }
    this.anyActionTaken = true;
    this.lastDiscard = null;
    this.lastDrawTile = null;

    if (bestAction.type === 'minggang') {
      var rem = 0;
      var nh = [];
      for (var g = 0; g < claimant.hand.length; g++) {
        if (claimant.hand[g] === tile && rem < 3) rem++;
        else nh.push(claimant.hand[g]);
      }
      claimant.hand = Tiles.sortHand(nh);
      claimant.melds.push({ type: 'minggang', tile: tile, tiles: [tile, tile, tile, tile], fromSeat: originSeat });
      this.lastEvent = {
        type: 'minggang',
        seat: bestSeat,
        tile: tile,
        text: claimant.name + ' 槓 ' + Tiles.tileMeta(tile).label + '！',
        ts: Date.now()
      };
      this._drawForTurn(bestSeat, true);
      return;
    }

    if (bestAction.type === 'peng') {
      var prem = 0;
      var ph = [];
      for (var p = 0; p < claimant.hand.length; p++) {
        if (claimant.hand[p] === tile && prem < 2) prem++;
        else ph.push(claimant.hand[p]);
      }
      claimant.hand = Tiles.sortHand(ph);
      claimant.melds.push({ type: 'peng', tile: tile, tiles: [tile, tile, tile], fromSeat: originSeat });
      this.turnSeat = bestSeat;
      this.subPhase = 'WAIT_DISCARD';
      this.lastActionWasSelfDraw = false;
      this.lastEvent = {
        type: 'peng',
        seat: bestSeat,
        tile: tile,
        text: claimant.name + ' 碰 ' + Tiles.tileMeta(tile).label + '！',
        ts: Date.now()
      };
      this.version++;
      return;
    }

    if (bestAction.type === 'chi') {
      var pair = bestAction.tiles.slice();
      for (var ci = 0; ci < pair.length; ci++) {
        var idx = claimant.hand.indexOf(pair[ci]);
        if (idx !== -1) claimant.hand.splice(idx, 1);
      }
      var chiTiles = [pair[0], pair[1], tile].sort(function (a, b) { return a - b; });
      claimant.hand = Tiles.sortHand(claimant.hand);
      claimant.melds.push({ type: 'chi', tile: tile, tiles: chiTiles, fromSeat: originSeat });
      this.turnSeat = bestSeat;
      this.subPhase = 'WAIT_DISCARD';
      this.lastActionWasSelfDraw = false;
      this.lastEvent = {
        type: 'chi',
        seat: bestSeat,
        tile: tile,
        text: claimant.name + ' 吃 ' + Tiles.tileMeta(tile).label + '！',
        ts: Date.now()
      };
      this.version++;
    }
  };

  MahjongEngine.prototype.stepBots = function () {
    if (this.phase !== 'PLAYING') return false;

    if (this.subPhase === 'WAIT_CLAIMS' || this.subPhase === 'WAIT_QIANG_GANG') {
      var acted = false;
      var keys = Object.keys(this.pendingClaims);
      for (var i = 0; i < keys.length; i++) {
        var sIdx = parseInt(keys[i], 10);
        var seat = this.seats[sIdx];
        var entry = this.pendingClaims[sIdx];
        if (!seat.isBot || !entry || entry.response !== null) continue;
        var choice = AI.chooseClaim(
          entry.options,
          seat.hand,
          seat.melds,
          this.getSeatWind(sIdx),
          this.roundWind,
          seat.personality
        );
        this.actionClaim(sIdx, choice);
        acted = true;
        // Re-check phase in case claim resolution ended round or changed subPhase
        if (this.phase !== 'PLAYING' || (this.subPhase !== 'WAIT_CLAIMS' && this.subPhase !== 'WAIT_QIANG_GANG')) {
          break;
        }
      }
      return acted;
    }

    if (this.subPhase === 'WAIT_DISCARD') {
      var cur = this.seats[this.turnSeat];
      if (!cur || !cur.isBot) return false;
      var sa = this.getSelfActions(this.turnSeat);
      var selfAct = AI.chooseSelfAction(cur.hand, cur.melds, sa.canZiMo, sa.anGang, sa.buGang);
      if (selfAct) {
        if (selfAct.type === 'zimo') return this.actionZiMo(this.turnSeat);
        if (selfAct.type === 'angang') return this.actionAnGang(this.turnSeat, selfAct.tile);
        if (selfAct.type === 'bugang') return this.actionBuGang(this.turnSeat, selfAct.tile);
      }
      var discard = AI.chooseDiscard(
        cur.hand,
        cur.melds,
        this.getVisibleCounts(),
        this.getSeatWind(this.turnSeat),
        this.roundWind,
        cur.personality
      );
      return this.actionDiscard(this.turnSeat, discard);
    }

    return false;
  };

  MahjongEngine.prototype.getStateForSeat = function (viewerSeat) {
    var revealAll = this.phase === 'ROUND_OVER';
    var selfActions = this.getSelfActions(viewerSeat);
    var myClaimEntry = this.pendingClaims[viewerSeat];
    var myClaimOptions = (myClaimEntry && myClaimEntry.response === null) ? myClaimEntry.options : null;

    var myHand = this.seats[viewerSeat] ? this.seats[viewerSeat].hand : [];
    var myMelds = this.seats[viewerSeat] ? this.seats[viewerSeat].melds : [];
    var tingMap = {};
    var currentWaits = [];
    if (this.phase === 'PLAYING' && this.seats[viewerSeat]) {
      var counts = Rules.toCounts(myHand);
      if (this.subPhase === 'WAIT_DISCARD' && this.turnSeat === viewerSeat) {
        tingMap = Rules.getDiscardTingMap(myHand, myMelds.length);
      } else {
        currentWaits = Rules.getTingTiles(counts, myMelds.length);
      }
    }

    var seatsView = [];
    for (var i = 0; i < 4; i++) {
      var s = this.seats[i];
      var showHand = i === viewerSeat || revealAll;
      seatsView.push({
        seat: i,
        name: s.name,
        avatar: s.avatar
          ? { id: s.avatar.id, frame: s.avatar.frame, winEffect: s.avatar.winEffect || 'classic', title: s.avatar.title || '' }
          : { id: 'jade-master', frame: 'gold', winEffect: 'classic', title: '' },
        personality: s.personality || 'balanced',
        isBot: s.isBot,
        connected: s.connected,
        coins: s.coins,
        seatWind: this.getSeatWind(i),
        handCount: s.hand.length,
        hand: showHand ? s.hand.slice() : null,
        melds: s.melds.map(function (m) {
          return {
            type: m.type,
            tile: m.tile,
            tiles: m.tiles.slice(),
            fromSeat: m.fromSeat,
            hidden: m.type === 'angang' && !showHand
          };
        }),
        flowers: s.flowers.slice(),
        discards: s.discards.slice()
      });
    }

    return {
      version: this.version,
      viewerSeat: viewerSeat,
      phase: this.phase,
      subPhase: this.subPhase,
      roundWind: this.roundWind,
      roundNumber: this.roundNumber,
      dealerSeat: this.dealerSeat,
      lianZhuang: this.lianZhuang,
      turnSeat: this.turnSeat,
      wallRemaining: Math.max(0, this.wall.length - Tiles.DEAD_WALL_COUNT),
      wallTotalLeft: this.wall.length,
      baseCoins: this.baseCoins,
      fanCoins: this.fanCoins,
      stakeName: this.stakeName,
      lastDrawTile: this.turnSeat === viewerSeat ? this.lastDrawTile : null,
      lastDiscard: this.lastDiscard,
      lastEvent: this.lastEvent,
      lastResult: this.lastResult,
      selfActions: selfActions,
      claimOptions: myClaimOptions,
      tingMap: tingMap,
      currentWaits: currentWaits,
      visibleCounts: this.getVisibleCounts(),
      waitingForClaim: this.subPhase === 'WAIT_CLAIMS' || this.subPhase === 'WAIT_QIANG_GANG',
      seats: seatsView
    };
  };

  var api = {
    MahjongEngine: MahjongEngine
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  }
  if (typeof global !== 'undefined') {
    global.MJ = global.MJ || {};
    global.MJ.Engine = api;
  }
})(typeof window !== 'undefined' ? window : globalThis);
