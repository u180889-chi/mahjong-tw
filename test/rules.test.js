'use strict';

var assert = require('assert');
var Tiles = require('../js/tiles.js');
var Rules = require('../js/rules.js');
var AI = require('../js/ai.js');
var Wallet = require('../js/wallet.js');
var Shop = require('../js/shop.js');
var Avatars = require('../js/avatars.js');
var MahjongEngine = require('../js/engine.js').MahjongEngine;

function test(name, fn) {
  try {
    fn();
    console.log('PASS:', name);
  } catch (err) {
    console.error('FAIL:', name);
    console.error(err);
    process.exitCode = 1;
  }
}

function sum(arr) {
  return arr.reduce(function (a, b) { return a + b; }, 0);
}

test('Wall has 144 tiles with 8 flowers and 4 copies of each base tile', function () {
  var wall = Tiles.createWall();
  assert.strictEqual(wall.length, 144);
  var counts = {};
  wall.forEach(function (t) { counts[t] = (counts[t] || 0) + 1; });
  for (var id = 0; id < 34; id++) {
    assert.strictEqual(counts[id], 4, 'base tile ' + id + ' should appear 4 times');
  }
  for (var f = 34; f < 42; f++) {
    assert.strictEqual(counts[f], 1, 'flower ' + f + ' should appear 1 time');
  }
});

test('canHu and getTingTiles basic 16-tile hands', function () {
  // 123m 456m 789m 123p 456s 11z (17 tiles)
  var hand = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 21, 22, 23, 27, 27];
  assert.strictEqual(Rules.canHu(Rules.toCounts(hand), 0), true);

  // Remove one 1z (27) -> waiting for 27
  var hand16 = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 21, 22, 23, 27];
  var waits = Rules.getTingTiles(Rules.toCounts(hand16), 0);
  assert.deepStrictEqual(waits, [27]);

  // Non-winning hand
  var bad = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 21, 22, 23, 27, 28];
  assert.strictEqual(Rules.canHu(Rules.toCounts(bad), 0), false);
});

test('canChi / canPeng / canMingGang / canAnGang / canBuGang', function () {
  // Chi test (no wrap-around across suits)
  var chiHand = [0, 1, 8, 9, 10]; // 1m, 2m, 9m, 1p, 2p
  assert.deepStrictEqual(Rules.canChi(chiHand, 2), [[0, 1]]);
  assert.deepStrictEqual(Rules.canChi(chiHand, 7), []); // 9m + 1p must NOT wrap

  assert.strictEqual(Rules.canPeng([5, 5, 6], 5), true);
  assert.strictEqual(Rules.canPeng([5, 6, 7], 5), false);
  assert.strictEqual(Rules.canMingGang([5, 5, 5, 6], 5), true);
  assert.deepStrictEqual(Rules.canAnGang([5, 5, 5, 5, 6]), [5]);
  assert.deepStrictEqual(Rules.canBuGang([5, 6], [{ type: 'peng', tile: 5, tiles: [5, 5, 5] }]), [5]);
});

