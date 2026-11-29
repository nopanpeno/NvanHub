// Solitaire (Klondike, tarik 1 kartu). Ketuk kartu untuk pilih, ketuk tujuan untuk pindah.
// Urungkan memakai riwayat snapshot. Skor terbaik = langkah paling sedikit saat menang.
(function () {
  var SUITS = [
    { s: '♠︎', red: false, name: 'sekop' },
    { s: '♥︎', red: true, name: 'hati' },
    { s: '♦︎', red: true, name: 'wajik' },
    { s: '♣︎', red: false, name: 'keriting' }
  ];
  var RANKS = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];
  var GAP_DOWN = 10;
  var GAP_UP = 28;
  var BEST_KEY = 'solitaire:best';
  var HISTORY_LIMIT = 200;

  var topEl = document.getElementById('top');
  var tableauEl = document.getElementById('tableau');
  var movesEl = document.getElementById('moves');
  var msg = document.getElementById('msg');
  var again = document.getElementById('again');
  var undoEl = document.getElementById('undo');
  var bestEl = document.getElementById('best');

  var history = [];

  var stock, waste, foundations, tableau, moves, sel, won;

  function shuffle(a) {
    for (var i = a.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var t = a[i]; a[i] = a[j]; a[j] = t;
    }
    return a;
  }

  function newDeck() {
    var d = [];
    SUITS.forEach(function (suit, si) {
      RANKS.forEach(function (r, ri) {
        d.push({ suit: si, rank: ri, up: false });
      });
    });
    return shuffle(d);
  }

  function deal() {
    var deck = newDeck();
    tableau = [];
    for (var c = 0; c < 7; c++) {
      var col = deck.splice(0, c + 1);
      col[col.length - 1].up = true;
      tableau.push(col);
    }
    stock = deck;
    waste = [];
    foundations = [[], [], [], []];
    moves = 0;
    sel = null;
    won = false;
    history = [];
  }

  function cardName(card) {
    return RANKS[card.rank] + ' ' + SUITS[card.suit].name;
  }

  function cardEl(card) {
    var el = document.createElement('button');
    el.type = 'button';
    if (!card.up) {
      el.className = 'card down';
      el.setAttribute('aria-label', 'Kartu tertutup');
      return el;
    }
    el.className = 'card' + (SUITS[card.suit].red ? ' red' : '');
    el.setAttribute('aria-label', cardName(card));
    var face = document.createElement('span');
    face.className = 'face';
    face.textContent = RANKS[card.rank] + SUITS[card.suit].s;
    el.appendChild(face);
    return el;
  }

  function tag(el, zone, a, b) {
    el.dataset.zone = zone;
    if (zone === 'tab') { el.dataset.col = a; if (b !== undefined) el.dataset.idx = b; }
    if (zone === 'found') el.dataset.f = a;
    return el;
  }

  function slotEl(cls, label) {
    var el = document.createElement('button');
    el.type = 'button';
    el.className = 'slot ' + cls;
    el.setAttribute('aria-label', label);
    return el;
  }

  function render() {
    topEl.replaceChildren();

    var st = stock.length ? cardEl({ up: false }) : slotEl('stock', waste.length ? 'Tumpukan kosong, ketuk untuk balik buangan' : 'Tumpukan kosong');
    st.classList.add('stock');
    if (stock.length) {
      var n = document.createElement('span');
      n.className = 'count';
      n.textContent = stock.length;
      st.appendChild(n);
      st.setAttribute('aria-label', 'Tumpukan, ' + stock.length + ' kartu');
    }
    topEl.appendChild(st);

    var w = waste.length ? cardEl(waste[waste.length - 1]) : slotEl('waste', 'Buangan kosong');
    w.classList.add('waste');
    tag(w, 'waste');
    if (sel && sel.from === 'waste') markSel(w);
    topEl.appendChild(w);

    for (var f = 0; f < 4; f++) {
      var pile = foundations[f];
      var fe = pile.length ? cardEl(pile[pile.length - 1]) : slotEl('found', 'Fondasi ' + (f + 1) + ' kosong');
      fe.classList.add('found');
      if (f === 0) fe.classList.add('found-first');
      tag(fe, 'found', f);
      if (sel && sel.from === 'found' && sel.f === f) markSel(fe);
      topEl.appendChild(fe);
    }

    tableauEl.replaceChildren();
    tableau.forEach(function (col, ci) {
      var colEl = document.createElement('div');
      colEl.className = 'col';
      var y = 0;
      tag(colEl, 'tab', ci);
      col.forEach(function (card, k) {
        var el = tag(cardEl(card), 'tab', ci, k);
        if (sel && sel.from === 'tab' && sel.col === ci && k >= sel.idx) markSel(el);
        el.style.top = y + 'px';
        colEl.appendChild(el);
        y += card.up ? GAP_UP : GAP_DOWN;
      });
      // Tinggi kolom = kartu terakhir penuh, supaya layout tidak lompat.
      var ratio = 7 / 5;
      var colW = tableauEl.clientWidth ? (tableauEl.clientWidth - 24) / 7 : 45;
      colEl.style.height = (col.length ? y - (col[col.length - 1].up ? GAP_UP : GAP_DOWN) + colW * ratio : colW * ratio) + 'px';
      if (!col.length) colEl.appendChild(tag(slotEl('', 'Kolom ' + (ci + 1) + ' kosong'), 'tab', ci));
      tableauEl.appendChild(colEl);
    });

    movesEl.textContent = 'Langkah: ' + moves;
    undoEl.disabled = !history.length;
  }

  function snapshot() {
    history.push(JSON.stringify({ stock: stock, waste: waste, foundations: foundations, tableau: tableau, moves: moves }));
    if (history.length > HISTORY_LIMIT) history.shift();
  }

  function restore() {
    if (!history.length) return;
    var s = JSON.parse(history.pop());
    stock = s.stock; waste = s.waste; foundations = s.foundations; tableau = s.tableau; moves = s.moves;
    sel = null;
    won = false;
    msg.textContent = 'Langkah dibatalkan.';
    render();
    focusStock();
  }

  function loadBest() {
    try {
      var v = parseInt(window.nvanplayStorage.getItem(BEST_KEY), 10);
      return v > 0 ? v : null;
    } catch (e) { return null; }
  }

  function saveBest(n) {
    try { window.nvanplayStorage.setItem(BEST_KEY, String(n)); } catch (e) { /* abaikan */ }
  }

  function showBest() {
    var b = loadBest();
    bestEl.textContent = b ? 'Terbaik: ' + b : '';
  }

  function markSel(el) {
    el.classList.add('sel');
    el.setAttribute('aria-pressed', 'true');
  }

  function focusStock() {
    var el = topEl.querySelector('.stock');
    if (el) el.focus();
  }

  // Ketuk tumpukan: buka 1 kartu ke buangan. Tumpukan habis: balik buangan jadi tumpukan.
  function drawFromStock() {
    if (!stock.length && !waste.length) return;
    snapshot();
    if (stock.length) {
      var card = stock.pop();
      card.up = true;
      waste.push(card);
      moves++;
      msg.textContent = 'Buka ' + cardName(card) + '.';
    } else if (waste.length) {
      while (waste.length) {
        var c = waste.pop();
        c.up = false;
        stock.push(c);
      }
      moves++;
      msg.textContent = 'Buangan dibalik jadi tumpukan.';
    } else {
      return;
    }
    render();
    focusStock();
  }

  function isRed(card) { return SUITS[card.suit].red; }

  // Kartu yang sedang dipilih, dari kartu dasar sampai ujung.
  function selectedRun() {
    if (!sel) return [];
    if (sel.from === 'waste') return waste.slice(-1);
    if (sel.from === 'found') return foundations[sel.f].slice(-1);
    return tableau[sel.col].slice(sel.idx);
  }

  function canToTableau(run, col) {
    var dest = tableau[col];
    if (!dest.length) return run[0].rank === 12;
    var top = dest[dest.length - 1];
    return top.up && run[0].rank === top.rank - 1 && isRed(run[0]) !== isRed(top);
  }

  function canToFoundation(run, f) {
    if (run.length !== 1) return false;
    var pile = foundations[f];
    if (!pile.length) return run[0].rank === 0;
    var top = pile[pile.length - 1];
    return run[0].suit === top.suit && run[0].rank === top.rank + 1;
  }

  function removeRun() {
    if (sel.from === 'waste') return [waste.pop()];
    if (sel.from === 'found') return [foundations[sel.f].pop()];
    var run = tableau[sel.col].splice(sel.idx);
    var left = tableau[sel.col];
    if (left.length && !left[left.length - 1].up) left[left.length - 1].up = true;
    return run;
  }

  function checkWin() {
    if (foundations.every(function (p) { return p.length === 13; })) {
      won = true;
      var best = loadBest();
      if (!best || moves < best) saveBest(moves);
      showBest();
      msg.textContent = 'Menang dalam ' + moves + ' langkah!';
    }
  }

  // Pulihkan fokus setelah render, karena render membuat ulang semua tombol.
  function focusSel(zone, a, b) {
    var q = '[data-zone="' + zone + '"]';
    if (zone === 'found') q += '[data-f="' + a + '"]';
    if (zone === 'tab') q += '[data-col="' + a + '"][data-idx="' + b + '"]';
    var el = document.querySelector(q);
    if (el) el.focus();
  }

  function tryMove(zone, a) {
    var run = selectedRun();
    var ok = zone === 'tab' ? canToTableau(run, a) : canToFoundation(run, a);
    if (!ok) { msg.textContent = 'Tidak bisa pindah ke sini.'; return; }
    snapshot();
    var name = cardName(run[0]);
    var runLen = run.length;
    removeRun();
    if (zone === 'tab') Array.prototype.push.apply(tableau[a], run);
    else foundations[a].push(run[0]);
    sel = null;
    moves++;
    msg.textContent = 'Pindah ' + name + (runLen > 1 ? ' dan ' + (runLen - 1) + ' kartu lain' : '') +
      (zone === 'tab' ? ' ke kolom ' + (a + 1) + '.' : ' ke fondasi.');
    render();
    checkWin();
    if (zone === 'tab') focusSel('tab', a, tableau[a].length - runLen);
    else focusSel('found', a);
  }

  function select(next) {
    sel = next;
    var run = selectedRun();
    msg.textContent = 'Terpilih ' + cardName(run[0]) + (run.length > 1 ? ' dan ' + (run.length - 1) + ' kartu di bawahnya' : '') + '. Ketuk tujuan.';
    render();
    if (next.from === 'tab') focusSel('tab', next.col, next.idx);
    else if (next.from === 'found') focusSel('found', next.f);
    else focusSel('waste');
  }

  function sameSel(a, b) {
    return a && b && a.from === b.from && a.col === b.col && a.idx === b.idx && a.f === b.f;
  }

  // Dari elemen yang diketuk jadi kartu yang bisa dipilih. null kalau tidak bisa dipilih.
  function pickable(el) {
    var z = el.dataset.zone;
    if (z === 'waste') return waste.length ? { from: 'waste' } : null;
    if (z === 'found') return foundations[+el.dataset.f].length ? { from: 'found', f: +el.dataset.f } : null;
    if (z === 'tab' && el.dataset.idx !== undefined) {
      var col = +el.dataset.col, idx = +el.dataset.idx;
      return tableau[col][idx] && tableau[col][idx].up ? { from: 'tab', col: col, idx: idx } : null;
    }
    return null;
  }

  function onBoardClick(e) {
    if (won) return;
    var el = e.target.closest('[data-zone]');
    if (!el) return;
    var pick = pickable(el);
    if (!sel) {
      if (pick) select(pick);
      return;
    }
    if (sameSel(sel, pick)) {
      sel = null;
      msg.textContent = 'Pilihan dibatalkan.';
      render();
      return;
    }
    var z = el.dataset.zone;
    if (z === 'tab') tryMove('tab', +el.dataset.col);
    else if (z === 'found') tryMove('found', +el.dataset.f);
    else if (pick) select(pick);
  }

  function start() {
    deal();
    msg.textContent = 'Papan baru. Ketuk kartu untuk pilih, lalu ketuk tujuan.';
    render();
    showBest();
  }

  topEl.addEventListener('click', function (e) {
    if (e.target.closest('.stock')) { if (!won) { sel = null; drawFromStock(); } return; }
    onBoardClick(e);
  });
  tableauEl.addEventListener('click', onBoardClick);

  window.addEventListener('resize', render);
  undoEl.addEventListener('click', restore);
  again.addEventListener('click', start);
  start();
})();
