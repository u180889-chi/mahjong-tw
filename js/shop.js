(function (global) {
  'use strict';

  var STORAGE_KEY = 'twmj_shop_v1';
  var GACHA_COST = 1000;
  var GACHA_DUP_REFUND = 400;
  var memoryFallback = null;

  var CATALOG = {
    table: [
      { id: 'emerald', name: '尊榮翡翠廳', price: 0, desc: '經典深翠絲絨與胡桃紅木框', swatch: 'radial-gradient(circle, #1f7a58, #092e20)' },
      { id: 'imperial-red', name: '故宮御用紅木', price: 3000, desc: '御製朱紅絨布與皇家暗金邊', swatch: 'radial-gradient(circle, #8f2326, #300a0c)' },
      { id: 'midnight-sapphire', name: '午夜藍寶廳', price: 6000, desc: '深海藍寶天鵝絨與銀金飾線', swatch: 'radial-gradient(circle, #1b4f82, #091d33)' },
      { id: 'starry-marble', name: '星空大理石', price: 9000, desc: '墨藍大理石紋理與星點金輝', swatch: 'radial-gradient(circle, #2b3556, #0b1021)' },
      { id: 'neon-cyber', name: '霓虹賽博廳', price: 12000, desc: '暗紫科技紋與青藍霓虹光邊', swatch: 'radial-gradient(circle, #3c1b5e, #0c1026)' },
      { id: 'obsidian-gold', name: '黑金帝王廳', price: 15000, desc: '頂級曜石暗紋絨面與鎏金壓線', swatch: 'radial-gradient(circle, #2a2e2c, #090b0a)' }
    ],
    tileBack: [
      { id: 'jade', name: '經典翡翠玉', price: 0, desc: '溫潤玉綠牌背', swatch: 'linear-gradient(155deg, #3ca38b, #0e463a)' },
      { id: 'sapphire', name: '皇家寶石藍', price: 2000, desc: '深邃藍寶石切面光澤', swatch: 'linear-gradient(155deg, #4dabf7, #123e75)' },
      { id: 'vintage-bamboo', name: '復古竹絲紋', price: 3500, desc: '溫潤竹青工藝典雅紋理', swatch: 'linear-gradient(155deg, #a3b18a, #588157)' },
      { id: 'ruby', name: '瑪瑙酒紅背', price: 4500, desc: '濃郁酒紅琺瑯釉色', swatch: 'linear-gradient(155deg, #e05259, #5c0f15)' },
      { id: 'gold-foil', name: '御製純金箔', price: 12000, desc: '皇室拉絲金箔耀眼牌背', swatch: 'linear-gradient(155deg, #fff0b3, #b5841d)' },
      { id: 'obsidian-jade', name: '黑曜石金邊', price: 18000, desc: '稀有墨玉鏡面微透金絲', swatch: 'linear-gradient(155deg, #5c636a, #101316)' }
    ],
    avatar: [
      { id: 'golden-phoenix', name: '金羽鳳凰', price: 3500, desc: '限定角色 · 全桌好友可見' },
      { id: 'panda-emperor', name: '功夫熊貓大帝', price: 5000, desc: '限定角色 · 全桌好友可見' },
      { id: 'celestial-empress', name: '月華仙后', price: 10000, desc: '限定角色 · 全桌好友可見' },
      { id: 'jade-emperor', name: '天庭雀帝', price: 25000, desc: '傳說角色 · 全桌好友可見' }
    ],
    frame: [
      { id: 'aurora', name: '極光流彩框', price: 4000, desc: '動態呼吸光環 · 全桌可見' },
      { id: 'phoenix-fire', name: '赤焰金龍框', price: 8000, desc: '動態烈焰金光 · 全桌可見' },
      { id: 'crown-diamond', name: '鑽石皇冠框', price: 20000, desc: '頂級鑽芒流轉 · 全桌可見' }
    ],
    winEffect: [
      { id: 'classic', name: '經典金印', price: 0, desc: '預設胡牌提示與音效', preview: '印' },
      { id: 'gold-rain', name: '滿天金幣雨', price: 2500, desc: '胡牌撒落滿滿金幣 · 全桌同步', preview: '雨' },
      { id: 'fireworks', name: '金色煙火', price: 6500, desc: '絢麗金色煙花綻放 · 全桌同步', preview: '焰' },
      { id: 'dragon-roar', name: '神龍金光', price: 18000, desc: '震天金光衝擊波 · 全桌同步', preview: '龍' }
    ],
    ai: [
      { id: 'flush-maniac', name: '清一色狂魔', price: 6000, personality: 'flush', avatarId: 'golden-phoenix', frame: 'phoenix-fire', desc: '高機率留同花色拼清一色大牌' },
      { id: 'speed-rusher', name: '極速快攻手', price: 4500, personality: 'rusher', avatarId: 'street-pro', frame: 'aurora', desc: '見吃見碰就叫、搶速度胡屁胡' },
      { id: 'trash-talker', name: '嘴砲賭神', price: 5000, personality: 'taunter', avatarId: 'jade-emperor', frame: 'crown-diamond', desc: '吐槽泡泡超高頻率、台詞超嘲諷' }
    ],
    title: [
      { id: 'zimo-king', name: '萬中選一自摸王', rarity: 'SSR', badge: '👑' },
      { id: 'jade-vip', name: '翡翠會館 VIP', rarity: 'SR', badge: '💎' },
      { id: 'streak-legend', name: '連莊不敗傳說', rarity: 'SSR', badge: '🔥' },
      { id: 'haidi-master', name: '海底撈月大師', rarity: 'SR', badge: '🌙' },
      { id: 'menqing-monk', name: '鐵壁門清俠', rarity: 'R', badge: '🛡️' },
      { id: 'charity-shooter', name: '慈善放槍大亨', rarity: 'R', badge: '🎁' },
      { id: 'coin-hunter', name: '金幣收割機', rarity: 'SR', badge: '🪙' }
    ]
  };

  function defaultState() {
    return {
      owned: {
        table: ['emerald'],
        tileBack: ['jade'],
        avatar: [],
        frame: [],
        winEffect: ['classic'],
        ai: [],
        title: []
      },
      equipped: {
        table: 'emerald',
        tileBack: 'jade',
        winEffect: 'classic',
        title: '',
        aiRoster: []
      }
    };
  }

  function hasLocalStorage() {
    try {
      if (typeof localStorage === 'undefined') return false;
      var k = '__twmj_shop_probe__';
      localStorage.setItem(k, '1');
      localStorage.removeItem(k);
      return true;
    } catch (e) {
      return false;
    }
  }

  function ensureDefaults(arr, defaults) {
    var out = Array.isArray(arr) ? arr.slice() : [];
    for (var i = 0; i < defaults.length; i++) {
      if (out.indexOf(defaults[i]) === -1) out.push(defaults[i]);
    }
    return out;
  }

  function normalize(data) {
    var d = defaultState();
    if (!data || typeof data !== 'object') return d;
    var o = data.owned || {};
    d.owned.table = ensureDefaults(o.table, ['emerald']);
    d.owned.tileBack = ensureDefaults(o.tileBack, ['jade']);
    d.owned.avatar = Array.isArray(o.avatar) ? o.avatar.slice() : [];
    d.owned.frame = Array.isArray(o.frame) ? o.frame.slice() : [];
    d.owned.winEffect = ensureDefaults(o.winEffect, ['classic']);
    d.owned.ai = Array.isArray(o.ai) ? o.ai.slice() : [];
    d.owned.title = Array.isArray(o.title) ? o.title.slice() : [];

    var eq = data.equipped || {};
    d.equipped.table = d.owned.table.indexOf(eq.table) >= 0 ? eq.table : 'emerald';
    d.equipped.tileBack = d.owned.tileBack.indexOf(eq.tileBack) >= 0 ? eq.tileBack : 'jade';
    d.equipped.winEffect = d.owned.winEffect.indexOf(eq.winEffect) >= 0 ? eq.winEffect : 'classic';
    d.equipped.title = (eq.title && d.owned.title.indexOf(eq.title) >= 0) ? eq.title : '';
    d.equipped.aiRoster = Array.isArray(eq.aiRoster)
      ? eq.aiRoster.filter(function (id) { return d.owned.ai.indexOf(id) >= 0; }).slice(0, 3)
      : [];
    return d;
  }

  function load() {
    if (hasLocalStorage()) {
      try {
        var raw = localStorage.getItem(STORAGE_KEY);
        if (raw) return normalize(JSON.parse(raw));
      } catch (e) {}
    }
    if (memoryFallback) return normalize(memoryFallback);
    return defaultState();
  }

  function save(data) {
    var clean = normalize(data);
    memoryFallback = clean;
    if (hasLocalStorage()) {
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(clean));
      } catch (e) {}
    }
    return clean;
  }

  function getCatalog(category) {
    return CATALOG[category] ? CATALOG[category].slice() : [];
  }

  function getItem(category, id) {
    var list = CATALOG[category] || [];
    for (var i = 0; i < list.length; i++) {
      if (list[i].id === id) return list[i];
    }
    return null;
  }

  function isOwned(category, id) {
    var item = getItem(category, id);
    if (!item) return false;
    if (category === 'title') {
      return load().owned.title.indexOf(id) >= 0;
    }
    if (item.price === 0) return true;
    var st = load();
    var arr = st.owned[category] || [];
    return arr.indexOf(id) >= 0;
  }

  function getEquipped() {
    return load().equipped;
  }

  function getEquippedTitleText() {
    var tid = getEquipped().title;
    if (!tid) return '';
    var item = getItem('title', tid);
    return item ? item.name : '';
  }

  function equipItem(category, id) {
    if (category === 'title' && id === '') {
      var s0 = load();
      s0.equipped.title = '';
      save(s0);
      return { ok: true, state: s0 };
    }
    if (!isOwned(category, id)) return { ok: false, error: '尚未擁有此商品' };
    var st = load();
    if (category === 'table' || category === 'tileBack' || category === 'winEffect' || category === 'title') {
      st.equipped[category] = id;
      save(st);
    }
    return { ok: true, state: st };
  }

  function toggleAiRoster(id) {
    if (!isOwned('ai', id)) return { ok: false, error: '尚未解鎖此 AI 對手' };
    var st = load();
    var idx = st.equipped.aiRoster.indexOf(id);
    if (idx >= 0) {
      st.equipped.aiRoster.splice(idx, 1);
    } else if (st.equipped.aiRoster.length < 3) {
      st.equipped.aiRoster.push(id);
    } else {
      st.equipped.aiRoster.shift();
      st.equipped.aiRoster.push(id);
    }
    save(st);
    return { ok: true, active: st.equipped.aiRoster.indexOf(id) >= 0, state: st };
  }

  function buyItem(category, id, walletApi) {
    var item = getItem(category, id);
    if (!item) return { ok: false, error: '找不到此商品' };
    if (isOwned(category, id)) return { ok: false, error: '你已擁有此商品' };
    if (!walletApi || typeof walletApi.spendCoins !== 'function') {
      return { ok: false, error: '金幣系統異常' };
    }
    var spendRes = walletApi.spendCoins(item.price, '商城購買：' + item.name);
    if (!spendRes.ok) {
      return { ok: false, error: '金幣不足！還差 ' + (item.price - spendRes.data.coins).toLocaleString('en-US') + ' 金幣' };
    }
    var st = load();
    if (st.owned[category].indexOf(id) === -1) {
      st.owned[category].push(id);
    }
    if (category === 'table' || category === 'tileBack' || category === 'winEffect') {
      st.equipped[category] = id;
    } else if (category === 'ai' && st.equipped.aiRoster.indexOf(id) === -1 && st.equipped.aiRoster.length < 3) {
      st.equipped.aiRoster.push(id);
    }
    save(st);
    return { ok: true, item: item, state: st, wallet: spendRes.data };
  }

  function spinTitleGacha(walletApi, rng) {
    if (!walletApi || typeof walletApi.spendCoins !== 'function') {
      return { ok: false, error: '金幣系統異常' };
    }
    var rand = typeof rng === 'function' ? rng : Math.random;
    var spendRes = walletApi.spendCoins(GACHA_COST, '幸運稱號轉盤');
    if (!spendRes.ok) {
      return { ok: false, error: '金幣不足！單抽需 ' + GACHA_COST.toLocaleString('en-US') + ' 金幣' };
    }
    var pool = CATALOG.title;
    var pick = pool[Math.floor(rand() * pool.length)];
    var st = load();
    var isDup = st.owned.title.indexOf(pick.id) >= 0;
    var refund = 0;

    if (isDup) {
      refund = GACHA_DUP_REFUND;
      walletApi.applyDelta(refund, { outcome: 'shop', label: '重複稱號退幣：' + pick.name, stake: '轉盤' });
    } else {
      st.owned.title.push(pick.id);
      if (!st.equipped.title) st.equipped.title = pick.id;
      save(st);
    }

    return {
      ok: true,
      title: pick,
      isDuplicate: isDup,
      refund: refund,
      state: st,
      wallet: walletApi.load()
    };
  }

  function resetShop() {
    return save(defaultState());
  }

  var api = {
    CATALOG: CATALOG,
    GACHA_COST: GACHA_COST,
    GACHA_DUP_REFUND: GACHA_DUP_REFUND,
    getCatalog: getCatalog,
    getItem: getItem,
    isOwned: isOwned,
    getEquipped: getEquipped,
    getEquippedTitleText: getEquippedTitleText,
    load: load,
    buyItem: buyItem,
    equipItem: equipItem,
    toggleAiRoster: toggleAiRoster,
    spinTitleGacha: spinTitleGacha,
    resetShop: resetShop
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  }
  if (typeof global !== 'undefined') {
    global.MJ = global.MJ || {};
    global.MJ.Shop = api;
  }
})(typeof window !== 'undefined' ? window : globalThis);
