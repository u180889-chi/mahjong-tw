(function (global) {
  'use strict';

  var STORAGE_KEY = 'twmj_profile_v1';
  var memoryFallback = null;

  var AVATARS = [
    {
      id: 'jade-master',
      name: '雀神宗師',
      bg: 'radial-gradient(circle at 50% 25%, #2f7d64 0%, #103227 100%)',
      svg:
        '<circle cx="32" cy="24" r="10.5" fill="#f3cfa6"/>' +
        '<path d="M18 52 C18 39, 46 39, 46 52 Z" fill="#174d3b" stroke="#d9ad4e" stroke-width="1.6"/>' +
        '<path d="M21 22 C21 13, 43 13, 43 22 C41 18, 23 18, 21 22 Z" fill="#e9ecef"/>' +
        '<path d="M24 29 Q32 37 40 29 C40 38, 36 44, 32 45 C28 44, 24 38, 24 29 Z" fill="#f1f3f5"/>' +
        '<circle cx="28" cy="23.5" r="1.4" fill="#1e2226"/>' +
        '<circle cx="36" cy="23.5" r="1.4" fill="#1e2226"/>' +
        '<rect x="29" y="10" width="6" height="5" rx="1.2" fill="#d9ad4e"/>' +
        '<path d="M22 15 Q32 10 42 15" fill="none" stroke="#d9ad4e" stroke-width="2"/>'
    },
    {
      id: 'velvet-lady',
      name: '紅絨名媛',
      bg: 'radial-gradient(circle at 50% 25%, #7c2432 0%, #2a0a11 100%)',
      svg:
        '<circle cx="32" cy="25" r="10" fill="#f8d8bd"/>' +
        '<path d="M19 25 C19 11, 45 11, 45 25 L47 37 C43 34, 41 29, 41 23 C35 19, 25 20, 21 24 C20 30, 19 34, 17 37 Z" fill="#1d1820"/>' +
        '<path d="M18 53 C19 40, 45 40, 46 53 Z" fill="#9e1e2b" stroke="#f2cf7e" stroke-width="1.5"/>' +
        '<circle cx="26" cy="44" r="1.8" fill="#fff5e6"/><circle cx="32" cy="45.5" r="1.8" fill="#fff5e6"/><circle cx="38" cy="44" r="1.8" fill="#fff5e6"/>' +
        '<circle cx="28.5" cy="25" r="1.35" fill="#1e2226"/><circle cx="35.5" cy="25" r="1.35" fill="#1e2226"/>' +
        '<path d="M29.5 30 Q32 32 34.5 30" fill="none" stroke="#c92a2a" stroke-width="1.6" stroke-linecap="round"/>' +
        '<circle cx="42" cy="18" r="3.4" fill="#d63336"/><circle cx="42" cy="18" r="1.2" fill="#fae090"/>' +
        '<circle cx="21" cy="29" r="1.8" fill="#fae090"/><circle cx="43" cy="29" r="1.8" fill="#fae090"/>'
    },
    {
      id: 'gold-tycoon',
      name: '金爵大亨',
      bg: 'radial-gradient(circle at 50% 25%, #664c1e 0%, #201607 100%)',
      svg:
        '<circle cx="32" cy="26" r="10.2" fill="#efc59b"/>' +
        '<path d="M16 53 C17 39, 47 39, 48 53 Z" fill="#1c1f24" stroke="#d9ad4e" stroke-width="1.4"/>' +
        '<path d="M28 40 L32 50 L36 40 Z" fill="#fffdf5"/>' +
        '<path d="M31 41 L32 49 L33 41 Z" fill="#b82124"/>' +
        '<rect x="20" y="13" width="24" height="6" rx="1.5" fill="#1b1b1e"/>' +
        '<rect x="16" y="18" width="32" height="3" rx="1.5" fill="#1b1b1e"/>' +
        '<rect x="20" y="16" width="24" height="2" fill="#d9ad4e"/>' +
        '<rect x="25" y="23.5" width="6" height="4.2" rx="1" fill="#111" stroke="#d9ad4e" stroke-width="0.9"/>' +
        '<rect x="33" y="23.5" width="6" height="4.2" rx="1" fill="#111" stroke="#d9ad4e" stroke-width="0.9"/>' +
        '<path d="M26.5 31.5 Q32 29 37.5 31.5" fill="none" stroke="#2c221e" stroke-width="2" stroke-linecap="round"/>'
    },
    {
      id: 'street-pro',
      name: '霓虹雀手',
      bg: 'radial-gradient(circle at 50% 25%, #234d7a 0%, #0d1629 100%)',
      svg:
        '<circle cx="32" cy="26" r="10" fill="#f3d2b3"/>' +
        '<path d="M16 53 C17 39, 47 39, 48 53 Z" fill="#1b263b" stroke="#4dabf7" stroke-width="1.5"/>' +
        '<path d="M20 22 C21 11, 44 10, 44 23 C39 18, 25 18, 20 22 Z" fill="#212529"/>' +
        '<path d="M23 19 L34 15 L41 20" fill="none" stroke="#66d9e8" stroke-width="1.6" stroke-linecap="round"/>' +
        '<rect x="24" y="23.5" width="16" height="4.8" rx="2.4" fill="#15aabf" fill-opacity="0.88" stroke="#c5f6fa" stroke-width="1"/>' +
        '<path d="M28 32 Q32 34 36 31" fill="none" stroke="#7d4f3d" stroke-width="1.6" stroke-linecap="round"/>' +
        '<path d="M19 28 L16 28 L16 21 C16 14, 48 14, 48 21 L48 28 L45 28" fill="none" stroke="#ffd43b" stroke-width="2"/>'
    },
    {
      id: 'lucky-cat',
      name: '招財福貓',
      bg: 'radial-gradient(circle at 50% 25%, #8f3f24 0%, #34130a 100%)',
      svg:
        '<path d="M20 24 L21 12 L29 19 Z" fill="#fffaf0" stroke="#e2d1b2" stroke-width="1"/>' +
        '<path d="M44 24 L43 12 L35 19 Z" fill="#fffaf0" stroke="#e2d1b2" stroke-width="1"/>' +
        '<path d="M22 22 L22.5 15 L27 19.5 Z" fill="#f06565"/>' +
        '<path d="M42 22 L41.5 15 L37 19.5 Z" fill="#f06565"/>' +
        '<ellipse cx="32" cy="30" rx="14.5" ry="12.5" fill="#fffaf0"/>' +
        '<path d="M19 52 C20 40, 44 40, 45 52 Z" fill="#c92a2a"/>' +
        '<rect x="20" y="40.5" width="24" height="3.2" rx="1.6" fill="#d63336" stroke="#fae090" stroke-width="0.9"/>' +
        '<circle cx="32" cy="44" r="4.2" fill="#f5c84c" stroke="#9e6d10" stroke-width="1"/>' +
        '<circle cx="26.5" cy="28" r="1.9" fill="#212529"/><circle cx="37.5" cy="28" r="1.9" fill="#212529"/>' +
        '<path d="M29 33 Q32 35.5 35 33" fill="none" stroke="#c92a2a" stroke-width="1.5" stroke-linecap="round"/>' +
        '<circle cx="22.5" cy="32" r="2.2" fill="#ff8787" fill-opacity="0.55"/>' +
        '<circle cx="41.5" cy="32" r="2.2" fill="#ff8787" fill-opacity="0.55"/>'
    },
    {
      id: 'shiba-boss',
      name: '柴犬老闆',
      bg: 'radial-gradient(circle at 50% 25%, #8c6239 0%, #2d1c0d 100%)',
      svg:
        '<path d="M19 26 L18 13 L29 19 Z" fill="#d98a3b"/>' +
        '<path d="M45 26 L46 13 L35 19 Z" fill="#d98a3b"/>' +
        '<ellipse cx="32" cy="30" rx="14.5" ry="12.5" fill="#d98a3b"/>' +
        '<ellipse cx="32" cy="34.5" rx="10.8" ry="8" fill="#fff5e6"/>' +
        '<path d="M18 52 C19 41, 45 41, 46 52 Z" fill="#174d3b" stroke="#d9ad4e" stroke-width="1.4"/>' +
        '<ellipse cx="27" cy="25.5" rx="2.4" ry="1.4" fill="#fff5e6"/>' +
        '<ellipse cx="37" cy="25.5" rx="2.4" ry="1.4" fill="#fff5e6"/>' +
        '<circle cx="26.5" cy="29" r="1.8" fill="#212529"/><circle cx="37.5" cy="29" r="1.8" fill="#212529"/>' +
        '<ellipse cx="32" cy="32.5" rx="2.8" ry="2" fill="#212529"/>' +
        '<path d="M29 36 Q32 38.5 35 36" fill="none" stroke="#4a2e16" stroke-width="1.4" stroke-linecap="round"/>'
    },
    {
      id: 'cyber-fox',
      name: '九尾靈狐',
      bg: 'radial-gradient(circle at 50% 25%, #5b2d7a 0%, #1d0c2c 100%)',
      svg:
        '<path d="M19 25 L16 10 L29 18 Z" fill="#f8f9fa"/>' +
        '<path d="M45 25 L48 10 L35 18 Z" fill="#f8f9fa"/>' +
        '<path d="M20 22 L19 13 L26.5 18.5 Z" fill="#e64980"/>' +
        '<path d="M44 22 L45 13 L37.5 18.5 Z" fill="#e64980"/>' +
        '<path d="M18 28 C18 17, 46 17, 46 28 C46 37, 37 42, 32 42 C27 42, 18 37, 18 28 Z" fill="#fffdf8"/>' +
        '<path d="M19 52 C20 40, 44 40, 45 52 Z" fill="#3b1d52" stroke="#f2cf7e" stroke-width="1.4"/>' +
        '<path d="M29 21 L32 17 L35 21 L32 23 Z" fill="#e03131"/>' +
        '<path d="M23 28 Q26.5 26 29.5 29" fill="none" stroke="#c92a2a" stroke-width="2" stroke-linecap="round"/>' +
        '<path d="M41 28 Q37.5 26 34.5 29" fill="none" stroke="#c92a2a" stroke-width="2" stroke-linecap="round"/>' +
        '<circle cx="32" cy="34" r="1.8" fill="#212529"/>'
    },
    {
      id: 'royal-dragon',
      name: '翡翠金龍',
      bg: 'radial-gradient(circle at 50% 25%, #1d7863 0%, #09211b 100%)',
      svg:
        '<path d="M22 18 L18 9 L27 16 Z" fill="#f5c84c"/>' +
        '<path d="M42 18 L46 9 L37 16 Z" fill="#f5c84c"/>' +
        '<path d="M20 28 C20 17, 44 17, 44 28 C44 37, 38 42, 32 42 C26 42, 20 37, 20 28 Z" fill="#23966e" stroke="#f2cf7e" stroke-width="1.4"/>' +
        '<path d="M18 52 C19 41, 45 41, 46 52 Z" fill="#0d3b2c" stroke="#f5c84c" stroke-width="1.6"/>' +
        '<circle cx="27" cy="27" r="2.2" fill="#ffe066"/><circle cx="27" cy="27" r="0.9" fill="#18211e"/>' +
        '<circle cx="37" cy="27" r="2.2" fill="#ffe066"/><circle cx="37" cy="27" r="0.9" fill="#18211e"/>' +
        '<path d="M23 34 C17 34, 15 39, 19 41" fill="none" stroke="#fae090" stroke-width="1.8" stroke-linecap="round"/>' +
        '<path d="M41 34 C47 34, 49 39, 45 41" fill="none" stroke="#fae090" stroke-width="1.8" stroke-linecap="round"/>' +
        '<path d="M28 34 L36 34" stroke="#f8f2e2" stroke-width="2" stroke-linecap="round"/>'
    },
    {
      id: 'golden-phoenix',
      name: '金羽鳳凰',
      vip: true,
      bg: 'radial-gradient(circle at 50% 25%, #a13a18 0%, #2d0d05 100%)',
      svg:
        '<path d="M32 10 C36 16, 36 22, 32 25 C28 22, 28 16, 32 10 Z" fill="#ffe066"/>' +
        '<path d="M21 15 C25 18, 28 21, 29 25 C24 23, 21 20, 21 15 Z" fill="#f59f00"/>' +
        '<path d="M43 15 C39 18, 36 21, 35 25 C40 23, 43 20, 43 15 Z" fill="#f59f00"/>' +
        '<path d="M12 36 C16 26, 25 27, 29 36 C21 38, 16 41, 12 36 Z" fill="#e8590c"/>' +
        '<path d="M52 36 C48 26, 39 27, 35 36 C43 38, 48 41, 52 36 Z" fill="#e8590c"/>' +
        '<circle cx="32" cy="30" r="10.5" fill="#d9480f" stroke="#ffe066" stroke-width="1.4"/>' +
        '<path d="M18 53 C20 40, 44 40, 46 53 Z" fill="#8a1c08" stroke="#f5c84c" stroke-width="1.4"/>' +
        '<circle cx="28" cy="29" r="1.8" fill="#fff3bf"/><circle cx="36" cy="29" r="1.8" fill="#fff3bf"/>' +
        '<path d="M29 33 L32 38 L35 33 Z" fill="#ffe066"/>'
    },
    {
      id: 'panda-emperor',
      name: '功夫熊貓大帝',
      vip: true,
      bg: 'radial-gradient(circle at 50% 25%, #37614e 0%, #10211a 100%)',
      svg:
        '<circle cx="21" cy="18" r="5.5" fill="#212529"/><circle cx="43" cy="18" r="5.5" fill="#212529"/>' +
        '<ellipse cx="32" cy="29" rx="14.5" ry="12.5" fill="#fffdf8"/>' +
        '<ellipse cx="26" cy="28" rx="4.2" ry="3.5" fill="#212529" transform="rotate(-15 26 28)"/>' +
        '<ellipse cx="38" cy="28" rx="4.2" ry="3.5" fill="#212529" transform="rotate(15 38 28)"/>' +
        '<circle cx="26.5" cy="28" r="1.3" fill="#fff"/><circle cx="37.5" cy="28" r="1.3" fill="#fff"/>' +
        '<ellipse cx="32" cy="33" rx="2.8" ry="2" fill="#212529"/>' +
        '<path d="M18 53 C19 41, 45 41, 46 53 Z" fill="#b82124" stroke="#f5c84c" stroke-width="1.6"/>' +
        '<path d="M24 16 L28 11 L32 15 L36 11 L40 16 Z" fill="#f5c84c" stroke="#9c6b12" stroke-width="0.9"/>'
    },
    {
      id: 'celestial-empress',
      name: '月華仙后',
      vip: true,
      bg: 'radial-gradient(circle at 50% 25%, #3d487d 0%, #11162e 100%)',
      svg:
        '<circle cx="32" cy="24" r="18" fill="none" stroke="#ffe799" stroke-width="1.2" stroke-dasharray="3 2.5"/>' +
        '<circle cx="32" cy="26" r="10" fill="#fde5cf"/>' +
        '<path d="M18 26 C18 11, 46 11, 46 26 L48 40 C43 35, 41 29, 41 24 C34 20, 26 20, 22 24 C21 29, 20 35, 16 40 Z" fill="#1b1e36"/>' +
        '<path d="M24 16 Q32 8 40 16 Q32 13 24 16 Z" fill="#fae090"/>' +
        '<circle cx="32" cy="11" r="2.2" fill="#74c0fc"/>' +
        '<path d="M17 53 C19 39, 45 39, 47 53 Z" fill="#2c3e75" stroke="#fae090" stroke-width="1.5"/>' +
        '<circle cx="28.5" cy="26" r="1.3" fill="#1d2226"/><circle cx="35.5" cy="26" r="1.3" fill="#1d2226"/>' +
        '<path d="M30 31 Q32 33 34 31" fill="none" stroke="#d6336c" stroke-width="1.4" stroke-linecap="round"/>'
    },
    {
      id: 'jade-emperor',
      name: '天庭雀帝',
      vip: true,
      bg: 'radial-gradient(circle at 50% 25%, #b58c28 0%, #2b1d04 100%)',
      svg:
        '<path d="M16 14 L48 14 L44 19 L20 19 Z" fill="#1c1f24" stroke="#ffe066" stroke-width="1.2"/>' +
        '<line x1="20" y1="19" x2="20" y2="25" stroke="#ffe066" stroke-width="1.2"/>' +
        '<line x1="24" y1="19" x2="24" y2="25" stroke="#ffe066" stroke-width="1.2"/>' +
        '<line x1="40" y1="19" x2="40" y2="25" stroke="#ffe066" stroke-width="1.2"/>' +
        '<line x1="44" y1="19" x2="44" y2="25" stroke="#ffe066" stroke-width="1.2"/>' +
        '<circle cx="32" cy="27" r="10" fill="#f5d0a9"/>' +
        '<path d="M25 32 Q32 39 39 32 C38 41, 35 45, 32 46 C29 45, 26 41, 25 32 Z" fill="#212529"/>' +
        '<path d="M16 53 C18 39, 46 39, 48 53 Z" fill="#e5a926" stroke="#fff3bf" stroke-width="1.6"/>' +
        '<circle cx="28" cy="26.5" r="1.4" fill="#1c1f24"/><circle cx="36" cy="26.5" r="1.4" fill="#1c1f24"/>'
    }
  ];

  var FRAMES = [
    { id: 'gold', name: '鎏金', swatch: 'linear-gradient(135deg, #fff0b3, #d9ad4e, #8c6216)' },
    { id: 'jade', name: '翡翠', swatch: 'linear-gradient(135deg, #96f2d7, #20a37d, #0b4f3d)' },
    { id: 'crimson', name: '朱砂', swatch: 'linear-gradient(135deg, #ff8787, #c92a2a, #690b0e)' },
    { id: 'obsidian', name: '曜石', swatch: 'linear-gradient(135deg, #ced4da, #495057, #16191d)' },
    { id: 'aurora', name: '極光', vip: true, swatch: 'linear-gradient(135deg, #66d9e8, #9775fa, #63e6be)' },
    { id: 'phoenix-fire', name: '赤焰', vip: true, swatch: 'linear-gradient(135deg, #ffe066, #ff6b35, #c92a2a)' },
    { id: 'crown-diamond', name: '鑽芒', vip: true, swatch: 'linear-gradient(135deg, #ffffff, #a5d8ff, #ffd43b)' }
  ];

  var BOT_AVATARS = [
    { id: 'jade-master', frame: 'jade' },
    { id: 'shiba-boss', frame: 'gold' },
    { id: 'velvet-lady', frame: 'crimson' },
    { id: 'gold-tycoon', frame: 'obsidian' }
  ];

  function findAvatar(id) {
    for (var i = 0; i < AVATARS.length; i++) {
      if (AVATARS[i].id === id) return AVATARS[i];
    }
    return AVATARS[0];
  }

  function findFrame(id) {
    for (var i = 0; i < FRAMES.length; i++) {
      if (FRAMES[i].id === id) return FRAMES[i];
    }
    return FRAMES[0];
  }

  function hasLocalStorage() {
    try {
      if (typeof localStorage === 'undefined') return false;
      var k = '__twmj_prof_probe__';
      localStorage.setItem(k, '1');
      localStorage.removeItem(k);
      return true;
    } catch (e) {
      return false;
    }
  }

  function defaultProfile() {
    return {
      name: '玩家',
      avatarId: 'royal-dragon',
      frameId: 'gold'
    };
  }

  function normalizeProfile(p) {
    var d = defaultProfile();
    if (!p || typeof p !== 'object') return d;
    d.name = (typeof p.name === 'string' && p.name.trim()) ? p.name.trim().slice(0, 10) : '玩家';
    d.avatarId = findAvatar(p.avatarId).id;
    d.frameId = findFrame(p.frameId).id;
    return d;
  }

  function loadProfile() {
    if (hasLocalStorage()) {
      try {
        var raw = localStorage.getItem(STORAGE_KEY);
        if (raw) return normalizeProfile(JSON.parse(raw));
      } catch (e) {}
    }
    if (memoryFallback) return normalizeProfile(memoryFallback);
    return defaultProfile();
  }

  function saveProfile(partial) {
    var current = loadProfile();
    var merged = {
      name: partial && typeof partial.name === 'string' ? partial.name : current.name,
      avatarId: partial && partial.avatarId ? partial.avatarId : current.avatarId,
      frameId: partial && partial.frameId ? partial.frameId : current.frameId
    };
    var clean = normalizeProfile(merged);
    memoryFallback = clean;
    if (hasLocalStorage()) {
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(clean));
      } catch (e) {}
    }
    return clean;
  }

  function renderAvatarHtml(avatarObj, sizeClass) {
    var id = avatarObj && avatarObj.id ? avatarObj.id : 'jade-master';
    var frame = avatarObj && avatarObj.frame ? findFrame(avatarObj.frame).id : 'gold';
    var av = findAvatar(id);
    var sz = sizeClass || 'avatar-sm';
    return (
      '<span class="avatar-ring ' + sz + ' frame-' + frame + '" title="' + av.name + '">' +
        '<span class="avatar-core" style="background:' + av.bg + '">' +
          '<svg viewBox="0 0 64 64" class="avatar-svg" aria-hidden="true">' + av.svg + '</svg>' +
        '</span>' +
      '</span>'
    );
  }

  var api = {
    AVATARS: AVATARS,
    FRAMES: FRAMES,
    BOT_AVATARS: BOT_AVATARS,
    findAvatar: findAvatar,
    findFrame: findFrame,
    loadProfile: loadProfile,
    saveProfile: saveProfile,
    renderAvatarHtml: renderAvatarHtml
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  }
  if (typeof global !== 'undefined') {
    global.MJ = global.MJ || {};
    global.MJ.Avatars = api;
  }
})(typeof window !== 'undefined' ? window : globalThis);
