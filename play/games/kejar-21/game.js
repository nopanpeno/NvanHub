// Kejar 21: 1 sampai 3 pemain, tiap ronde ambil kartu sampai stop.
// Lewat 21 = bust. 2 sampai 3 pemain: poin = total kartu tiap ronde.
// 1 pemain: lawan Bot. Total lebih dekat 21 menang ronde (+1), seri 0.
(function () {
  var SUITS = ['♠︎', '♥︎', '♦︎', '♣︎'];
  var SUIT_NAMES = ['sekop', 'hati', 'wajik', 'keriting'];
  var RED = [false, true, true, false];
  var RANKS = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];
  var MAX_PLAYERS = 3;
  var TARGET = 21;
  var RESHUFFLE_BELOW = 15;
  var BOT_STOP = 19;
  var BOT_NAME = 'Bot';

  var setupEl = document.getElementById('setup');
  var tableEl = document.getElementById('table');
  var countEl = document.getElementById('count');
  var namesEl = document.getElementById('names');
  var startBtn = document.getElementById('start');
  var hitBtn = document.getElementById('hit');
  var standBtn = document.getElementById('stand');
  var nextBtn = document.getElementById('next');
  var setupBtn = document.getElementById('setupBtn');
  var roundEl = document.getElementById('round');
  var playersEl = document.getElementById('players');
  var msg = document.getElementById('msg');

  var count = 1;
  var names = ['Pemain 1', 'Pemain 2', 'Pemain 3'];
  var players = [];   // { name, hand: [], points, status, gain }
  var deck = [];
  var round = 0;
  var phase = 'idle'; // idle | players | done
  var turn = -1;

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

  // As = 1. Angka sesuai. J, Q, K = 10.
  function cardValue(c) { return Math.min(c.rank + 1, 10); }

  function total(hand) {
    return hand.reduce(function (t, c) { return t + cardValue(c); }, 0);
  }

  function cardKey(c) { return c.suit * 13 + c.rank; }

  // Dek habis di tengah ronde: kocok ulang tanpa kartu yang masih di meja.
  function drawCard() {
    if (!deck.length) {
      var used = {};
      players.forEach(function (p) { p.hand.forEach(function (c) { used[cardKey(c)] = true; }); });
      deck = shuffle(newDeck().filter(function (c) { return !used[cardKey(c)]; }));
    }
    return deck.pop();
  }

  function cardName(c) { return RANKS[c.rank] + ' ' + SUIT_NAMES[c.suit]; }

  // ---- Tampilan ----

  function cardEl(c) {
    var el = document.createElement('div');
    el.className = 'card' + (RED[c.suit] ? ' red' : '');
    el.textContent = RANKS[c.rank] + SUITS[c.suit];
    el.setAttribute('aria-label', cardName(c));
    return el;
  }

  function playerEl(p, isTurn) {
    var wrap = document.createElement('div');
    wrap.className = 'hand' + (isTurn ? ' turn' : '');
    var head = document.createElement('h2');
    var name = document.createElement('span');
    name.textContent = p.name;
    var score = document.createElement('span');
    var t = total(p.hand);
    var label = p.status === 'bust' ? t + ' Bust' : p.status === 'stand' ? t + ' Stop' : String(t);
    score.textContent = p.hand.length ? label : '';
    head.appendChild(name);
    head.appendChild(score);
    wrap.appendChild(head);

    var cards = document.createElement('div');
    cards.className = 'cards';
    p.hand.forEach(function (c) { cards.appendChild(cardEl(c)); });
    wrap.appendChild(cards);

    var pts = document.createElement('p');
    pts.className = 'pts';
    var label2 = isVersus() ? 'Menang: ' : 'Total poin: ';
    pts.textContent = label2 + p.points + (p.gain !== null && phase === 'done' ? ' (ronde ini +' + p.gain + ')' : '');
    wrap.appendChild(pts);
    return wrap;
  }

  function render() {
    roundEl.textContent = round ? 'Ronde ' + round : '';
    playersEl.replaceChildren.apply(playersEl, players.map(function (p, i) {
      return playerEl(p, phase === 'players' && i === turn);
    }));
    var playing = phase === 'players';
    hitBtn.hidden = !playing;
    standBtn.hidden = !playing;
    nextBtn.disabled = playing;
  }

  function renderSetup() {
    countEl.querySelectorAll('button').forEach(function (b) {
      b.setAttribute('aria-pressed', String(+b.dataset.n === count));
    });
    namesEl.replaceChildren();
    if (count === 1) {
      var note = document.createElement('p');
      note.className = 'pts';
      note.textContent = 'Lawanmu: Bot. Bot berhenti ambil kartu di ' + BOT_STOP + '.';
      namesEl.appendChild(note);
    }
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
      players.push({ name: n, hand: [], points: 0, status: 'playing', gain: null });
    }
    if (count === 1) players.push({ name: BOT_NAME, bot: true, hand: [], points: 0, status: 'playing', gain: null });
    round = 0;
    phase = 'idle';
    turn = -1;
    setupEl.hidden = true;
    tableEl.hidden = false;
    msg.textContent = 'Ketuk Ronde baru untuk mulai.';
    render();
  }

  function newRound() {
    if (phase === 'players') return;
    round++;
    if (deck.length < RESHUFFLE_BELOW) deck = newDeck();
    players.forEach(function (p) { p.hand = []; p.status = 'playing'; p.gain = null; });
    players.forEach(function (p) { p.hand.push(drawCard()); });
    phase = 'players';
    nextTurn(0, 'Ronde ' + round + ' dimulai.');
  }

  // Cari pemain berikutnya yang masih main. Kalau tidak ada, ronde selesai.
  function nextTurn(from, prefix) {
    for (var i = from; i < players.length; i++) {
      if (players[i].status === 'playing' && players[i].bot) {
        botPlay(i, prefix);
        return;
      }
      if (players[i].status === 'playing') {
        turn = i;
        msg.textContent = (prefix ? prefix + ' ' : '') + 'Giliran ' + players[i].name + '. Tarik atau Stop?';
        render();
        return;
      }
    }
    turn = -1;
    finishRound(prefix);
  }

  // Bot ambil kartu sampai BOT_STOP. Lewat 21 = bust.
  function botPlay(i, prefix) {
    var b = players[i];
    turn = i;
    while (total(b.hand) < BOT_STOP) b.hand.push(drawCard());
    var t = total(b.hand);
    b.status = t > 21 ? 'bust' : 'stand';
    var botText = b.status === 'bust' ? 'Bot bust di ' + t + '.' : 'Bot stop di ' + t + '.';
    nextTurn(i + 1, (prefix ? prefix + ' ' : '') + botText);
  }

  function isVersus() {
    return players.length === 2 && !!players[1].bot;
  }

  // Lawan langsung: total lebih dekat 21 yang tidak bust menang.
  function versusResult(pl, bo) {
    var pb = pl.status === 'bust', bb = bo.status === 'bust';
    var pt = total(pl.hand), bt = total(bo.hand);
    if (pb && bb) return 'seri';
    if (pb) return 'bot';
    if (bb) return 'player';
    if (pt > bt) return 'player';
    if (pt < bt) return 'bot';
    return 'seri';
  }

  function hit() {
    if (phase !== 'players' || turn < 0) return;
    var p = players[turn];
    var c = drawCard();
    p.hand.push(c);
    var t = total(p.hand);
    if (t > TARGET) {
      p.status = 'bust';
      nextTurn(turn + 1, p.name + ' dapat ' + cardName(c) + ', bust di ' + t + '.' + (isVersus() ? '' : ' Ronde ini 0 poin.'));
    } else if (t === TARGET) {
      p.status = 'stand';
      nextTurn(turn + 1, p.name + ' pas 21, otomatis stop.');
    } else {
      msg.textContent = p.name + ' dapat ' + cardName(c) + '. Total ' + t + '. Tarik atau Stop?';
      render();
    }
  }

  function stand() {
    if (phase !== 'players' || turn < 0) return;
    var p = players[turn];
    p.status = 'stand';
    nextTurn(turn + 1, p.name + ' stop di ' + total(p.hand) + '.');
  }

  function finishRound(prefix) {
    phase = 'done';
    var summary;
    if (isVersus()) {
      var pl = players[0], bo = players[1];
      var r = versusResult(pl, bo);
      pl.gain = r === 'player' ? 1 : 0;
      bo.gain = r === 'bot' ? 1 : 0;
      pl.points += pl.gain;
      bo.points += bo.gain;
      summary = r === 'seri' ? 'Ronde seri.' : (r === 'player' ? pl.name : BOT_NAME) + ' menang ronde ini.';
    } else {
      var parts = players.map(function (p) {
        var gain = p.status === 'bust' ? 0 : total(p.hand);
        p.gain = gain;
        p.points += gain;
        return p.name + ' +' + gain;
      });
      summary = 'Ronde selesai: ' + parts.join(', ') + '.';
    }
    msg.textContent = (prefix ? prefix + ' ' : '') + summary + ' Ketuk Ronde baru.';
    render();
  }

  startBtn.addEventListener('click', startGame);
  nextBtn.addEventListener('click', newRound);
  hitBtn.addEventListener('click', hit);
  standBtn.addEventListener('click', stand);
  setupBtn.addEventListener('click', function () {
    setupEl.hidden = false;
    tableEl.hidden = true;
    renderSetup();
  });
  countEl.addEventListener('click', function (e) {
    var n = e.target.closest('[data-n]');
    if (!n) return;
    count = Math.min(+n.dataset.n, MAX_PLAYERS);
    renderSetup();
  });
  namesEl.addEventListener('input', function (e) {
    names[+e.target.dataset.i] = e.target.value;
  });

  renderSetup();
})();
