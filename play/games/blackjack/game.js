// Blackjack, 1 sampai 3 pemain lawan dealer. Pakai poin, bukan uang.
// Giliran Tarik/Stop tiap pemain, dealer main sampai 17, lalu poin dihitung.
// Aturan poin: menang +1, blackjack menang +1,5, kalah -1, seri 0. Bust selalu kalah.
(function () {
  var SUITS = ['♠︎', '♥︎', '♦︎', '♣︎'];
  var SUIT_NAMES = ['sekop', 'hati', 'wajik', 'keriting'];
  var RED = [false, true, true, false];
  var RANKS = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];
  var MAX_PLAYERS = 3;
  var RESHUFFLE_BELOW = 15;
  var DEALER_STANDS = 17;

  var setupEl = document.getElementById('setup');
  var tableEl = document.getElementById('table');
  var countEl = document.getElementById('count');
  var namesEl = document.getElementById('names');
  var startBtn = document.getElementById('start');
  var dealBtn = document.getElementById('deal');
  var hitBtn = document.getElementById('hit');
  var standBtn = document.getElementById('stand');
  var setupBtn = document.getElementById('setupBtn');
  var dealerEl = document.getElementById('dealer');
  var playersEl = document.getElementById('players');
  var msg = document.getElementById('msg');

  var count = 1;
  var names = ['Pemain 1', 'Pemain 2', 'Pemain 3'];
  var players = [];   // { name, hand: [], points, status }
  var dealer = [];    // tangan dealer
  var deck = [];
  var round = 0;
  var phase = 'idle'; // idle | players | done
  var turn = -1;      // indeks pemain yang sedang giliran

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

  function cardKey(c) { return c.suit * 13 + c.rank; }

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

  // Dek habis di tengah ronde: kocok ulang tanpa kartu yang masih di meja,
  // supaya tidak ada kartu dobel dan tidak kehabisan kartu.
  function drawCard() {
    if (!deck.length) {
      var used = {};
      dealer.forEach(function (c) { used[cardKey(c)] = true; });
      players.forEach(function (p) {
        p.hand.forEach(function (c) { used[cardKey(c)] = true; });
      });
      deck = newDeck().filter(function (c) { return !used[cardKey(c)]; });
    }
    return deck.pop();
  }

  function cardName(c) {
    return RANKS[c.rank] + ' ' + SUIT_NAMES[c.suit];
  }

  // Poin ditampilkan dengan koma: 1,5.
  function fmt(n) { return String(n).replace('.', ','); }
  function fmtDelta(d) { return d > 0 ? '+' + fmt(d) : d < 0 ? '-' + fmt(-d) : '0'; }

  // Hitung hasil tiap pemain lawan dealer. Kembalikan teks ringkas.
  function settle() {
    var dv = handValue(dealer);
    var dBJ = isBlackjack(dealer);
    var dBust = dv > 21;
    var parts = [];
    players.forEach(function (p) {
      var pv = handValue(p.hand);
      var r;
      if (p.status === 'bust') r = { label: 'kalah', delta: -1 };
      else if (p.status === 'blackjack' && dBJ) r = { label: 'seri', delta: 0 };
      else if (p.status === 'blackjack') r = { label: 'blackjack', delta: 1.5 };
      else if (dBJ) r = { label: 'kalah', delta: -1 };
      else if (dBust || pv > dv) r = { label: 'menang', delta: 1 };
      else if (pv < dv) r = { label: 'kalah', delta: -1 };
      else r = { label: 'seri', delta: 0 };
      p.points = Math.round((p.points + r.delta) * 10) / 10;
      p.result = r;
      parts.push(p.name + ' ' + r.label + ' ' + fmtDelta(r.delta));
    });
    return parts.join('. ');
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

  function handEl(title, hand, hideSecond, isTurn) {
    var wrap = document.createElement('div');
    wrap.className = 'hand' + (isTurn ? ' turn' : '');
    var head = document.createElement('h2');
    var name = document.createElement('span');
    name.textContent = title;
    var score = document.createElement('span');
    if (!hand.length) score.textContent = '';
    else if (hideSecond) score.textContent = '?';
    else {
      var v = handValue(hand);
      score.textContent = v + (isBlackjack(hand) ? ' Blackjack!' : v > 21 ? ' Bust' : '');
    }
    head.appendChild(name);
    head.appendChild(score);
    wrap.appendChild(head);

    var cards = document.createElement('div');
    cards.className = 'cards';
    hand.forEach(function (c, i) { cards.appendChild(cardEl(c, hideSecond && i === 1)); });
    wrap.appendChild(cards);
    return wrap;
  }

  function render() {
    // Kartu kedua dealer tertutup sampai giliran dealer.
    var hideHole = phase === 'players';
    dealerEl.replaceChildren(handEl('Dealer', dealer, hideHole, false));
    playersEl.replaceChildren.apply(playersEl, players.map(function (p, i) {
      var label = p.name + ' (' + fmt(p.points) + ' poin)';
      if (p.result) label += ' · ' + p.result.label + ' ' + fmtDelta(p.result.delta);
      else if (p.status === 'stand') label += ' · Stop';
      return handEl(label, p.hand, false, phase === 'players' && i === turn);
    }));
    var playing = phase === 'players';
    hitBtn.hidden = !playing;
    standBtn.hidden = !playing;
    dealBtn.disabled = phase === 'players';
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
      players.push({ name: n, hand: [], points: 0, status: 'playing', result: null });
    }
    round = 0;
    dealer = [];
    phase = 'idle';
    turn = -1;
    setupEl.hidden = true;
    tableEl.hidden = false;
    msg.textContent = 'Ketuk Bagi kartu untuk mulai ronde.';
    render();
  }

  function dealRound() {
    round++;
    if (deck.length < RESHUFFLE_BELOW) deck = newDeck();
    players.forEach(function (p) { p.hand = []; p.status = 'playing'; p.result = null; });
    dealer = [];
    players.forEach(function (p) { p.hand.push(drawCard()); });
    dealer.push(drawCard());
    players.forEach(function (p) { p.hand.push(drawCard()); });
    dealer.push(drawCard());

    var naturals = [];
    players.forEach(function (p) {
      if (isBlackjack(p.hand)) { p.status = 'blackjack'; naturals.push(p.name); }
    });
    phase = 'players';
    turn = -1;
    nextTurn(0, 'Ronde ' + round + ' dibagi.' + (naturals.length ? ' Blackjack: ' + naturals.join(', ') + '.' : ''));
  }

  // Cari pemain berikutnya yang masih main. Kalau tidak ada, giliran dealer.
  function nextTurn(from, prefix) {
    for (var i = from; i < players.length; i++) {
      if (players[i].status === 'playing') {
        turn = i;
        msg.textContent = (prefix ? prefix + ' ' : '') + 'Giliran ' + players[i].name + '. Tarik atau Stop.';
        render();
        return;
      }
    }
    turn = -1;
    dealerPlay(prefix);
  }

  function hit() {
    if (phase !== 'players' || turn < 0) return;
    var p = players[turn];
    var card = drawCard();
    p.hand.push(card);
    var v = handValue(p.hand);
    if (v > 21) {
      p.status = 'bust';
      nextTurn(turn + 1, p.name + ' dapat ' + cardName(card) + ', bust di ' + v + '.');
    } else if (v === 21) {
      p.status = 'stand';
      nextTurn(turn + 1, p.name + ' dapat ' + cardName(card) + ', 21. Otomatis stop.');
    } else {
      msg.textContent = p.name + ' dapat ' + cardName(card) + '. Total ' + v + '. Tarik atau Stop?';
      render();
    }
  }

  function stand() {
    if (phase !== 'players' || turn < 0) return;
    var p = players[turn];
    p.status = 'stand';
    nextTurn(turn + 1, p.name + ' stop di ' + handValue(p.hand) + '.');
  }

  // Dealer ambil kartu sampai 17. Tidak ambil kalau semua pemain bust atau dealer blackjack.
  function dealerPlay(prefix) {
    phase = 'done';
    var allBust = players.length > 0 && players.every(function (p) { return p.status === 'bust'; });
    if (!isBlackjack(dealer) && !allBust) {
      while (handValue(dealer) < DEALER_STANDS) dealer.push(drawCard());
    }
    var v = handValue(dealer);
    var hasil = settle();
    msg.textContent = (prefix ? prefix + ' ' : '') + 'Dealer berhenti di ' + v + (v > 21 ? ' (bust).' : '.') +
      ' Hasil: ' + hasil + '. Ketuk Bagi kartu untuk ronde baru.';
    render();
  }

  dealBtn.addEventListener('click', dealRound);
  hitBtn.addEventListener('click', hit);
  standBtn.addEventListener('click', stand);

  countEl.addEventListener('click', function (e) {
    var n = e.target.closest('[data-n]');
    if (!n) return;
    count = Math.min(+n.dataset.n, MAX_PLAYERS);
    renderSetup();
  });
  namesEl.addEventListener('input', function (e) {
    names[+e.target.dataset.i] = e.target.value;
  });
  startBtn.addEventListener('click', startGame);
  setupBtn.addEventListener('click', function () {
    setupEl.hidden = false;
    tableEl.hidden = true;
    renderSetup();
  });

  renderSetup();
  render();
})();