test('calculateFan covers 門清一摸三, 碰碰胡, 清一色, 混一色, 三元牌, 花槓, 莊家連莊, 平胡', function () {
  // 門清一摸三 + 莊家連1
  var r1 = Rules.calculateFan({
    handTiles: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 21, 22, 23, 27, 27],
    melds: [],
    flowers: [],
    winTile: 27,
    isZiMo: true,
    winnerSeat: 0,
    loserSeat: -1,
    dealerSeat: 0,
    lianZhuang: 1,
    seatWind: 0,
    roundWind: 0,
    baseCoins: 300,
    fanCoins: 100
  });
  assert.strictEqual(sum(r1.payouts), 0);
  assert.ok(r1.items.some(function (i) { return i.name === '門清一摸三'; }));
  assert.ok(r1.items.some(function (i) { return i.name === '連1拉1'; }));

  // 清一色 + 碰碰胡 (all 萬 triplets)
  var r2 = Rules.calculateFan({
    handTiles: [0, 0, 0, 1, 1, 1, 2, 2, 2, 3, 3, 3, 4, 4, 4, 5, 5],
    melds: [],
    flowers: [],
    winTile: 5,
    isZiMo: false,
    winnerSeat: 1,
    loserSeat: 2,
    dealerSeat: 0,
    lianZhuang: 0,
    seatWind: 1,
    roundWind: 0,
    baseCoins: 1000,
    fanCoins: 300
  });
  assert.strictEqual(sum(r2.payouts), 0);
  assert.ok(r2.items.some(function (i) { return i.name === '清一色'; }));
  assert.ok(r2.items.some(function (i) { return i.name === '碰碰胡'; }));
  assert.strictEqual(r2.payouts[1], -r2.payouts[2]);
  assert.strictEqual(r2.payouts[1], 1000 + r2.totalFan * 300);

  // 混一色 + 大三元 + 花槓 (春夏秋冬) + 正花 (春 for seatWind 0)
  var r3 = Rules.calculateFan({
    handTiles: [0, 1, 2, 3, 4, 5, 31, 31, 31, 32, 32, 32, 33, 33, 33, 6, 6],
    melds: [],
    flowers: [34, 35, 36, 37],
    winTile: 6,
    isZiMo: false,
    winnerSeat: 0,
    loserSeat: 3,
    dealerSeat: 0,
    lianZhuang: 0,
    seatWind: 0,
    roundWind: 0,
    baseCoins: 100,
    fanCoins: 50
  });
  assert.strictEqual(sum(r3.payouts), 0);
  assert.ok(r3.items.some(function (i) { return i.name === '混一色'; }));
  assert.ok(r3.items.some(function (i) { return i.name === '大三元'; }));
  assert.ok(r3.items.some(function (i) { return i.name === '花槓（春夏秋冬）'; }));
  assert.ok(r3.items.some(function (i) { return i.name === '正花（春）'; }));

  // 平胡 (all sequences, no honors, no flowers, non-zimo, non-unique wait)
  var r4 = Rules.calculateFan({
    handTiles: [1, 2, 3, 4, 5, 6, 10, 11, 12, 19, 20, 21, 22, 23, 24, 15, 15],
    melds: [],
    flowers: [],
    winTile: 1, // waits 1 or 4 (two-sided wait)
    isZiMo: false,
    winnerSeat: 2,
    loserSeat: 3,
    dealerSeat: 0,
    lianZhuang: 0,
    seatWind: 2,
    roundWind: 0,
    baseCoins: 300,
    fanCoins: 100
  });
  assert.strictEqual(sum(r4.payouts), 0);
  assert.ok(r4.items.some(function (i) { return i.name === '平胡'; }));
});

test('Wallet updates, history, and relief top-up (< 1000)', function () {
  var w = Wallet.reset();
  assert.strictEqual(w.coins, 10000);
  assert.strictEqual(Wallet.canClaimRelief(), false);

  w = Wallet.applyDelta(-9200, { outcome: 'loss', label: '測試輸局', stake: '豪客場' });
  assert.strictEqual(w.coins, 800);
  assert.strictEqual(w.losses, 1);
  assert.strictEqual(Wallet.canClaimRelief(), true);

  var relief = Wallet.claimRelief();
  assert.strictEqual(relief.ok, true);
  assert.strictEqual(relief.added, 5000);
  assert.strictEqual(relief.data.coins, 5800);
  assert.strictEqual(Wallet.canClaimRelief(), false);

  var relief2 = Wallet.claimRelief();
  assert.strictEqual(relief2.ok, false);
  Wallet.reset();
});

test('20 full headless 4-AI rounds conserve total virtual coins and never deadlock', function () {
  var eng = new MahjongEngine({ baseCoins: 300, fanCoins: 100, stakeName: '標準場', initialCoins: 10000 });
  for (var i = 0; i < 4; i++) eng.setSeatBot(i, true, 'AI-' + i);

  var expectedTotal = 40000;
  var wins = 0, draws = 0;

  for (var round = 0; round < 20; round++) {
    eng.startRound(false);
    // Verify initial hand counts (dealer 17, others 16, no flowers in hand)
    for (var s = 0; s < 4; s++) {
      var expectedHand = s === eng.dealerSeat ? 17 : 16;
      assert.strictEqual(eng.seats[s].hand.length, expectedHand, 'round ' + round + ' seat ' + s);
      eng.seats[s].hand.forEach(function (t) {
        assert.strictEqual(Tiles.isFlower(t), false, 'no unreplaced flower allowed');
      });
    }

    var guard = 0;
    while (eng.phase === 'PLAYING' && guard < 600) {
      var acted = eng.stepBots();
      assert.strictEqual(acted, true, 'AI must always progress game state');
      guard++;
    }

    assert.strictEqual(eng.phase, 'ROUND_OVER', 'round ' + round + ' must terminate');
    var totalCoins = sum(eng.seats.map(function (st) { return st.coins; }));
    assert.strictEqual(totalCoins, expectedTotal, 'coins must be conserved in round ' + round);
    assert.strictEqual(sum(eng.lastResult.payouts), 0, 'payouts must sum to zero');
    if (eng.lastResult.type === 'draw') draws++;
    else wins++;
  }

  console.log('   Simulated 20 rounds -> wins:', wins, 'draws:', draws);
});

