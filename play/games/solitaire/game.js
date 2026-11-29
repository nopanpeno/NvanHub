// Solitaire (Klondike, tarik 1 kartu). Tahap 2: tarik dari tumpukan, balik buangan.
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

  var topEl = document.getElementById('top');
  var tableauEl = document.getElementById('tableau');
  var movesEl = document.getElementById('moves');
  var msg = document.getElementById('msg');
  var again = document.getElementById('again');

  var stock, waste, foundations, tableau, moves;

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
    topEl.appendChild(w);

    for (var f = 0; f < 4; f++) {
      var pile = foundations[f];
      var fe = pile.length ? cardEl(pile[pile.length - 1]) : slotEl('found', 'Fondasi ' + (f + 1) + ' kosong');
      fe.classList.add('found');
      if (f === 0) fe.classList.add('found-first');
      topEl.appendChild(fe);
    }

    tableauEl.replaceChildren();
    tableau.forEach(function (col, ci) {
      var colEl = document.createElement('div');
      colEl.className = 'col';
      var y = 0;
      col.forEach(function (card) {
        var el = cardEl(card);
        el.style.top = y + 'px';
        colEl.appendChild(el);
        y += card.up ? GAP_UP : GAP_DOWN;
      });
      // Tinggi kolom = kartu terakhir penuh, supaya layout tidak lompat.
      var ratio = 7 / 5;
      var colW = tableauEl.clientWidth ? (tableauEl.clientWidth - 24) / 7 : 45;
      colEl.style.height = (col.length ? y - (col[col.length - 1].up ? GAP_UP : GAP_DOWN) + colW * ratio : colW * ratio) + 'px';
      if (!col.length) colEl.appendChild(slotEl('', 'Kolom ' + (ci + 1) + ' kosong'));
      tableauEl.appendChild(colEl);
    });

    movesEl.textContent = 'Langkah: ' + moves;
  }

  function focusStock() {
    var el = topEl.querySelector('.stock');
    if (el) el.focus();
  }

  // Ketuk tumpukan: buka 1 kartu ke buangan. Tumpukan habis: balik buangan jadi tumpukan.
  function drawFromStock() {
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

  function start() {
    deal();
    msg.textContent = 'Papan baru. Ketuk tumpukan untuk buka kartu. Pindah kartu menyusul.';
    render();
  }

  topEl.addEventListener('click', function (e) {
    if (e.target.closest('.stock')) drawFromStock();
  });

  window.addEventListener('resize', render);
  again.addEventListener('click', start);
  start();
})();
