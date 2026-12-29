// The same home button in every game: a round coloured button with a house, top left.
// It steps back one screen inside the game when the page says it can, and otherwise leaves for the arcade.
// A page may set window.ARCADE_HOME = { back: function () { return true if it went back a screen } } before this script.
(function () {
  'use strict';
  if (document.getElementById('ahome')) return;
  var s = document.createElement('style');
  s.textContent =
    '#ahome{position:fixed;z-index:9000;left:calc(8px + env(safe-area-inset-left));top:calc(8px + env(safe-area-inset-top));width:44px;height:44px;padding:0;border:0;border-radius:50%;cursor:pointer;' +
    'background:linear-gradient(160deg,#ffb35c 0%,#f76b5e 55%,#e0457b 100%);box-shadow:0 3px 0 #a8324f,0 6px 12px rgba(40,20,40,.35),inset 0 0 0 2.5px rgba(255,255,255,.92),inset 0 6px 8px rgba(255,255,255,.28);' +
    'display:grid;place-items:center;touch-action:manipulation;-webkit-tap-highlight-color:transparent;transition:transform .14s cubic-bezier(.3,1.8,.5,1),box-shadow .12s}' +
    '#ahome:active{transform:translateY(3px) scale(.94);box-shadow:0 0 0 #a8324f,0 2px 5px rgba(40,20,40,.35),inset 0 0 0 2.5px rgba(255,255,255,.92)}' +
    '#ahome svg{width:24px;height:24px;display:block;filter:drop-shadow(0 1.5px 0 rgba(120,30,50,.45))}' +
    '#ahome.go svg{animation:ahomego .3s ease-in forwards}@keyframes ahomego{to{transform:scale(.3) rotate(-25deg);opacity:0}}';
  document.head.appendChild(s);
  var b = document.createElement('button'); b.id = 'ahome'; b.type = 'button'; b.setAttribute('aria-label', 'Home');
  b.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3.2 11.300 12 3.400l8.800 7.900" fill="none" stroke="#fff" stroke-width="2.600" stroke-linecap="round" stroke-linejoin="round"/><path d="M6 10.200V19a1.200 1.200 0 0 0 1.200 1.200h3.300v-4.700h3v4.700h3.300A1.200 1.200 0 0 0 18 19v-8.800L12 4.900z" fill="#fff"/></svg>';
  function add() { document.body.appendChild(b); }
  if (document.body) add(); else document.addEventListener('DOMContentLoaded', add);
  var leaving = false;
  b.addEventListener('click', function (e) {
    e.stopPropagation(); if (leaving) return;
    var c = window.ARCADE_HOME, went = false;
    try { went = !!(c && c.back && c.back()); } catch (err) { went = false; }
    if (went) return;
    leaving = true; b.classList.add('go');
    try { window.dispatchEvent(new Event('pagehide')); } catch (err) { }       // lets the game save first
    setTimeout(function () { location.href = '../'; }, 160);
  });
  ['pointerdown', 'pointerup', 'touchstart', 'mousedown'].forEach(function (n) { b.addEventListener(n, function (e) { e.stopPropagation(); }); });
  window.addEventListener('pageshow', function () { leaving = false; b.classList.remove('go'); });
})();