test('Multiplayer seat-filling and mid-game disconnect AI takeover', function () {
  var eng = new MahjongEngine({ baseCoins: 100, fanCoins: 50, stakeName: '休閒場', initialCoins: 10000 });
  // 2 humans + 2 AI bots
  eng.setSeatBot(0, false, 'Host');
  eng.setSeatBot(1, false, 'Friend');
  eng.setSeatBot(2, true, 'Bot2');
  eng.setSeatBot(3, true, 'Bot3');
  eng.startRound(true);

  // Verify sanitized view hides opponent hands during PLAYING
  var view1 = eng.getStateForSeat(1);
  assert.strictEqual(view1.seats[0].hand, null);
  assert.ok(Array.isArray(view1.seats[1].hand));
  assert.strictEqual(view1.seats[2].hand, null);

  // Simulate Friend disconnecting mid-game -> AI takes over
  eng.setSeatBot(1, true, 'AI-Takeover');
  eng.setSeatBot(0, true, 'AI-Host');
  var guard = 0;
  while (eng.phase === 'PLAYING' && guard < 600) {
    assert.strictEqual(eng.stepBots(), true);
    guard++;
  }
  assert.strictEqual(eng.phase, 'ROUND_OVER');
  assert.strictEqual(sum(eng.seats.map(function (s) { return s.coins; })), 40000);
});

test('Avatars profile persistence and engine avatar propagation', function () {
  assert.strictEqual(Avatars.AVATARS.length, 12); // 8 free + 4 VIP
  assert.strictEqual(Avatars.FRAMES.length, 7); // 4 free + 3 animated VIP

  var p = Avatars.saveProfile({ name: '阿豪', avatarId: 'lucky-cat', frameId: 'crimson' });
  assert.strictEqual(p.name, '阿豪');
  assert.strictEqual(p.avatarId, 'lucky-cat');
  assert.strictEqual(p.frameId, 'crimson');

  var loaded = Avatars.loadProfile();
  assert.deepStrictEqual(loaded, p);

  var html = Avatars.renderAvatarHtml({ id: 'lucky-cat', frame: 'crimson' }, 'avatar-md');
  assert.ok(html.indexOf('frame-crimson') >= 0);
  assert.ok(html.indexOf('<svg') >= 0);

  var eng = new MahjongEngine();
  eng.setSeatAvatar(0, { id: 'lucky-cat', frame: 'crimson', winEffect: 'dragon-roar' });
  eng.setSeatAvatar(1, { id: 'nonexistent', frame: 'invalid' });
  var state = eng.getStateForSeat(0);
  assert.deepStrictEqual(state.seats[0].avatar, { id: 'lucky-cat', frame: 'crimson', winEffect: 'dragon-roar', title: '' });
  assert.deepStrictEqual(state.seats[1].avatar, { id: Avatars.AVATARS[0].id, frame: Avatars.FRAMES[0].id, winEffect: 'classic', title: '' });
});

