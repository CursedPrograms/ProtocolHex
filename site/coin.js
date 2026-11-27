// Arcade Phantasm cabinet: the coin slot. The same file is in every Arcade Phantasm game.
//
//   C            insert a coin (free, endless: honest players pretend it's real money)
//   a game       costs a coin to start (the game calls Cabinet.pay() and only starts when it returns true)
//   game over    CONTINUE? counts down from 10: a coin buys a life and you carry on where you died
//
// Credits are kept in localStorage, so they carry from one cabinet to the next (pocket change).
//
//   Cabinet.init({ name: 'ORBIT', over: () => state === 'over', resume: () => { lives = 1; state = 'play'; },
//                  idle: () => state === 'attract' || state === 'over' });
(function () {
  'use strict';
  var KEY = 'arcadePhantasm.credits';
  var credits = parseInt(localStorage.getItem(KEY) || '0', 10) || 0;
  var opts = null, countdown = 0, lastTick = 0, wasOver = false, nagT = 0;
  var ac = null;

  // ---- the look: a credits counter, an INSERT COIN strip, the CONTINUE? screen, a COIN button on phones
  var css = document.createElement('style');
  css.textContent =
    '.ap-cab{position:fixed;z-index:9999;font-family:"Press Start 2P",monospace;color:#fff;pointer-events:none;' +
    'text-shadow:0 0 6px #f088e9}' +
    '.ap-credits{top:10px;left:50%;transform:translateX(-50%);font-size:10px;letter-spacing:2px;opacity:.85}' +
    '.ap-credits.bump{color:#f088e9;opacity:1}' +
    '.ap-insert{bottom:16%;left:0;right:0;text-align:center;font-size:clamp(12px,2.4vw,20px);color:#f088e9;display:none}' +
    '.ap-insert.on{display:block;animation:ap-blink 1s steps(2) infinite}' +
    '.ap-insert small{display:block;margin-top:10px;font-size:9px;color:#34a9e3;text-shadow:none}' +
    '@keyframes ap-blink{50%{opacity:0}}' +
    '.ap-continue{inset:0;display:none;flex-direction:column;align-items:center;justify-content:center;gap:18px;' +
    'background:rgba(2,6,17,.88);text-align:center}' +
    '.ap-continue.on{display:flex}' +
    '.ap-continue b{font:normal clamp(40px,9vw,96px)/1 "Creepster","Press Start 2P",cursive;color:#f088e9;letter-spacing:4px}' +
    '.ap-continue i{font-style:normal;font-size:clamp(36px,8vw,80px)}' +
    '.ap-continue span{font-size:clamp(10px,1.8vw,14px);color:#34a9e3}' +
    '.ap-continue em{font-style:normal;font-size:9px;color:#6f8aa3}' +
    '.ap-coin{bottom:12px;left:12px;pointer-events:auto;font:10px "Press Start 2P",monospace;color:#f088e9;' +
    'background:rgba(0,23,37,.75);border:2px solid #f088e9;border-radius:10px;padding:12px 14px;display:none}' +
    '@media (pointer:coarse){.ap-coin{display:block}}';
  document.head.appendChild(css);
  // the cabinet's own fonts, whatever the game loads
  if (!document.querySelector('link[href*="Creepster"]')) {
    var fonts = document.createElement('link');
    fonts.rel = 'stylesheet';
    fonts.href = 'https://fonts.googleapis.com/css2?family=Press+Start+2P&family=Creepster&display=swap';
    document.head.appendChild(fonts);
  }

  function el(cls, html) { var d = document.createElement('div'); d.className = 'ap-cab ' + cls; d.innerHTML = html || ''; return d; }
  var hudCredits = el('ap-credits'), insert = el('ap-insert', 'INSERT COIN<small>PRESS C</small>');
  var cont = el('ap-continue', '<b>CONTINUE?</b><i>10</i><span></span><em>A COIN BUYS A LIFE</em>');
  var coinBtn = document.createElement('button');
  coinBtn.type = 'button'; coinBtn.className = 'ap-cab ap-coin'; coinBtn.textContent = 'COIN';
  function mount() { [hudCredits, insert, cont, coinBtn].forEach(function (n) { document.body.appendChild(n); }); }
  if (document.body) mount(); else document.addEventListener('DOMContentLoaded', mount);

  function save() { localStorage.setItem(KEY, String(credits)); }
  function show() {
    hudCredits.textContent = 'CREDITS ' + credits;
    cont.querySelector('span').textContent = credits > 0 ? 'PRESS START TO USE A CREDIT' : 'INSERT COIN  (C)';
  }

  function chime() {
    try {
      ac = ac || new (window.AudioContext || window.webkitAudioContext)();
      [988, 1319].forEach(function (f, i) {
        var o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime + i * 0.07;
        o.type = 'square'; o.frequency.value = f;
        g.gain.setValueAtTime(0.06, t); g.gain.exponentialRampToValueAtTime(0.0001, t + (i ? 0.25 : 0.07));
        o.connect(g); g.connect(ac.destination); o.start(t); o.stop(t + 0.3);
      });
    } catch (e) { /* no sound, still a coin */ }
  }

  function insertCoin() {
    credits++; save(); chime();
    hudCredits.classList.add('bump'); setTimeout(function () { hudCredits.classList.remove('bump'); }, 400);
    if (countdown > 0) useContinue();
    show();
  }
  function useContinue() {
    if (credits < 1 || !opts) return;
    credits--; save();
    countdown = 0; cont.classList.remove('on'); wasOver = false;
    opts.resume();
    show();
  }

  // ---- the game's side
  window.Cabinet = {
    init: function (o) { opts = o; show(); requestAnimationFrame(tick); },
    // a credit for a new game: true when there was one (and it's now spent)
    pay: function () {
      if (/shot/.test(location.hash + location.search)) return true;   // README screenshot modes stay free
      if (countdown > 0) return false;
      if (credits < 1) { nagT = 2.5; return false; }
      credits--; save(); show();
      return true;
    },
    insertCoin: insertCoin,
    get credits() { return credits; },
    get continuing() { return countdown > 0; },
  };

  function tick(now) {
    var dt = lastTick ? Math.min(0.1, (now - lastTick) / 1000) : 0; lastTick = now;
    if (opts) {
      var over = !!opts.over();
      if (over && !wasOver) { countdown = 10; cont.classList.add('on'); show(); }
      wasOver = over;
      if (countdown > 0) {
        countdown -= dt;
        cont.querySelector('i').textContent = String(Math.max(0, Math.ceil(countdown)));
        if (countdown <= 0) { countdown = 0; cont.classList.remove('on'); }
      }
      if (nagT > 0) nagT -= dt;
      var idle = opts.idle ? opts.idle() : false;
      insert.classList.toggle('on', countdown <= 0 && credits < 1 && (idle || nagT > 0));
    }
    requestAnimationFrame(tick);
  }

  // ---- input: C anywhere; while CONTINUE? is up, the game's own keys wait
  window.addEventListener('keydown', function (e) {
    if (e.key === 'c' || e.key === 'C') {
      if (!e.ctrlKey && !e.metaKey && !e.altKey) { insertCoin(); e.preventDefault(); e.stopImmediatePropagation(); }
      return;
    }
    if (countdown > 0) {
      if ((e.key === 'Enter' || e.key === ' ') && credits > 0) useContinue();
      e.preventDefault(); e.stopImmediatePropagation();
    }
  }, true);
  ['pointerdown', 'touchstart', 'mousedown', 'click'].forEach(function (ev) {
    window.addEventListener(ev, function (e) {
      if (e.target === coinBtn) return;
      if (countdown > 0) {
        if (ev === 'pointerdown' && credits > 0) useContinue();
        e.stopImmediatePropagation();
      }
    }, true);
  });
  coinBtn.addEventListener('pointerdown', function (e) { e.preventDefault(); e.stopPropagation(); insertCoin(); });
})();
