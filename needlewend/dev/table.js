// Needlewend, development only (not part of the game, not in files.json).
// Works out, for quilts 1..N, which of 64 numbered tries the game should keep, and prints the table that goes into
// js/levels.js as TABLE (one letter per quilt). Open dev/table.html, or run it through tests/drive.py:
//   drive.py out.png http://127.0.0.1:8769/needlewend/dev/table.html 400 "JSON.stringify(window.__table)"
// The choice is made by NW.choose in levels.js, the same code the game uses live beyond the table, only with a larger pool.
window.__table = { done: false, n: 0 };
(function () {
  const N = +new URLSearchParams(location.search).get('n') || 1000, POOL = 64, out = [], stats = { met: 0, short: [], ms: 0 };
  let n = 1; const t0 = performance.now();
  function chunk() {
    const t = performance.now();
    while (n <= N && performance.now() - t < 40) {
      const spec = NW.levelSpec(n), c = NW.choose(spec, POOL);
      if (!c) { out.push('A'); stats.short.push(n + ':none'); } else { out.push(NW.B64[c.a]); if (c.met) stats.met++; else stats.short.push(n + ':' + c.m.traps + '/' + c.need); }
      n++;
    }
    window.__table.n = n - 1; document.title = 'table ' + (n - 1) + '/' + N;
    if (n <= N) setTimeout(chunk, 0); else { stats.ms = Math.round(performance.now() - t0); window.__table = { done: true, n: N, table: out.join(''), met: stats.met, short: stats.short, ms: stats.ms }; document.body.textContent = out.join(''); }
  }
  chunk();
})();
