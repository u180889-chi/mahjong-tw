(function (global) {
  'use strict';

  var Tiles, Rules;
  if (typeof module !== 'undefined' && module.exports) {
    Tiles = require('./tiles.js');
    Rules = require('./rules.js');
  } else {
    Tiles = global.MJ.Tiles;
    Rules = global.MJ.Rules;
  }

  function remainingCount(tile, handCounts, visibleCounts) {
    var vis = visibleCounts && visibleCounts[tile] ? visibleCounts[tile] : 0;
    var inHand = handCounts[tile] || 0;
    var rem = 4 - inHand - vis;
    return rem > 0 ? rem : 0;
  }

  function findDominantSuit(counts) {
    var sums = [0, 0, 0];
    for (var i = 0; i < 27; i++) {
      sums[Math.floor(i / 9)] += counts[i];
    }
    var best = 0;
    if (sums[1] > sums[best]) best = 1;
    if (sums[2] > sums[best]) best = 2;
    return best;
  }

  function evaluateShape(counts, seatWind, roundWind, personality) {
    var score = 0;
    var seatTile = 27 + (seatWind % 4);
    var roundTile = 27 + (roundWind % 4);
    var domSuit = personality === 'flush' ? findDominantSuit(counts) : -1;

    for (var i = 0; i < 34; i++) {
      var c = counts[i];
      if (c === 0) continue;

      var isValueHonor = Tiles.isDragon(i) || i === seatTile || i === roundTile;

      if (c >= 3) {
        score += isValueHonor ? 16 : 12;
      } else if (c === 2) {
        score += isValueHonor ? 8 : 5;
      } else {
        // isolated base penalty
        if (Tiles.isHonor(i)) {
          score -= isValueHonor ? 1 : 4;
        } else {
          var rank = i % 9;
          // terminal slightly worse
          if (rank === 0 || rank === 8) score -= 1.5;
          else if (rank === 1 || rank === 7) score -= 0.5;
        }
      }

      // Flush personality strongly favors dominant suit
      if (domSuit >= 0) {
        if (i < 27) {
          var sIdx = Math.floor(i / 9);
          score += (sIdx === domSuit) ? (c * 5) : -(c * 4.5);
        } else if (isValueHonor) {
          score += c * 0.5;
        } else {
          score -= c * 3;
        }
      }

      // Check sequences & proto-sequences (suits only)
      if (i < 27) {
        var r = i % 9;
        if (r <= 6 && counts[i + 1] > 0 && counts[i + 2] > 0) {
          score += 10;
        }
        if (r <= 7 && counts[i + 1] > 0) {
          // Two-sided wait (23..78) is better than edge wait (12, 89)
          if (r >= 1 && r <= 6) score += 3.5;
          else score += 1.5;
        }
        if (r <= 6 && counts[i + 2] > 0) {
          score += 2.0; // Kanchan
        }
      }
    }
    return score;
  }

  function chooseDiscard(handTiles, melds, visibleCounts, seatWind, roundWind, personality) {
    var openMeldCount = melds ? melds.length : 0;
    var handCounts = Rules.toCounts(handTiles);

    // 1. Check if any discard reaches 聽牌
    var tingMap = Rules.getDiscardTingMap(handTiles, openMeldCount);
    var tingKeys = Object.keys(tingMap);
    if (tingKeys.length > 0) {
      var bestTile = parseInt(tingKeys[0], 10);
      var bestScore = -1;
      for (var k = 0; k < tingKeys.length; k++) {
        var t = parseInt(tingKeys[k], 10);
        var waits = tingMap[t];
        var liveWaits = 0;
        for (var w = 0; w < waits.length; w++) {
          liveWaits += remainingCount(waits[w], handCounts, visibleCounts);
        }
        var score = liveWaits * 10 + waits.length;
        if (score > bestScore) {
          bestScore = score;
          bestTile = t;
        }
      }
      return bestTile;
    }

    // 2. Evaluate shape after discarding each distinct tile
    var bestDiscard = handTiles[handTiles.length - 1];
    var bestShape = -999999;

    for (var tile = 0; tile < 34; tile++) {
      if (handCounts[tile] <= 0) continue;
      handCounts[tile]--;
      var s = evaluateShape(handCounts, seatWind, roundWind, personality);
      // Slight tie-breaker: prefer discarding isolated honors or terminals
      if (Tiles.isHonor(tile) && handCounts[tile] === 0) s += 0.3;
      else if (Tiles.isSuit(tile) && ((tile % 9 === 0) || (tile % 9 === 8))) s += 0.1;

      if (s > bestShape) {
        bestShape = s;
        bestDiscard = tile;
      }
      handCounts[tile]++;
    }

    return bestDiscard;
  }

  function chooseClaim(options, handTiles, melds, seatWind, roundWind, personality) {
    // options: array of { type: 'hu'|'minggang'|'peng'|'chi', tiles?: [a,b] }
    if (!options || options.length === 0) return { type: 'pass' };

    var openMeldCount = melds ? melds.length : 0;
    var counts = Rules.toCounts(handTiles);
    var alreadyTing = Rules.getTingTiles(counts, openMeldCount).length > 0;
    var domSuit = personality === 'flush' ? findDominantSuit(counts) : -1;

    // Always Hu
    for (var i = 0; i < options.length; i++) {
      if (options[i].type === 'hu') return options[i];
    }

    // MingGang: take if not already waiting in a tight hand
    for (var j = 0; j < options.length; j++) {
      if (options[j].type === 'minggang') {
        if (!alreadyTing) return options[j];
      }
    }

    // Peng: prefer value honors, or if it improves shape and doesn't break tenpai
    var seatTile = 27 + (seatWind % 4);
    var roundTile = 27 + (roundWind % 4);
    var baseScore = evaluateShape(counts, seatWind, roundWind, personality);

    for (var p = 0; p < options.length; p++) {
      if (options[p].type === 'peng') {
        var tile = options[p].tile;
        if (alreadyTing) continue;
        if (personality === 'flush' && tile < 27 && Math.floor(tile / 9) !== domSuit) continue;
        var isValue = Tiles.isDragon(tile) || tile === seatTile || tile === roundTile;
        if (isValue || personality === 'rusher') return options[p];
        if (counts[tile] === 2) {
          counts[tile] -= 2;
          var after = evaluateShape(counts, seatWind, roundWind, personality) + 12;
          counts[tile] += 2;
          if (after >= baseScore + 3) {
            return options[p];
          }
        }
      }
    }

    // Chi: take selectively when not breaking pairs/triplets or tenpai
    if (!alreadyTing) {
      var bestChi = null;
      var bestGain = personality === 'rusher' ? -2 : 2;
      for (var c = 0; c < options.length; c++) {
        if (options[c].type === 'chi') {
          var chiTile = options[c].tile;
          if (personality === 'flush' && chiTile < 27 && Math.floor(chiTile / 9) !== domSuit) continue;
          var pair = options[c].tiles;
          var a = pair[0], b = pair[1];
          // Avoid breaking triplets or pairs (rusher is more willing)
          if (personality !== 'rusher' && (counts[a] >= 2 || counts[b] >= 2)) continue;
          counts[a]--;
          counts[b]--;
          var afterChi = evaluateShape(counts, seatWind, roundWind, personality) + 10;
          counts[a]++;
          counts[b]++;
          var gain = afterChi - baseScore;
          if (gain > bestGain) {
            bestGain = gain;
            bestChi = options[c];
          }
        }
      }
      if (bestChi) return bestChi;
    }

    return { type: 'pass' };
  }

  function chooseSelfAction(handTiles, melds, canZiMo, anGangTiles, buGangTiles) {
    if (canZiMo) return { type: 'zimo' };
    var openMeldCount = melds ? melds.length : 0;
    var counts = Rules.toCounts(handTiles);

    // AnGang if available and safe (doesn't reduce existing tenpai awkwardly)
    if (anGangTiles && anGangTiles.length > 0) {
      for (var i = 0; i < anGangTiles.length; i++) {
        var t = anGangTiles[i];
        var next = counts.slice();
        next[t] -= 4;
        if (Rules.sumCounts(next) % 3 === 1) {
          return { type: 'angang', tile: t };
        }
        return { type: 'angang', tile: t };
      }
    }

    if (buGangTiles && buGangTiles.length > 0) {
      return { type: 'bugang', tile: buGangTiles[0] };
    }

    return null;
  }

  var api = {
    chooseDiscard: chooseDiscard,
    chooseClaim: chooseClaim,
    chooseSelfAction: chooseSelfAction
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  }
  if (typeof global !== 'undefined') {
    global.MJ = global.MJ || {};
    global.MJ.AI = api;
  }
})(typeof window !== 'undefined' ? window : globalThis);
