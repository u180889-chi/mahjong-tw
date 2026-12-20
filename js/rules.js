(function (global) {
  'use strict';

  var Tiles;
  if (typeof module !== 'undefined' && module.exports) {
    Tiles = require('./tiles.js');
  } else {
    Tiles = global.MJ.Tiles;
  }

  function toCounts(tiles) {
    var counts = new Array(34);
    for (var i = 0; i < 34; i++) counts[i] = 0;
    for (var j = 0; j < tiles.length; j++) {
      var t = tiles[j];
      if (t >= 0 && t < 34) counts[t]++;
    }
    return counts;
  }

  function sumCounts(counts) {
    var s = 0;
    for (var i = 0; i < 34; i++) s += counts[i];
    return s;
  }

  function findFirst(counts) {
    for (var i = 0; i < 34; i++) {
      if (counts[i] > 0) return i;
    }
    return -1;
  }

  function canFormSets(counts, setsNeeded) {
    if (setsNeeded === 0) return sumCounts(counts) === 0;
    var i = findFirst(counts);
    if (i === -1) return false;

    // Try triplet
    if (counts[i] >= 3) {
      counts[i] -= 3;
      if (canFormSets(counts, setsNeeded - 1)) {
        counts[i] += 3;
        return true;
      }
      counts[i] += 3;
    }

    // Try sequence (only for suited tiles, rank 1..7)
    if (i < 27 && (i % 9) <= 6 && counts[i + 1] > 0 && counts[i + 2] > 0) {
      counts[i]--;
      counts[i + 1]--;
      counts[i + 2]--;
      if (canFormSets(counts, setsNeeded - 1)) {
        counts[i]++;
        counts[i + 1]++;
        counts[i + 2]++;
        return true;
      }
      counts[i]++;
      counts[i + 1]++;
      counts[i + 2]++;
    }

    return false;
  }

  function canHu(counts, openMeldCount) {
    var neededSets = 5 - (openMeldCount || 0);
    if (neededSets < 0) return false;
    var expected = neededSets * 3 + 2;
    if (sumCounts(counts) !== expected) return false;

    var c = counts.slice();
    for (var i = 0; i < 34; i++) {
      if (c[i] >= 2) {
        c[i] -= 2;
        if (canFormSets(c, neededSets)) {
          return true;
        }
        c[i] += 2;
      }
    }
    return false;
  }

  function decomposeSets(counts, setsNeeded, currentSets, results, seen, pair) {
    if (setsNeeded === 0) {
      if (sumCounts(counts) === 0) {
        var sorted = currentSets.slice().sort(function (a, b) {
          if (a.type !== b.type) return a.type < b.type ? -1 : 1;
          return a.tiles[0] - b.tiles[0];
        });
        var key = pair + '|' + sorted.map(function (s) {
          return s.type + s.tiles[0];
        }).join(',');
        if (!seen[key]) {
          seen[key] = true;
          results.push({ pair: pair, sets: sorted });
        }
      }
      return;
    }

    var i = findFirst(counts);
    if (i === -1) return;

    if (counts[i] >= 3) {
      counts[i] -= 3;
      currentSets.push({ type: 'tri', tiles: [i, i, i] });
      decomposeSets(counts, setsNeeded - 1, currentSets, results, seen, pair);
      currentSets.pop();
      counts[i] += 3;
    }

    if (i < 27 && (i % 9) <= 6 && counts[i + 1] > 0 && counts[i + 2] > 0) {
      counts[i]--;
      counts[i + 1]--;
      counts[i + 2]--;
      currentSets.push({ type: 'seq', tiles: [i, i + 1, i + 2] });
      decomposeSets(counts, setsNeeded - 1, currentSets, results, seen, pair);
      currentSets.pop();
      counts[i]++;
      counts[i + 1]++;
      counts[i + 2]++;
    }
  }

  function decomposeHu(counts, openMeldCount) {
    var neededSets = 5 - (openMeldCount || 0);
    if (neededSets < 0) return [];
    var expected = neededSets * 3 + 2;
    if (sumCounts(counts) !== expected) return [];

    var c = counts.slice();
    var results = [];
    var seen = {};
    for (var i = 0; i < 34; i++) {
      if (c[i] >= 2) {
        c[i] -= 2;
        decomposeSets(c, neededSets, [], results, seen, i);
        c[i] += 2;
      }
    }
    return results;
  }

  function getTingTiles(counts16, openMeldCount) {
    var neededSets = 5 - (openMeldCount || 0);
    var expected = neededSets * 3 + 1;
    if (sumCounts(counts16) !== expected) return [];

    var waits = [];
    var c = counts16.slice();
    for (var t = 0; t < 34; t++) {
      if (c[t] >= 4) continue;
      c[t]++;
      if (canHu(c, openMeldCount)) {
        waits.push(t);
      }
      c[t]--;
    }
    return waits;
  }

  function getDiscardTingMap(handTiles, openMeldCount) {
    var counts = toCounts(handTiles);
    var neededSets = 5 - (openMeldCount || 0);
    var expected = neededSets * 3 + 2;
    if (sumCounts(counts) !== expected) return {};

    var map = {};
    for (var t = 0; t < 34; t++) {
      if (counts[t] <= 0) continue;
      counts[t]--;
      var waits = getTingTiles(counts, openMeldCount);
      if (waits.length > 0) {
        map[t] = waits;
      }
      counts[t]++;
    }
    return map;
  }

  function canChi(handTiles, tile) {
    if (!Tiles.isSuit(tile)) return [];
    var rank = tile % 9;
    var base = tile - rank;
    var counts = toCounts(handTiles);
    var combos = [];

    // [tile-2, tile-1, tile]
    if (rank >= 2 && counts[base + rank - 2] > 0 && counts[base + rank - 1] > 0) {
      combos.push([base + rank - 2, base + rank - 1]);
    }
    // [tile-1, tile, tile+1]
    if (rank >= 1 && rank <= 7 && counts[base + rank - 1] > 0 && counts[base + rank + 1] > 0) {
      combos.push([base + rank - 1, base + rank + 1]);
    }
    // [tile, tile+1, tile+2]
    if (rank <= 6 && counts[base + rank + 1] > 0 && counts[base + rank + 2] > 0) {
      combos.push([base + rank + 1, base + rank + 2]);
    }
    return combos;
  }

  function canPeng(handTiles, tile) {
    if (tile < 0 || tile >= 34) return false;
    var c = 0;
    for (var i = 0; i < handTiles.length; i++) {
      if (handTiles[i] === tile) c++;
    }
    return c >= 2;
  }

  function canMingGang(handTiles, tile) {
    if (tile < 0 || tile >= 34) return false;
    var c = 0;
    for (var i = 0; i < handTiles.length; i++) {
      if (handTiles[i] === tile) c++;
    }
    return c >= 3;
  }

  function canAnGang(handTiles) {
    var counts = toCounts(handTiles);
    var list = [];
    for (var t = 0; t < 34; t++) {
      if (counts[t] === 4) list.push(t);
    }
    return list;
  }

  function canBuGang(handTiles, melds) {
    var counts = toCounts(handTiles);
    var list = [];
    for (var i = 0; i < melds.length; i++) {
      var m = melds[i];
      if (m.type === 'peng' && counts[m.tile] >= 1) {
        list.push(m.tile);
      }
    }
    return list;
  }

  function isDuTingForDecomp(decomp, winTile) {
    // Check if winTile only completes a pair (單吊), edge (邊張 12-3 / 7-89), or middle (嵌張)
    // For single decomposition check:
    if (decomp.pair === winTile) return true;
    for (var i = 0; i < decomp.sets.length; i++) {
      var s = decomp.sets[i];
      if (s.type === 'seq') {
        var a = s.tiles[0];
        var b = s.tiles[1];
        var c = s.tiles[2];
        if (winTile === b) return true; // 嵌張
        if (winTile === c && (a % 9) === 0) return true; // 1-2 wait 3
        if (winTile === a && (c % 9) === 8) return true; // 8-9 wait 7
      }
    }
    return false;
  }

  function countOpenMelds(melds) {
    return melds ? melds.length : 0;
  }

  function isMenQing(melds) {
    if (!melds || melds.length === 0) return true;
    for (var i = 0; i < melds.length; i++) {
      if (melds[i].type !== 'angang') return false;
    }
    return true;
  }

  function computeSingleFan(ctx, decomp) {
    var items = [];
    var isZiMo = !!ctx.isZiMo;
    var winTile = ctx.winTile;
    var melds = ctx.melds || [];
    var flowers = ctx.flowers || [];
    var seatWind = ctx.seatWind; // 0..3 (東東南西... -> 0:東 1:南 2:西 3:北)
    var roundWind = ctx.roundWind; // 0..3
    var winnerSeat = ctx.winnerSeat;
    var dealerSeat = ctx.dealerSeat;
    var lianZhuang = ctx.lianZhuang || 0;
    var loserSeat = ctx.loserSeat;

    var openMelds = countOpenMelds(melds);
    var menQing = isMenQing(melds);

    // Combine concealed sets + melds
    var allSets = [];
    for (var i = 0; i < decomp.sets.length; i++) {
      allSets.push({ type: decomp.sets[i].type, tiles: decomp.sets[i].tiles, open: false });
    }
    for (var j = 0; j < melds.length; j++) {
      var m = melds[j];
      if (m.type === 'chi') {
        allSets.push({ type: 'seq', tiles: m.tiles.slice(), open: true });
      } else {
        allSets.push({ type: 'tri', tiles: [m.tile, m.tile, m.tile], open: m.type !== 'angang', isGang: m.type.indexOf('gang') >= 0 });
      }
    }

    // Collect all unique tile types in hand + melds
    var allTiles = [decomp.pair, decomp.pair];
    for (var k = 0; k < allSets.length; k++) {
      var st = allSets[k].tiles;
      for (var u = 0; u < st.length; u++) allTiles.push(st[u]);
    }

    var suitSet = {};
    var hasHonor = false;
    for (var a = 0; a < allTiles.length; a++) {
      var t = allTiles[a];
      if (Tiles.isHonor(t)) {
        hasHonor = true;
      } else if (Tiles.isSuit(t)) {
        suitSet[Tiles.suitOf(t)] = true;
      }
    }
    var suitCount = Object.keys(suitSet).length;

    // 莊家 / 連莊 (handled at base winner/loser level as well)
    var dealerBonus = 0;
    if (winnerSeat === dealerSeat) {
      items.push({ name: '莊家', fan: 1 });
      dealerBonus += 1;
      if (lianZhuang > 0) {
        items.push({ name: '連' + lianZhuang + '拉' + lianZhuang, fan: lianZhuang * 2 });
        dealerBonus += lianZhuang * 2;
      }
    }

    // 門清 / 自摸 / 門清一摸三
    if (menQing && isZiMo) {
      items.push({ name: '門清一摸三', fan: 3 });
    } else {
      if (menQing) items.push({ name: '門清', fan: 1 });
      if (isZiMo) items.push({ name: '自摸', fan: 1 });
    }

    // 天胡 / 地胡
    if (ctx.isTianHu) {
      items.push({ name: '天胡', fan: 16 });
    } else if (ctx.isDiHu) {
      items.push({ name: '地胡', fan: 8 });
    }

    // Special events
    if (ctx.isGangKai) items.push({ name: '槓上開花', fan: 1 });
    if (ctx.isQiangGang) items.push({ name: '搶槓', fan: 1 });
    if (ctx.isHaiDi) items.push({ name: isZiMo ? '海底撈月' : '河底撈魚', fan: 1 });

    // Check 獨聽 (based on actual waits of hand minus winTile)
    var isUniqueWait = false;
    if (typeof ctx.waitsCount === 'number') {
      isUniqueWait = ctx.waitsCount === 1 && isDuTingForDecomp(decomp, winTile);
    } else {
      isUniqueWait = isDuTingForDecomp(decomp, winTile);
    }
    if (isUniqueWait) {
      items.push({ name: '獨聽', fan: 1 });
    }

    // All triplets / all sequences
    var allTri = true;
    var allSeq = true;
    for (var si = 0; si < allSets.length; si++) {
      if (allSets[si].type === 'seq') allTri = false;
      if (allSets[si].type === 'tri') allSeq = false;
    }

    // 平胡: 全順子、無字牌、無花牌、非自摸、非獨聽
    if (allSeq && !hasHonor && !Tiles.isHonor(decomp.pair) && flowers.length === 0 && !isZiMo && !isUniqueWait) {
      items.push({ name: '平胡', fan: 2 });
    }

    // 全求人: 5 副露 (門外) 且放槍單吊胡
    var hasAnGang = false;
    for (var mi = 0; mi < melds.length; mi++) {
      if (melds[mi].type === 'angang') hasAnGang = true;
    }
    if (openMelds === 5 && !hasAnGang && !isZiMo && decomp.pair === winTile) {
      items.push({ name: '全求人', fan: 2 });
    }

    // 碰碰胡
    if (allTri) {
      items.push({ name: '碰碰胡', fan: 4 });
    }

    // 字一色 / 清一色 / 混一色
    if (hasHonor && suitCount === 0) {
      items.push({ name: '字一色', fan: 8 });
    } else if (!hasHonor && suitCount === 1) {
      items.push({ name: '清一色', fan: 8 });
    } else if (hasHonor && suitCount === 1) {
      items.push({ name: '混一色', fan: 4 });
    }

    // 三元牌 (中 31, 發 32, 白 33)
    var dragonTris = 0;
    var dragonPair = Tiles.isDragon(decomp.pair);
    for (var di = 0; di < allSets.length; di++) {
      if (allSets[di].type === 'tri' && Tiles.isDragon(allSets[di].tiles[0])) {
        dragonTris++;
      }
    }
    if (dragonTris === 3) {
      items.push({ name: '大三元', fan: 8 });
    } else if (dragonTris === 2 && dragonPair) {
      items.push({ name: '小三元', fan: 4 });
    } else {
      for (var d = 31; d <= 33; d++) {
        for (var ds = 0; ds < allSets.length; ds++) {
          if (allSets[ds].type === 'tri' && allSets[ds].tiles[0] === d) {
            items.push({ name: Tiles.tileMeta(d).label + '刻', fan: 1 });
          }
        }
      }
    }

    // 四喜 (東南西北 27..30)
    var windTris = 0;
    var windPair = Tiles.isWind(decomp.pair);
    for (var wi = 0; wi < allSets.length; wi++) {
      if (allSets[wi].type === 'tri' && Tiles.isWind(allSets[wi].tiles[0])) {
        windTris++;
      }
    }
    if (windTris === 4) {
      items.push({ name: '大四喜', fan: 16 });
    } else if (windTris === 3 && windPair) {
      items.push({ name: '小四喜', fan: 8 });
    } else {
      // 圈風 / 門風
      var roundTile = 27 + (roundWind % 4);
      var seatTile = 27 + (seatWind % 4);
      for (var ws = 0; ws < allSets.length; ws++) {
        if (allSets[ws].type === 'tri') {
          var wt = allSets[ws].tiles[0];
          if (wt === roundTile) {
            items.push({ name: '圈風' + Tiles.tileMeta(wt).label, fan: 1 });
          }
          if (wt === seatTile) {
            items.push({ name: '門風' + Tiles.tileMeta(wt).label, fan: 1 });
          }
        }
      }
    }

    // 花牌: 花槓 (春夏秋冬 或 梅蘭竹菊), 正花
    if (flowers.length > 0) {
      var seasonCount = 0;
      var plantCount = 0;
      for (var fi = 0; fi < flowers.length; fi++) {
        var fId = flowers[fi];
        if (fId >= 34 && fId <= 37) seasonCount++;
        if (fId >= 38 && fId <= 41) plantCount++;
      }
      if (seasonCount === 4) items.push({ name: '花槓（春夏秋冬）', fan: 2 });
      if (plantCount === 4) items.push({ name: '花槓（梅蘭竹菊）', fan: 2 });

      for (var fj = 0; fj < flowers.length; fj++) {
        var fm = Tiles.tileMeta(flowers[fj]);
        if (fm.flowerSeat === (seatWind % 4)) {
          items.push({ name: '正花（' + fm.label + '）', fan: 1 });
        }
      }
    }

    var totalFan = 0;
    for (var ii = 0; ii < items.length; ii++) {
      totalFan += items[ii].fan;
    }

    return {
      totalFan: totalFan,
      dealerBonus: dealerBonus,
      items: items,
      decomp: decomp
    };
  }

  function calculateFan(ctx) {
    var baseCoins = typeof ctx.baseCoins === 'number' ? ctx.baseCoins : 300;
    var fanCoins = typeof ctx.fanCoins === 'number' ? ctx.fanCoins : 100;
    var melds = ctx.melds || [];
    var handTiles = ctx.handTiles || [];
    var winTile = ctx.winTile;
    var winnerSeat = ctx.winnerSeat;
    var loserSeat = ctx.loserSeat;
    var dealerSeat = ctx.dealerSeat;
    var lianZhuang = ctx.lianZhuang || 0;
    var isZiMo = !!ctx.isZiMo;

    var counts = toCounts(handTiles);
    // Calculate wait count before winTile was added (for 獨聽 check)
    var waitsCount = null;
    if (winTile >= 0 && winTile < 34 && counts[winTile] > 0) {
      counts[winTile]--;
      waitsCount = getTingTiles(counts, countOpenMelds(melds)).length;
      counts[winTile]++;
    }

    var ctxWithWaits = {};
    for (var k in ctx) {
      if (Object.prototype.hasOwnProperty.call(ctx, k)) ctxWithWaits[k] = ctx[k];
    }
    ctxWithWaits.waitsCount = waitsCount;

    var decomps = decomposeHu(counts, countOpenMelds(melds));
    var best = null;
    for (var i = 0; i < decomps.length; i++) {
      var res = computeSingleFan(ctxWithWaits, decomps[i]);
      if (!best || res.totalFan > best.totalFan) {
        best = res;
      }
    }

    if (!best) {
      return {
        totalFan: 0,
        items: [],
        baseCoins: baseCoins,
        fanCoins: fanCoins,
        unitWin: 0,
        payouts: [0, 0, 0, 0]
      };
    }

    var payouts = [0, 0, 0, 0];
    var dealerExtraFan = 1 + lianZhuang * 2;
    var nonDealerFan = best.totalFan - best.dealerBonus;

    if (isZiMo) {
      for (var s = 0; s < 4; s++) {
        if (s === winnerSeat) continue;
        var payFan = nonDealerFan;
        if (winnerSeat === dealerSeat || s === dealerSeat) {
          payFan += dealerExtraFan;
        }
        var payAmount = baseCoins + payFan * fanCoins;
        payouts[s] -= payAmount;
        payouts[winnerSeat] += payAmount;
      }
    } else if (loserSeat >= 0 && loserSeat < 4 && loserSeat !== winnerSeat) {
      var shootFan = nonDealerFan;
      if (winnerSeat === dealerSeat || loserSeat === dealerSeat) {
        shootFan += dealerExtraFan;
      }
      var shootAmount = baseCoins + shootFan * fanCoins;
      payouts[loserSeat] -= shootAmount;
      payouts[winnerSeat] += shootAmount;
    }

    var unitWin = baseCoins + best.totalFan * fanCoins;

    return {
      totalFan: best.totalFan,
      items: best.items,
      baseCoins: baseCoins,
      fanCoins: fanCoins,
      unitWin: unitWin,
      payouts: payouts,
      loserWasDealerBonus: (!isZiMo && winnerSeat !== dealerSeat && loserSeat === dealerSeat) ? dealerExtraFan : 0
    };
  }

  var api = {
    toCounts: toCounts,
    sumCounts: sumCounts,
    canHu: canHu,
    decomposeHu: decomposeHu,
    getTingTiles: getTingTiles,
    getDiscardTingMap: getDiscardTingMap,
    canChi: canChi,
    canPeng: canPeng,
    canMingGang: canMingGang,
    canAnGang: canAnGang,
    canBuGang: canBuGang,
    calculateFan: calculateFan,
    isMenQing: isMenQing
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  }
  if (typeof global !== 'undefined') {
    global.MJ = global.MJ || {};
    global.MJ.Rules = api;
  }
})(typeof window !== 'undefined' ? window : globalThis);