test('Wallet.spendCoins and Shop buy/equip/validation', function () {
  Wallet.reset();
  Shop.resetShop();
  assert.strictEqual(Shop.isOwned('table', 'emerald'), true);
  assert.strictEqual(Shop.isOwned('table', 'imperial-red'), false);

  // Spend without incrementing losses
  var sp = Wallet.spendCoins(1000, '測試消費');
  assert.strictEqual(sp.ok, true);
  assert.strictEqual(sp.data.coins, 9000);
  assert.strictEqual(sp.data.losses, 0);

  // Reject insufficient spend
  var badSpend = Wallet.spendCoins(99999, '買不起');
  assert.strictEqual(badSpend.ok, false);
  assert.strictEqual(Wallet.load().coins, 9000);

  // Buy table theme (3000) -> 6000 left, auto-equipped
  var b1 = Shop.buyItem('table', 'imperial-red', Wallet);
  assert.strictEqual(b1.ok, true);
  assert.strictEqual(Wallet.load().coins, 6000);
  assert.strictEqual(Shop.isOwned('table', 'imperial-red'), true);
  assert.strictEqual(Shop.getEquipped().table, 'imperial-red');

  // Prevent double-buy
  var dup = Shop.buyItem('table', 'imperial-red', Wallet);
  assert.strictEqual(dup.ok, false);

  // Reject unaffordable VIP item (25000)
  var tooExp = Shop.buyItem('avatar', 'jade-emperor', Wallet);
  assert.strictEqual(tooExp.ok, false);
  assert.strictEqual(Shop.isOwned('avatar', 'jade-emperor'), false);
  assert.strictEqual(Wallet.load().coins, 6000);

  // Equip back to free emerald
  var eq = Shop.equipItem('table', 'emerald');
  assert.strictEqual(eq.ok, true);
  assert.strictEqual(Shop.getEquipped().table, 'emerald');

  // Verify new Stage 4 themes & tile back exist
  assert.ok(Shop.getItem('table', 'starry-marble'));
  assert.ok(Shop.getItem('table', 'neon-cyber'));
  assert.ok(Shop.getItem('tileBack', 'vintage-bamboo'));

  // Unlock & toggle legendary AI
  Wallet.reset();
  Shop.resetShop();
  var aiBuy = Shop.buyItem('ai', 'flush-maniac', Wallet);
  assert.strictEqual(aiBuy.ok, true);
  assert.strictEqual(Wallet.load().coins, 4000);
  assert.ok(Shop.getEquipped().aiRoster.indexOf('flush-maniac') >= 0);
  var tog = Shop.toggleAiRoster('flush-maniac');
  assert.strictEqual(tog.active, false);
  var tog2 = Shop.toggleAiRoster('flush-maniac');
  assert.strictEqual(tog2.active, true);

  // Lucky title gacha: 1st draw grants title (-1000), forced duplicate refunds +400
  var g1 = Shop.spinTitleGacha(Wallet, function () { return 0; });
  assert.strictEqual(g1.ok, true);
  assert.strictEqual(g1.isDuplicate, false);
  assert.strictEqual(Wallet.load().coins, 3000);
  assert.strictEqual(Shop.isOwned('title', g1.title.id), true);

  var g2 = Shop.spinTitleGacha(Wallet, function () { return 0; });
  assert.strictEqual(g2.ok, true);
  assert.strictEqual(g2.isDuplicate, true);
  assert.strictEqual(g2.refund, 400);
  assert.strictEqual(Wallet.load().coins, 2400);

  Wallet.reset();
  Shop.resetShop();
});

test('AI personalities (flush / rusher / taunter) and visibleCounts in state view', function () {
  // Flush AI avoids off-suit chi
  var flushHand = [0, 1, 2, 3, 4, 5, 6, 7, 10, 11, 27, 27, 28, 28, 29, 29];
  var offSuitChi = [{ type: 'chi', tile: 12, tiles: [10, 11] }];
  assert.strictEqual(AI.chooseClaim(offSuitChi, flushHand, [], 0, 0, 'flush').type, 'pass');

  // Rusher AI eagerly takes chi
  var rusherChoice = AI.chooseClaim(offSuitChi, flushHand, [], 0, 0, 'rusher');
  assert.strictEqual(rusherChoice.type, 'chi');

  // 20-round mixed-personality headless simulation + visibleCounts check
  var eng = new MahjongEngine({ baseCoins: 300, fanCoins: 100, initialCoins: 10000 });
  var roles = ['balanced', 'flush', 'rusher', 'taunter'];
  for (var i = 0; i < 4; i++) {
    eng.setSeatBot(i, true, 'AI-' + roles[i]);
    eng.setSeatPersonality(i, roles[i]);
  }
  for (var r = 0; r < 10; r++) {
    eng.startRound(false);
    var st = eng.getStateForSeat(0);
    assert.ok(Array.isArray(st.visibleCounts) && st.visibleCounts.length === 34);
    assert.strictEqual(st.seats[1].personality, 'flush');
    var guard = 0;
    while (eng.phase === 'PLAYING' && guard < 600) {
      assert.strictEqual(eng.stepBots(), true);
      guard++;
    }
    assert.strictEqual(eng.phase, 'ROUND_OVER');
    assert.strictEqual(sum(eng.seats.map(function (s) { return s.coins; })), 40000);
  }
});
