(function (global) {
  'use strict';

  var SUIT_NAMES = ['m', 'p', 's', 'z', 'f'];
  var CHAR_NUMS = ['一', '二', '三', '四', '五', '六', '七', '八', '九'];
  var WIND_LABELS = ['東', '南', '西', '北'];
  var DRAGON_LABELS = ['中', '發', '白'];
  var FLOWER_LABELS = ['春', '夏', '秋', '冬', '梅', '蘭', '竹', '菊'];
  var FLOWER_TYPES = ['season', 'season', 'season', 'season', 'plant', 'plant', 'plant', 'plant'];

  function isFlower(id) {
    return id >= 34 && id <= 41;
  }

  function isHonor(id) {
    return id >= 27 && id <= 33;
  }

  function isWind(id) {
    return id >= 27 && id <= 30;
  }

  function isDragon(id) {
    return id >= 31 && id <= 33;
  }

  function isSuit(id) {
    return id >= 0 && id <= 26;
  }

  function suitOf(id) {
    if (id >= 0 && id <= 8) return 0; // 萬
    if (id >= 9 && id <= 17) return 1; // 筒
    if (id >= 18 && id <= 26) return 2; // 條
    if (id >= 27 && id <= 33) return 3; // 字
    if (id >= 34 && id <= 41) return 4; // 花
    return -1;
  }

  function suitKey(id) {
    var s = suitOf(id);
    return s >= 0 ? SUIT_NAMES[s] : '';
  }

  function rankOf(id) {
    if (id >= 0 && id <= 26) return (id % 9) + 1;
    if (id >= 27 && id <= 33) return id - 27 + 1;
    if (id >= 34 && id <= 41) return id - 34 + 1;
    return 0;
  }

  function tileMeta(id) {
    if (id >= 0 && id <= 8) {
      var r = id + 1;
      return {
        id: id,
        suit: 'm',
        suitIndex: 0,
        rank: r,
        label: CHAR_NUMS[r - 1] + '萬',
        top: CHAR_NUMS[r - 1],
        bottom: '萬',
        flowerSeat: -1,
        flowerGroup: null,
        code: 'm' + r
      };
    }
    if (id >= 9 && id <= 17) {
      var r2 = id - 9 + 1;
      return {
        id: id,
        suit: 'p',
        suitIndex: 1,
        rank: r2,
        label: r2 + '筒',
        top: String(r2),
        bottom: '筒',
        flowerSeat: -1,
        flowerGroup: null,
        code: 'p' + r2
      };
    }
    if (id >= 18 && id <= 26) {
      var r3 = id - 18 + 1;
      return {
        id: id,
        suit: 's',
        suitIndex: 2,
        rank: r3,
        label: r3 + '條',
        top: String(r3),
        bottom: '條',
        flowerSeat: -1,
        flowerGroup: null,
        code: 's' + r3
      };
    }
    if (id >= 27 && id <= 30) {
      var wi = id - 27;
      return {
        id: id,
        suit: 'z',
        suitIndex: 3,
        subSuit: 'wind',
        rank: wi + 1,
        label: WIND_LABELS[wi],
        top: WIND_LABELS[wi],
        bottom: '',
        flowerSeat: -1,
        flowerGroup: null,
        code: 'z' + (wi + 1)
      };
    }
    if (id >= 31 && id <= 33) {
      var di = id - 31;
      return {
        id: id,
        suit: 'z',
        suitIndex: 3,
        subSuit: 'dragon',
        rank: di + 5,
        label: DRAGON_LABELS[di],
        top: DRAGON_LABELS[di],
        bottom: '',
        flowerSeat: -1,
        flowerGroup: null,
        code: 'z' + (di + 5)
      };
    }
    if (id >= 34 && id <= 41) {
      var fi = id - 34;
      return {
        id: id,
        suit: 'f',
        suitIndex: 4,
        rank: fi + 1,
        label: FLOWER_LABELS[fi],
        top: FLOWER_LABELS[fi],
        bottom: String((fi % 4) + 1),
        flowerSeat: fi % 4,
        flowerGroup: FLOWER_TYPES[fi],
        code: 'f' + (fi + 1)
      };
    }
    return { id: id, suit: '', suitIndex: -1, rank: 0, label: '?', top: '?', bottom: '', flowerSeat: -1, flowerGroup: null, code: '' };
  }

  function createWall(rng) {
    var rand = typeof rng === 'function' ? rng : Math.random;
    var wall = [];
    var id, c;
    // 0..33: 4 copies each = 136 tiles
    for (id = 0; id <= 33; id++) {
      for (c = 0; c < 4; c++) {
        wall.push(id);
      }
    }
    // 34..41: 1 copy each = 8 flower tiles (total 144)
    for (id = 34; id <= 41; id++) {
      wall.push(id);
    }
    // Fisher-Yates shuffle
    for (var i = wall.length - 1; i > 0; i--) {
      var j = Math.floor(rand() * (i + 1));
      var tmp = wall[i];
      wall[i] = wall[j];
      wall[j] = tmp;
    }
    return wall;
  }

  function sortHand(tiles) {
    return tiles.slice().sort(function (a, b) {
      return a - b;
    });
  }

  var api = {
    WIND_LABELS: WIND_LABELS,
    DRAGON_LABELS: DRAGON_LABELS,
    FLOWER_LABELS: FLOWER_LABELS,
    CHAR_NUMS: CHAR_NUMS,
    TOTAL_TILES: 144,
    DEAD_WALL_COUNT: 16,
    isFlower: isFlower,
    isHonor: isHonor,
    isWind: isWind,
    isDragon: isDragon,
    isSuit: isSuit,
    suitOf: suitOf,
    suitKey: suitKey,
    rankOf: rankOf,
    tileMeta: tileMeta,
    createWall: createWall,
    sortHand: sortHand
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  }
  if (typeof global !== 'undefined') {
    global.MJ = global.MJ || {};
    global.MJ.Tiles = api;
  }
})(typeof window !== 'undefined' ? window : globalThis);
