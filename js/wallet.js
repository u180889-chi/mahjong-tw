(function (global) {
  'use strict';

  var STORAGE_KEY = 'twmj_wallet_v1';
  var DEFAULT_COINS = 10000;
  var RELIEF_THRESHOLD = 1000;
  var RELIEF_AMOUNT = 5000;
  var MAX_HISTORY = 20;

  var memoryFallback = null;

  function hasLocalStorage() {
    try {
      if (typeof localStorage === 'undefined') return false;
      var k = '__twmj_probe__';
      localStorage.setItem(k, '1');
      localStorage.removeItem(k);
      return true;
    } catch (e) {
      return false;
    }
  }

  function defaultData() {
    return {
      coins: DEFAULT_COINS,
      wins: 0,
      losses: 0,
      draws: 0,
      netCoins: 0,
      reliefCount: 0,
      history: []
    };
  }

  function normalize(data) {
    var d = defaultData();
    if (!data || typeof data !== 'object') return d;
    d.coins = typeof data.coins === 'number' && isFinite(data.coins) ? Math.round(data.coins) : DEFAULT_COINS;
    d.wins = typeof data.wins === 'number' ? data.wins : 0;
    d.losses = typeof data.losses === 'number' ? data.losses : 0;
    d.draws = typeof data.draws === 'number' ? data.draws : 0;
    d.netCoins = typeof data.netCoins === 'number' ? Math.round(data.netCoins) : 0;
    d.reliefCount = typeof data.reliefCount === 'number' ? data.reliefCount : 0;
    d.history = Array.isArray(data.history) ? data.history.slice(0, MAX_HISTORY) : [];
    return d;
  }

  function load() {
    if (hasLocalStorage()) {
      try {
        var raw = localStorage.getItem(STORAGE_KEY);
        if (raw) return normalize(JSON.parse(raw));
      } catch (e) {
        // ignore corrupt storage
      }
    }
    if (memoryFallback) return normalize(memoryFallback);
    return defaultData();
  }

  function save(data) {
    var clean = normalize(data);
    memoryFallback = clean;
    if (hasLocalStorage()) {
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(clean));
      } catch (e) {
        // ignore quota errors
      }
    }
    return clean;
  }

  function applyDelta(delta, meta) {
    var d = load();
    var change = Math.round(delta || 0);
    d.coins += change;
    d.netCoins += change;

    var outcome = (meta && meta.outcome) || (change > 0 ? 'win' : change < 0 ? 'loss' : 'draw');
    if (outcome === 'win') d.wins++;
    else if (outcome === 'loss') d.losses++;
    else d.draws++;

    d.history.unshift({
      ts: Date.now(),
      delta: change,
      balance: d.coins,
      outcome: outcome,
      label: (meta && meta.label) || (change > 0 ? '贏' : change < 0 ? '輸' : '流局'),
      stake: (meta && meta.stake) || ''
    });
    if (d.history.length > MAX_HISTORY) {
      d.history = d.history.slice(0, MAX_HISTORY);
    }
    return save(d);
  }

  function spendCoins(amount, label) {
    var d = load();
    var cost = Math.max(0, Math.round(amount || 0));
    if (d.coins < cost) {
      return { ok: false, data: d };
    }
    d.coins -= cost;
    d.history.unshift({
      ts: Date.now(),
      delta: -cost,
      balance: d.coins,
      outcome: 'shop',
      label: label || '商城消費',
      stake: '商城'
    });
    if (d.history.length > MAX_HISTORY) {
      d.history = d.history.slice(0, MAX_HISTORY);
    }
    return { ok: true, data: save(d) };
  }

  function canClaimRelief() {
    return load().coins < RELIEF_THRESHOLD;
  }

  function claimRelief() {
    var d = load();
    if (d.coins >= RELIEF_THRESHOLD) {
      return { ok: false, data: d, added: 0 };
    }
    d.coins += RELIEF_AMOUNT;
    d.reliefCount++;
    d.history.unshift({
      ts: Date.now(),
      delta: RELIEF_AMOUNT,
      balance: d.coins,
      outcome: 'relief',
      label: '領取救濟金幣',
      stake: ''
    });
    if (d.history.length > MAX_HISTORY) {
      d.history = d.history.slice(0, MAX_HISTORY);
    }
    save(d);
    return { ok: true, data: d, added: RELIEF_AMOUNT };
  }

  function reset() {
    return save(defaultData());
  }

  function formatCoins(n, withSign) {
    var num = Math.round(n || 0);
    var abs = Math.abs(num).toLocaleString('en-US');
    if (withSign) {
      if (num > 0) return '+' + abs;
      if (num < 0) return '-' + abs;
      return '0';
    }
    return num < 0 ? '-' + abs : abs;
  }

  var api = {
    DEFAULT_COINS: DEFAULT_COINS,
    RELIEF_THRESHOLD: RELIEF_THRESHOLD,
    RELIEF_AMOUNT: RELIEF_AMOUNT,
    load: load,
    save: save,
    applyDelta: applyDelta,
    spendCoins: spendCoins,
    canClaimRelief: canClaimRelief,
    claimRelief: claimRelief,
    reset: reset,
    formatCoins: formatCoins
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  }
  if (typeof global !== 'undefined') {
    global.MJ = global.MJ || {};
    global.MJ.Wallet = api;
  }
})(typeof window !== 'undefined' ? window : globalThis);
