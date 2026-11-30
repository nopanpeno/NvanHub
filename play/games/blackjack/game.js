// Blackjack, 1 sampai 3 pemain lawan dealer. Pakai poin, bukan uang.
// Tahap ini: pilih pemain, kocok dek, nilai tangan, bagi kartu.
(function () {
  var SUITS = ['♠︎', '♥︎', '♦︎', '♣︎'];
  var RED = [false, true, true, false];
  var RANKS = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];
  var MAX_PLAYERS = 3;
  var RESHUFFLE_BELOW = 15;

  var setupEl = document.getElementById('setup');
  var tableEl = document.getElementById('table');
  var countEl = document.getElementById('count');
  var namesEl = document.getElementById('names');
  var startBtn = document.getElementById('start');
  var dealBtn = document.getElementById('deal');
  var setupBtn = document.getElementById('setupBtn');
  var dealerEl = document.getElementById('dealer');
  var playersEl = document.getElementById('players');
  var msg = document.getElementById('msg');

  var count = 1;
  var names = ['Pemain 1', 'Pemain 2', 'Pemain 3'];
  var players = [];   // { name, hand: [], points }
  var dealer = [];    // tangan dealer
  var deck = [];
  var round = 0;

  // ---- Logika kartu ----

  function shuffle(a) {
    for (var i = a.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var t = a[i]; a[i] = a[j]; a[j] = t;
    }
    return a;
  }

  function newDeck() {
    var d = [];
    for (var s = 0; s < 4; s++) {
      for (var r = 0; r < 13; r++) d.push({ suit: s, rank: r });
    }
    return shuffle(d);
  }

  // As = 11 dulu. J, Q, K = 10.
  function cardValue(card) {
    if (card.rank === 0) return 11;
    return Math.min(card.rank + 1, 10);
  }

  // Nilai terbaik: As turun dari 11 ke 1 kalau total lebih dari 21.
  function handValue(hand) {
    var total = 0, aces = 0;
    hand.forEach(function (c) {
      total += cardValue(c);
      if (c.rank === 0) aces++;
    });
    while (total > 21 && aces > 0) { total -= 10; aces--; }
    return total;
  }

  function isBlackjack(hand) {
    return hand.length === 2 && handValue(hand) === 21;
  }

  // Dek dikocok ulang hanya di awal ronde, supaya kartu di meja tidak muncul dobel.
  function drawCard() {
    return deck.pop();
  }

  function cardName(c) {
    return RANKS[c.rank] + ' ' + ['sekop', 'hati', 'wajik', 'keriting'][c.suit];
  }

  // ---- Tampilan ----

  function cardEl(card, hidden) {
    var el = document.createElement('div');
    if (hidden) {
      el.className = 'card down';
      el.setAttribute('aria-label', 'Kartu tertutup');
      return el;
    }
    el.className = 'card' + (RED[card.suit] ? ' red' : '');
    el.textContent = RANKS[card.rank] + SUITS[card.suit];
    el.setAttribute('aria-label', cardName(card));
    return el;
  }

  function handEl(title, hand, hideSecond) {
    var wrap = document.createElement('div');
    wrap.className = 'hand';
    var head = document.createElement('h2');
    var name = document.createElement('span');
    name.textContent = title;
    var score = document.createElement('span');
    if (!hand.length) score.textContent = '';
    else if (hideSecond) score.textContent = '?';
    else score.textContent = handValue(hand) + (isBlackjack(hand) ? ' Blackjack!' : '');
    head.appendChild(name);
    head.appendChild(score);
    wrap.appendChild(head);

    var cards = document.createElement('div');
    cards.className = 'cards';
    hand.forEach(function (c, i) { cards.appendChild(cardEl(c, hideSecond && i === 1)); });
    wrap.appendChild(cards);
    return wrap;
  }

  function renderTable() {
    // Kartu kedua dealer tertutup sampai tahap dealer main.
    dealerEl.replaceChildren(handEl('Dealer', dealer, dealer.length > 0));
    playersEl.replaceChildren.apply(playersEl, players.map(function (p) {
      return handEl(p.name + ' (' + p.points + ' poin)', p.hand, false);
    }));
  }

  function renderSetup() {
    countEl.querySelectorAll('button').forEach(function (b) {
      b.setAttribute('aria-pressed', String(+b.dataset.n === count));
    });
    namesEl.replaceChildren();
    for (var i = 0; i < count; i++) {
      var id = 'name' + i;
      var wrap = document.createElement('div');
      wrap.className = 'field';
      var lab = document.createElement('label');
      lab.htmlFor = id;
      lab.textContent = 'Nama pemain ' + (i + 1);
      var inp = document.createElement('input');
      inp.id = id;
      inp.maxLength = 12;
      inp.autocomplete = 'off';
      inp.value = names[i];
      inp.dataset.i = String(i);
      wrap.appendChild(lab);
      wrap.appendChild(inp);
      namesEl.appendChild(wrap);
    }
  }

  // ---- Aksi ----

  function startGame() {
    players = [];
    for (var i = 0; i < count; i++) {
      var n = (names[i] || '').trim() || ('Pemain ' + (i + 1));
      players.push({ name: n, hand: [], points: 0 });
    }
    round = 0;
    dealer = [];
    setupEl.hidden = true;
    tableEl.hidden = false;
    msg.textContent = 'Ketuk Bagi kartu untuk mulai ronde.';
    renderTable();
  }

  function dealRound() {
    round++;
    if (deck.length < RESHUFFLE_BELOW) deck = newDeck();
    players.forEach(function (p) { p.hand = [drawCard(), drawCard()]; });
    dealer = [drawCard(), drawCard()];
    var naturals = players.filter(function (p) { return isBlackjack(p.hand); }).map(function (p) { return p.name; });
    msg.textContent = 'Ronde ' + round + ' dibagi.' +
      (naturals.length ? ' Blackjack: ' + naturals.join(', ') + '.' : '');
    renderTable();
  }

  countEl.addEventListener('click', function (e) {
    var n = e.target.closest('[data-n]');
    if (!n) return;
    count = Math.min(+n.dataset.n, MAX_PLAYERS);
    renderSetup();
  });
  namesEl.addEventListener('input', function (e) {
    var i = +e.target.dataset.i;
    names[i] = e.target.value;
  });
  startBtn.addEventListener('click', startGame);
  dealBtn.addEventListener('click', dealRound);
  setupBtn.addEventListener('click', function () {
    setupEl.hidden = false;
    tableEl.hidden = true;
    renderSetup();
  });

  renderSetup();
})();
