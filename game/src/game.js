// PASAR MALAM — a night-market roguelike deckbuilder.
// Fight stall to stall through the endless night market: draft recipe cards,
// collect spice relics, drink bottled jamu, and dethrone the Juragan.
'use strict';
const $ = (s, r=document) => r.querySelector(s);
const stage = $('#stage'), hint = $('#hintbar');

// ---------- seeded rng ----------
let seed = (Date.now() % 2147483647) || 12345;
const params = new URLSearchParams(location.search);
if (params.get('seed')) seed = parseInt(params.get('seed'), 10) || seed;
function rnd(){ seed = (seed * 48271) % 2147483647; return (seed - 1) / 2147483646; }
const ri = (a,b) => a + Math.floor(rnd() * (b - a + 1));
const pick = arr => arr[Math.floor(rnd() * arr.length)];
function shuffle(a){ for (let i=a.length-1;i>0;i--){ const j=Math.floor(rnd()*(i+1)); [a[i],a[j]]=[a[j],a[i]]; } return a; }

// ---------- sound (synth, no assets) ----------
let audio = null, muted = false;
function beep(freq, dur=0.09, type='triangle', vol=0.12){
  if (muted) return;
  try {
    audio = audio || new (window.AudioContext || window.webkitAudioContext)();
    const o = audio.createOscillator(), g = audio.createGain();
    o.type = type; o.frequency.value = freq;
    g.gain.setValueAtTime(vol, audio.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, audio.currentTime + dur);
    o.connect(g).connect(audio.destination); o.start(); o.stop(audio.currentTime + dur);
  } catch(e) {}
}
const sfx = {
  card: () => beep(660, .07), hit: () => beep(150, .12, 'sawtooth', .14),
  block: () => beep(320, .09, 'square', .08), coin: () => { beep(990,.07); setTimeout(()=>beep(1320,.1),60); },
  hurt: () => beep(110, .18, 'sawtooth', .16), win: () => [523,659,784,1046].forEach((f,i)=>setTimeout(()=>beep(f,.16),i*110)),
  lose: () => [392,330,262,196].forEach((f,i)=>setTimeout(()=>beep(f,.22),i*150)),
};

// ---------- run state ----------
let uid = 1;
const mkCard = id => ({ uid: uid++, id, up:false });
const G = {
  hp: 72, maxHp: 72, gold: 60, floor: 0,
  deck: [], relics: [], potions: ['es_cendol'],
  map: null, pos: null, screen: 'title', combat: null,
  kills: 0, goldEarned: 0, startedAt: Date.now(),
};
function newRun(){
  G.hp = G.maxHp = 72; G.gold = 60; G.floor = 0; G.kills = 0; G.goldEarned = 0;
  G.relics = []; G.potions = ['es_cendol'];
  G.deck = ['tusuk','tusuk','tusuk','tusuk','tusuk','tampah','tampah','tampah','tampah','rendang'].map(mkCard);
  G.map = genMap(); G.pos = null; G.startedAt = Date.now();
}

// ---------- map ----------
const NODE_INFO = {
  battle:{art:'⚔️',label:'Stall Fight'}, elite:{art:'💀',label:'Elite'},
  rest:{art:'🛖',label:'Rest'}, shop:{art:'🏪',label:'Shop'},
  event:{art:'❓',label:'Mystery'}, treasure:{art:'🧰',label:'Treasure'},
  boss:{art:'🎩',label:'THE JURAGAN'},
};
function genMap(){
  const rows = 8, cols = 4, nodes = [];
  for (let r=0;r<rows;r++){
    const row = [];
    for (let c=0;c<cols;c++){
      let type = 'battle';
      if (r === 3) type = pick(['treasure','event','shop','battle']);
      else if (r === 6) type = pick(['rest','elite','battle','shop']);
      else if (r > 0){
        const roll = rnd();
        type = roll < .52 ? 'battle' : roll < .63 ? 'event' : roll < .74 ? 'shop'
             : roll < .85 ? 'rest' : roll < .94 ? 'elite' : 'treasure';
      }
      row.push({ id:`${r}-${c}`, row:r, col:c, type, x:(c+0.5)/cols + (rnd()-.5)*.05,
                 y: 1 - (r+0.6)/(rows+0.9), next:[], done:false });
    }
    nodes.push(row);
  }
  for (let r=0;r<rows-1;r++) for (const n of nodes[r]){
    const targets = nodes[r+1].filter(m => Math.abs(m.col - n.col) <= 1);
    n.next.push(pick(targets).id);
    if (rnd() < .45){ const t2 = pick(targets); if (!n.next.includes(t2.id)) n.next.push(t2.id); }
  }
  const boss = { id:'boss', row:rows, col:1.5, type:'boss', x:.5, y:.045, next:[], done:false };
  for (const n of nodes[rows-1]) n.next = ['boss'];
  return { rows: nodes, boss, all: [...nodes.flat(), boss] };
}
const nodeById = id => G.map.all.find(n => n.id === id);
function availableNodes(){
  if (!G.pos) return G.map.rows[0];
  return nodeById(G.pos).next.map(nodeById).filter(n => !n.done);
}

// ---------- top bar ----------
function renderTop(){
  $('#stat-hp').textContent = `❤️ ${Math.max(0,G.hp)}/${G.maxHp}`;
  $('#stat-gold').textContent = `🪙 ${G.gold}`;
  $('#stat-floor').textContent = `🏮 Row ${G.floor+1}`;
  $('#stat-deck').textContent = `🃏 ${G.deck.length}`;
  $('#relics').innerHTML = G.relics.map(r =>
    `<span class="relic" title="${RELICS[r].name} — ${RELICS[r].text}">${RELICS[r].art}</span>`).join('');
  $('#potions').innerHTML = G.potions.map((p,i) =>
    `<span class="potion" data-i="${i}" title="${POTIONS[p].name} — ${POTIONS[p].text}">${POTIONS[p].art}</span>`).join('');
  document.querySelectorAll('.potion').forEach(el =>
    el.onclick = () => drinkPotion(+el.dataset.i));
}
function banner(text){
  const b = document.createElement('div'); b.id = 'banner'; b.textContent = text;
  stage.appendChild(b); setTimeout(() => b.remove(), 1650);
}

// ---------- card rendering ----------
function cardFx(card){ const c = CARDS[card.id]; return card.up ? {...c.fx, ...c.up} : c.fx; }
function cardText(card){
  const c = CARDS[card.id], fx = cardFx(card);
  let t = (card.up && c.textUp) ? c.textUp : c.text;
  return t.replace('{d}', fx.dmg ?? '').replace('{b}', fx.block ?? fx.turnBlock ?? '')
          .replace('{h}', fx.hits ?? '')
          .replace('{n}', fx.weak ?? fx.vuln ?? fx.poison ?? fx.heal ?? fx.draw ??
                          fx.energy ?? fx.str ?? fx.dex ?? fx.gold ?? fx.thorns ?? '')
          .replace('{e}', fx.energy ?? '');
}
function cardEl(card, opts={}){
  const c = CARDS[card.id];
  const el = document.createElement('div');
  el.className = `card ${c.rarity}` + (opts.cls ? ' ' + opts.cls : '');
  el.innerHTML = `
    <div class="cost">${c.cost}</div>
    <div class="cname">${c.name}${card.up ? ' <span class="upmark">+</span>' : ''}</div>
    <div class="cart" style="background:linear-gradient(160deg,hsl(${c.hue},75%,72%),hsl(${c.hue},65%,46%))">${c.art}</div>
    <div class="ctype">${c.type} · ${c.rarity}</div>
    <div class="ctext">${cardText(card)}</div>`;
  if (opts.onclick) el.onclick = opts.onclick;
  return el;
}
function randomCardId(rareBoost=0){
  const roll = rnd();
  const rarity = roll < .08 + rareBoost ? 'rare' : roll < .38 + rareBoost ? 'uncommon' : 'common';
  return pick(Object.keys(CARDS).filter(id => CARDS[id].rarity === rarity));
}
function gainRelic(){
  const pool = Object.keys(RELICS).filter(r => !G.relics.includes(r));
  if (!pool.length){ G.gold += 40; return null; }
  const r = pick(pool); G.relics.push(r); return r;
}
function gainPotion(){
  if (G.potions.length >= 3) return null;
  const p = pick(Object.keys(POTIONS)); G.potions.push(p); return p;
}

// ---------- screens ----------
function showTitle(){
  G.screen = 'title'; renderTop();
  stage.innerHTML = `<div class="screen">
    <div style="font-size:74px">🏮🍢🎡</div>
    <h1 class="title">PASAR MALAM</h1>
    <p class="subtitle">The night market never closes — and the <b>Juragan</b> owns every stall.
    Fight through 8 rows of haunted vendors with a deck of recipe cards, draft new dishes,
    collect spice relics, and take his market back.</p>
    <button class="bigbtn" id="btn-start">▶ &nbsp;ENTER THE MARKET</button>
    <p class="subtitle" style="font-size:15px">Mouse: click a card, then click its target &nbsp;·&nbsp;
    Keys <b>1–9</b> play cards, <b>Enter</b> ends turn, <b>Tab</b> map, <b>M</b> mute</p>
  </div>`;
  hint.textContent = 'A complete roguelike deckbuilder: branching map, card drafting, relics, potions, elites and a boss.';
  $('#btn-start').onclick = () => { newRun(); sfx.coin(); showMap(); };
}

function showMap(){
  G.screen = 'map'; renderTop();
  const avail = new Set(availableNodes().map(n => n.id));
  let lines = '';
  for (const n of G.map.all) for (const t of n.next){
    const m = nodeById(t);
    const hot = avail.has(t) && (G.pos === n.id || !G.pos);
    lines += `<line x1="${n.x*100}%" y1="${n.y*100}%" x2="${m.x*100}%" y2="${m.y*100}%"
      stroke="${hot ? '#ffcf4d' : 'rgba(216,201,168,.4)'}" stroke-width="${hot ? 3.5 : 2}"
      stroke-dasharray="7 6"/>`;
  }
  stage.innerHTML = `<div id="mapwrap">
    <h2>🏮 THE NIGHT MARKET 🏮</h2>
    <div id="map"><svg>${lines}</svg>
      ${G.map.all.map(n => `<div class="node ${n.type==='boss'?'boss':''} ${n.done?'done':''} ${avail.has(n.id)?'avail':''}"
        data-id="${n.id}" style="left:${n.x*100}%;top:${n.y*100}%"
        title="${NODE_INFO[n.type].label}">${n.done ? '✔️' : NODE_INFO[n.type].art}
        <span class="nlabel">${NODE_INFO[n.type].label}</span></div>`).join('')}
    </div>
    <div class="legend"><span>⚔️ Stall Fight</span><span>💀 Elite (relic!)</span><span>🛖 Rest</span>
    <span>🏪 Shop</span><span>❓ Mystery</span><span>🧰 Treasure</span><span>🎩 Boss</span></div>
  </div>`;
  hint.textContent = G.pos ? 'Choose your next stall — glowing nodes are reachable.'
                           : 'Pick a stall in the first row to begin the run.';
  document.querySelectorAll('.node.avail').forEach(el =>
    el.onclick = () => enterNode(nodeById(el.dataset.id)));
}

function enterNode(node){
  node.done = true; G.pos = node.id; G.floor = node.row; sfx.card();
  if (node.type === 'battle') startCombat(false);
  else if (node.type === 'elite') startCombat(true);
  else if (node.type === 'boss') startCombat(false, true);
  else if (node.type === 'rest') showRest();
  else if (node.type === 'shop') showShop();
  else if (node.type === 'event') showEvent();
  else if (node.type === 'treasure') showTreasure();
}

function showRest(){
  G.screen = 'rest'; renderTop();
  const healAmt = Math.round(G.maxHp * .3 * (G.relics.includes('tikar') ? 1.5 : 1));
  stage.innerHTML = `<div class="screen"><div class="panel" style="text-align:center">
    <div style="font-size:64px">🛖🍵</div><h2>Warung Rest Stop</h2>
    <p class="subtitle">Plastic stools, sweet tea, and a moment to breathe between stalls.</p>
    <button class="choice" id="rest-heal">🍵 Rest — heal ${healAmt} HP</button>
    <button class="choice" id="rest-up">🔪 Sharpen a recipe — upgrade a card</button>
  </div></div>`;
  hint.textContent = 'Rest stops heal you or upgrade one card for the rest of the run.';
  $('#rest-heal').onclick = () => { G.hp = Math.min(G.maxHp, G.hp + healAmt); sfx.win(); showMap(); };
  $('#rest-up').onclick = () => pickCardToUpgrade(showMap);
}

function pickCardToUpgrade(done){
  const upgradable = G.deck.filter(c => !c.up);
  if (!upgradable.length){ showMap(); return; }
  stage.innerHTML = `<div class="screen"><h2 style="color:var(--gold);font-size:30px">Choose a card to upgrade</h2>
    <div class="deckgrid"></div></div>`;
  const grid = $('.deckgrid');
  for (const card of upgradable) grid.appendChild(cardEl(card, { onclick: () => {
    card.up = true; sfx.win(); banner('UPGRADED!'); setTimeout(done, 500);
  }}));
  hint.textContent = 'Upgraded cards keep their stronger numbers for the whole run.';
}

function showShop(){
  G.screen = 'shop'; renderTop();
  const stock = [0,1,2].map(() => { const id = randomCardId(.12);
    return { card: mkCard(id), price: CARDS[id].rarity === 'rare' ? ri(140,170)
           : CARDS[id].rarity === 'uncommon' ? ri(75,100) : ri(45,65), sold:false }; });
  const potion = { id: pick(Object.keys(POTIONS)), price: 50, sold:false };
  const relicId = Object.keys(RELICS).find(r => !G.relics.includes(r));
  const relic = relicId ? { id: relicId, price: 150, sold:false } : null;
  function draw(){
    renderTop();
    stage.innerHTML = `<div class="screen">
      <h2 style="color:var(--gold);font-size:32px">🏪 Toko Serba Ada</h2>
      <p class="subtitle">"Everything must go, boss! Cards, jamu, antiques — best prices in the market!"</p>
      <div class="draftrow"></div>
      <div style="display:flex;gap:14px">
        <button class="choice" id="buy-potion" style="width:auto">${POTIONS[potion.id].art} ${POTIONS[potion.id].name} — ${potion.sold ? 'SOLD' : potion.price + ' 🪙'}</button>
        ${relic ? `<button class="choice" id="buy-relic" style="width:auto">${RELICS[relic.id].art} ${RELICS[relic.id].name} — ${relic.sold ? 'SOLD' : relic.price + ' 🪙'}</button>` : ''}
        <button class="choice" id="shop-remove" style="width:auto">🗑️ Remove a card — 75 🪙</button>
        <button class="bigbtn" id="shop-leave" style="font-size:17px;padding:10px 30px">Leave ▶</button>
      </div></div>`;
    const row = $('.draftrow');
    for (const item of stock){
      const wrap = document.createElement('div');
      wrap.appendChild(cardEl(item.card, { cls: item.sold ? 'unplayable' : '', onclick: () => {
        if (item.sold || G.gold < item.price){ sfx.hurt(); return; }
        G.gold -= item.price; item.sold = true; G.deck.push(item.card); sfx.coin(); draw();
      }}));
      wrap.insertAdjacentHTML('beforeend',
        `<div class="price">${item.sold ? 'SOLD' : item.price + ' 🪙'}</div>`);
      row.appendChild(wrap);
    }
    $('#buy-potion').onclick = () => {
      if (potion.sold || G.gold < potion.price || G.potions.length >= 3){ sfx.hurt(); return; }
      G.gold -= potion.price; potion.sold = true; G.potions.push(potion.id); sfx.coin(); draw();
    };
    if (relic) $('#buy-relic').onclick = () => {
      if (relic.sold || G.gold < relic.price){ sfx.hurt(); return; }
      G.gold -= relic.price; relic.sold = true; G.relics.push(relic.id); sfx.win(); draw();
    };
    $('#shop-remove').onclick = () => {
      if (G.gold < 75){ sfx.hurt(); return; }
      stage.innerHTML = `<div class="screen"><h2 style="color:var(--gold);font-size:30px">Remove which card?</h2>
        <div class="deckgrid"></div></div>`;
      const grid = $('.deckgrid');
      for (const card of G.deck) grid.appendChild(cardEl(card, { onclick: () => {
        G.gold -= 75; G.deck = G.deck.filter(c => c !== card); sfx.coin(); draw();
      }}));
    };
    $('#shop-leave').onclick = showMap;
    hint.textContent = 'Thinning your deck (removing weak starters) makes your best cards show up more often.';
  }
  draw();
}

function showEvent(){
  G.screen = 'event'; renderTop();
  const ev = pick(EVENTS);
  stage.innerHTML = `<div class="screen"><div class="panel" style="text-align:center">
    <div style="font-size:64px">${ev.art}</div><h2>${ev.title}</h2>
    <p class="subtitle">${ev.body}</p>
    ${ev.choices.map((c,i) => `<button class="choice" data-i="${i}">${c.label}</button>`).join('')}
  </div></div>`;
  hint.textContent = 'Mystery stalls: every choice has a price and a prize.';
  document.querySelectorAll('.choice').forEach(el => el.onclick = () => {
    const fx = ev.choices[+el.dataset.i].fx; let msg = [];
    if (fx.gold){ G.gold += fx.gold; msg.push(`+${fx.gold} 🪙`); }
    if (fx.hp){ G.hp = Math.min(G.maxHp, G.hp + fx.hp); msg.push(`${fx.hp > 0 ? '+' : ''}${fx.hp} ❤️`); }
    if (fx.relic){ const r = gainRelic(); if (r) msg.push(`${RELICS[r].art} ${RELICS[r].name}`); }
    if (fx.rareCard){ const id = pick(Object.keys(CARDS).filter(k => CARDS[k].rarity === 'rare'));
      G.deck.push(mkCard(id)); msg.push(`🃏 ${CARDS[id].name}`); }
    if (fx.upgrade){ const c = pick(G.deck.filter(c => !c.up)); if (c){ c.up = true; msg.push(`⬆️ ${CARDS[c.id].name}+`); } }
    sfx.coin(); renderTop();
    if (G.hp <= 0) return gameOver(false);
    banner(msg.join('  ') || '…'); setTimeout(showMap, 1100);
  });
}

function showTreasure(){
  G.screen = 'treasure'; renderTop();
  const gold = ri(40, 70); G.gold += gold; G.goldEarned += gold;
  const r = gainRelic(); const p = gainPotion(); sfx.win(); renderTop();
  stage.innerHTML = `<div class="screen"><div class="panel" style="text-align:center">
    <div style="font-size:72px">🧰✨</div><h2>Hidden Stash!</h2>
    <p class="subtitle">Behind a stack of rice sacks: <b>+${gold} 🪙</b>
    ${r ? `<br>${RELICS[r].art} <b>${RELICS[r].name}</b> — ${RELICS[r].text}` : ''}
    ${p ? `<br>${POTIONS[p].art} <b>${POTIONS[p].name}</b> added to your belt` : ''}</p>
    <button class="bigbtn" id="treasure-ok" style="margin-top:14px">Take it ▶</button>
  </div></div>`;
  hint.textContent = 'Treasure nodes always pay out — relics make every future fight easier.';
  $('#treasure-ok').onclick = showMap;
}

// ---------- combat ----------
function spawnEnemies(elite, boss){
  let ids;
  if (boss) ids = ['juragan'];
  else if (elite) ids = [pick(['preman','nyi'])];
  else if (G.floor >= 5) ids = shuffle(['dukun','es_raksasa','kuntilanak','pocong']).slice(0, ri(2,3));
  else if (G.floor >= 2) ids = shuffle(['tikus','copet','pocong','ayam','dukun']).slice(0, ri(2,3));
  else ids = shuffle(['tikus','copet','ayam','pocong']).slice(0, ri(1,2));
  return ids.map(id => { const e = ENEMIES[id];
    return { id, name:e.name, art:e.art, hp:ri(e.hp[0],e.hp[1]), maxHp:0, block:0,
             str:0, weak:0, vuln:0, poison:0, moveIdx:ri(0, e.moves.length-1),
             gold:ri(e.gold[0], e.gold[1]), elite:!!e.elite, boss:!!e.boss };
  }).map(e => (e.maxHp = e.hp, e));
}
function intentOf(e){ return ENEMIES[e.id].moves[e.moveIdx % ENEMIES[e.id].moves.length]; }
function intentText(e){
  const m = intentOf(e);
  switch (m.kind){
    case 'atk': { const d = Math.max(0, m.dmg + e.str); const shown = e.weak ? Math.floor(d*.75) : d;
      return { txt:`⚔️ ${shown}${m.hits>1 ? '×'+m.hits : ''}`, cls:'atk' }; }
    case 'block': return { txt:`🛡️ Defend ${m.n}`, cls:'' };
    case 'buff': return { txt:`💪 +${m.str} Strength`, cls:'' };
    case 'debuff': return { txt: m.weak ? `😵 Weak ${m.weak}` : `🎯 Vulnerable ${m.vuln}`, cls:'' };
    case 'poison': return { txt:`☠️ Poison ${m.n}`, cls:'' };
    case 'steal': return { txt:`🪙 Steal ${m.gold} Gold`, cls:'' };
    case 'heal': return { txt:`💚 Heal ${m.n}`, cls:'' };
  }
  return { txt:'?', cls:'' };
}

function startCombat(elite=false, boss=false){
  G.screen = 'combat';
  const drawPile = shuffle(G.deck.map(c => ({...c})));
  G.combat = {
    enemies: spawnEnemies(elite, boss), elite, boss, turn: 0, busy: false,
    energy: 3, maxEnergy: 3, block: 0, str: 0, dex: 0, weak: 0, vuln: 0,
    thorns: 0, turnBlock: 0, firstAttackBonus: G.relics.includes('ulekan') ? 4 : 0,
    hand: [], drawPile, discard: [], exhaust: [], selected: null,
  };
  if (G.relics.includes('cobek')) G.combat.block += 8;
  if (G.relics.includes('kuali')) G.combat.str += 1;
  renderTop(); drawCombat();
  banner(boss ? '🎩 THE JURAGAN 🎩' : elite ? '💀 ELITE STALL 💀' : '⚔️ STALL FIGHT ⚔️');
  if (!G.demo) setTimeout(() => startTurn(), 650);
}
function drawCards(n){
  const C = G.combat;
  for (let i=0;i<n;i++){
    if (!C.drawPile.length){ C.drawPile = shuffle(C.discard); C.discard = []; }
    if (!C.drawPile.length) break;
    if (C.hand.length < 10) C.hand.push(C.drawPile.pop());
  }
}
function startTurn(){
  const C = G.combat; C.turn++; C.busy = false; C.selected = null;
  C.energy = C.maxEnergy;
  if (C.turn > 1) C.block = 0;
  if (C.turnBlock) C.block += C.turnBlock;
  if (C.weak > 0) C.weak--; if (C.vuln > 0) C.vuln--;
  drawCards(5 + (C.turn === 1 && G.relics.includes('lampu') ? 1 : 0));
  sfx.card(); drawCombat();
}
function statusChips(o, isPlayer){
  const chips = [];
  if (o.str) chips.push(`<span class="chip good">💪 Str ${o.str}</span>`);
  if (isPlayer && o.dex) chips.push(`<span class="chip good">🤸 Dex ${o.dex}</span>`);
  if (isPlayer && o.thorns) chips.push(`<span class="chip good">🌶️ Thorns ${o.thorns}</span>`);
  if (o.weak) chips.push(`<span class="chip bad">😵 Weak ${o.weak}</span>`);
  if (o.vuln) chips.push(`<span class="chip bad">🎯 Vuln ${o.vuln}</span>`);
  if (!isPlayer && o.poison) chips.push(`<span class="chip bad">☠️ Poison ${o.poison}</span>`);
  return chips.join('');
}
function hpBar(hp, max){ return `<div class="hpbar"><div class="fill" style="transform:scaleX(${Math.max(0,hp/max)})"></div>
  <div class="txt">❤️ ${Math.max(0,hp)} / ${max}</div></div>`; }

function drawCombat(){
  const C = G.combat; if (!C) return;
  const sel = C.selected;
  stage.innerHTML = `<div id="combat">
    <div class="stall" style="left:6%"></div><div class="stall" style="left:44%"></div>
    <div class="stall" style="right:5%"></div><div id="ground"></div>
    <div id="hero" class="fighter">
      <div class="body">🧑‍🍳</div>
      ${C.block ? `<div class="blockbadge">🛡️ ${C.block}</div>` : ''}
      <div class="name">You, the Vendor</div>${hpBar(G.hp, G.maxHp)}
      <div class="statusrow">${statusChips(C, true)}</div>
    </div>
    <div id="enemies">
      ${C.enemies.map((e,i) => { const it = intentText(e); return `
      <div class="fighter enemy ${sel ? 'targetable' : ''}" data-i="${i}">
        <div><span class="intent ${it.cls}" title="Enemy intent — what it will do next">${it.txt}</span></div>
        <div class="body">${e.art}</div>
        ${e.block ? `<div class="blockbadge">🛡️ ${e.block}</div>` : ''}
        <div class="name">${e.name}</div>${hpBar(e.hp, e.maxHp)}
        <div class="statusrow">${statusChips(e, false)}</div>
      </div>`; }).join('')}
    </div>
    <div id="combat-ui">
      <div id="energy"><div class="num">${C.energy}</div><div class="lbl">ENERGY</div></div>
      <div class="pile"><div class="count">${C.drawPile.length}</div>Draw pile</div>
      <div id="hand"></div>
      <div class="pile"><div class="count">${C.discard.length}</div>Discard</div>
      <button id="endturn" ${C.busy ? 'disabled' : ''}>END TURN ▶</button>
    </div>
  </div>`;
  const hand = $('#hand');
  C.hand.forEach((card, i) => {
    const c = CARDS[card.id];
    const el = cardEl(card, {
      cls: (C.energy < c.cost ? 'unplayable' : '') + (sel === card ? ' selected' : ''),
      onclick: () => clickCard(card),
    });
    el.title = `Key ${i+1}`;
    hand.appendChild(el);
  });
  document.querySelectorAll('.enemy').forEach(el =>
    el.onclick = () => { if (C.selected) playCard(C.selected, C.enemies[+el.dataset.i]); });
  $('#endturn').onclick = endTurn;
  hint.textContent = sel
    ? `Choose a target for ${CARDS[sel.id].name} — click an enemy (Esc to cancel).`
    : `Turn ${C.turn}: click a card to play it. Enemy intent badges show exactly what they will do. Enter = end turn.`;
  renderTop();
}
function floatText(anchorSel, text, cls=''){
  const a = $(anchorSel); if (!a) return;
  const r = a.getBoundingClientRect(), s = stage.getBoundingClientRect();
  const el = document.createElement('div');
  el.className = 'floatnum ' + cls; el.textContent = text;
  el.style.left = (r.left - s.left + r.width/2 - 20) + 'px';
  el.style.top = (r.top - s.top + 30) + 'px';
  stage.appendChild(el); setTimeout(() => el.remove(), 1000);
}
function clickCard(card){
  const C = G.combat; if (C.busy) return;
  const c = CARDS[card.id];
  if (C.energy < c.cost){ sfx.hurt(); return; }
  if (C.selected === card){ C.selected = null; drawCombat(); return; }
  const fx = cardFx(card);
  if (c.type === 'attack' && !fx.aoe && C.enemies.length > 1){
    C.selected = card; sfx.card(); drawCombat();
  } else playCard(card, C.enemies[0]);
}
function damageEnemy(e, raw, pierce=false){
  const C = G.combat;
  let dmg = raw + C.str + C.firstAttackBonus; C.firstAttackBonus = 0;
  if (C.weak) dmg = Math.floor(dmg * .75);
  if (e.vuln) dmg = Math.floor(dmg * 1.5);
  dmg = Math.max(0, dmg);
  let dealt = dmg;
  if (!pierce && e.block){ const absorbed = Math.min(e.block, dmg); e.block -= absorbed; dealt = dmg - absorbed; }
  e.hp -= dealt;
  return dealt;
}
function playCard(card, target){
  const C = G.combat; if (C.busy) return;
  const c = CARDS[card.id], fx = cardFx(card);
  C.energy -= c.cost; C.selected = null;
  C.hand = C.hand.filter(x => x !== card);
  (fx.exhaust || c.type === 'power' ? C.exhaust : C.discard).push(card);
  sfx.card();
  if (fx.block){ C.block += fx.block + C.dex; sfx.block(); }
  if (fx.energy) C.energy += fx.energy;
  if (fx.heal){ G.hp = Math.min(G.maxHp, G.hp + fx.heal); floatText('#hero', '+' + fx.heal, 'heal'); }
  if (fx.str) C.str += fx.str;
  if (fx.dex) C.dex += fx.dex;
  if (fx.thorns) C.thorns += fx.thorns;
  if (fx.turnBlock) C.turnBlock += fx.turnBlock;
  if (fx.gold && !fx.killGold){ G.gold += fx.gold; G.goldEarned += fx.gold; sfx.coin(); }
  const targets = fx.aoe ? [...C.enemies] : (target ? [target] : []);
  for (const e of targets){
    if (fx.weak) e.weak += fx.weak;
    if (fx.vuln) e.vuln += fx.vuln;
    if (fx.poison) e.poison += fx.poison;
    if (fx.dmg){
      let total = 0;
      for (let h=0; h<(fx.hits||1); h++) total += damageEnemy(e, fx.dmg, fx.pierce);
      const idx = C.enemies.indexOf(e);
      floatText(`.enemy[data-i="${idx}"]`, '-' + total, 'hurt'); sfx.hit();
      const el = $(`.enemy[data-i="${idx}"]`); if (el){ el.classList.add('hit'); }
      if (e.hp <= 0 && fx.killGold){ G.gold += fx.gold; G.goldEarned += fx.gold; sfx.coin(); }
    }
  }
  if (fx.draw) drawCards(fx.draw);
  cleanupDead();
  if (!checkCombatEnd()) setTimeout(drawCombat, 180);
}
function cleanupDead(){
  const C = G.combat;
  for (const e of C.enemies.filter(e => e.hp <= 0)){
    G.kills++;
    let g = e.gold; if (G.relics.includes('dompet')) g = Math.round(g * 1.25);
    G.gold += g; G.goldEarned += g;
  }
  C.enemies = C.enemies.filter(e => e.hp > 0);
}
function checkCombatEnd(){
  const C = G.combat;
  if (G.hp <= 0){ gameOver(false); return true; }
  if (!C.enemies.length){ combatWon(); return true; }
  return false;
}
function endTurn(){
  const C = G.combat; if (C.busy) return;
  C.busy = true; C.selected = null;
  C.discard.push(...C.hand); C.hand = [];
  drawCombat();
  let delay = 420;
  for (const e of [...C.enemies]){
    setTimeout(() => enemyAct(e), delay); delay += 620;
  }
  setTimeout(() => { if (!checkCombatEnd()) startTurn(); }, delay + 150);
}
function enemyAct(e){
  const C = G.combat; if (!C || e.hp <= 0) return;
  if (e.poison > 0){
    e.hp -= e.poison; e.poison--;
    const idx = C.enemies.indexOf(e);
    floatText(`.enemy[data-i="${idx}"]`, '☠️', 'hurt');
    cleanupDead(); if (checkCombatEnd()) return;
  }
  const m = intentOf(e); e.moveIdx++;
  if (e.weak > 0) e.weak--; if (e.vuln > 0) e.vuln--;
  e.block = 0;
  if (m.kind === 'atk'){
    let total = 0;
    for (let h=0; h<(m.hits||1); h++){
      let dmg = Math.max(0, m.dmg + e.str);
      if (e.weak) dmg = Math.floor(dmg * .75);
      if (C.vuln) dmg = Math.floor(dmg * 1.5);
      const absorbed = Math.min(C.block, dmg); C.block -= absorbed;
      const dealt = dmg - absorbed; G.hp -= dealt; total += dealt;
      if (C.thorns && e.hp > 0) e.hp -= C.thorns;
    }
    floatText('#hero', '-' + total, 'hurt'); sfx.hurt();
    const hero = $('#hero'); if (hero) hero.classList.add('hit');
    cleanupDead();
  }
  else if (m.kind === 'block') e.block += m.n;
  else if (m.kind === 'buff'){ e.str += m.str; floatText('#enemies', '💪', ''); }
  else if (m.kind === 'debuff'){ if (m.weak) C.weak += m.weak; if (m.vuln) C.vuln += m.vuln; }
  else if (m.kind === 'poison'){ G.hp -= m.n; floatText('#hero', '☠️ -' + m.n, 'hurt'); }
  else if (m.kind === 'steal'){ const s = Math.min(G.gold, m.gold); G.gold -= s;
    floatText('#hero', '-' + s + ' 🪙', 'hurt'); sfx.coin(); }
  else if (m.kind === 'heal') e.hp = Math.min(e.maxHp, e.hp + m.n);
  drawCombat();
  checkCombatEnd();
}
function drinkPotion(i){
  const C = G.combat;
  if (G.screen !== 'combat' || !C || C.busy) return;
  const id = G.potions[i]; if (!id) return;
  G.potions.splice(i, 1);
  const fx = {...POTIONS[id].fx};
  const mult = G.relics.includes('sendok') ? 1.5 : 1;
  if (fx.str) C.str += Math.round(fx.str * mult);
  if (fx.heal) G.hp = Math.min(G.maxHp, G.hp + Math.round(fx.heal * mult));
  if (fx.block) C.block += Math.round(fx.block * mult);
  if (fx.dmg){ for (const e of [...C.enemies]) e.hp -= Math.round(fx.dmg * mult); cleanupDead(); }
  sfx.coin(); if (!checkCombatEnd()) drawCombat();
}
function combatWon(){
  const C = G.combat; const wasBoss = C.boss, wasElite = C.elite;
  G.combat = null;
  if (G.relics.includes('sarung')) G.hp = Math.min(G.maxHp, G.hp + 4);
  sfx.win(); renderTop();
  if (wasBoss) return gameOver(true);
  const goldBonus = ri(10, 20); G.gold += goldBonus; G.goldEarned += goldBonus;
  const relic = wasElite ? gainRelic() : null;
  const potion = rnd() < .45 ? gainPotion() : null;
  const choices = [0,1,2].map(() => mkCard(randomCardId(wasElite ? .25 : 0)));
  G.screen = 'reward'; renderTop();
  stage.innerHTML = `<div class="screen">
    <h2 style="color:var(--gold);font-size:38px">🏆 Stall Cleared! +${goldBonus} 🪙</h2>
    ${relic ? `<p class="subtitle">${RELICS[relic].art} Relic claimed: <b>${RELICS[relic].name}</b> — ${RELICS[relic].text}</p>` : ''}
    ${potion ? `<p class="subtitle">${POTIONS[potion].art} Potion found: <b>${POTIONS[potion].name}</b></p>` : ''}
    <p class="subtitle">Draft one recipe card into your deck:</p>
    <div class="draftrow"></div>
    <button class="choice" id="skip-draft" style="width:auto">Skip — keep the deck lean</button>
  </div>`;
  const row = $('.draftrow');
  for (const card of choices) row.appendChild(cardEl(card, { onclick: () => {
    G.deck.push(card); sfx.coin(); showMap();
  }}));
  $('#skip-draft').onclick = showMap;
  hint.textContent = 'Drafting builds your deck: attacks, block, draw and powers that combo together.';
}
function gameOver(won){
  G.screen = 'over'; G.combat = null; renderTop();
  const mins = Math.max(1, Math.round((Date.now() - G.startedAt) / 60000));
  if (won) sfx.win(); else sfx.lose();
  stage.innerHTML = `<div class="screen">
    <div style="font-size:84px">${won ? '👑🏮🎉' : '💀'}</div>
    <h1 class="title" style="font-size:52px">${won ? 'MARKET RECLAIMED!' : 'THE MARKET CLAIMS YOU'}</h1>
    <p class="subtitle">${won
      ? 'The Juragan flees into the dawn. Every stall lights its lantern for you — the Pasar Malam is yours.'
      : 'Your cart overturns between the stalls. The lanterns dim… but tomorrow night, you cook again.'}</p>
    <div class="panel" style="text-align:center;font-size:18px;line-height:1.7">
      Rows cleared: <b>${G.floor + (won ? 1 : 0)} / 9</b> &nbsp;·&nbsp; Enemies defeated: <b>${G.kills}</b><br>
      Deck size: <b>${G.deck.length} cards</b> &nbsp;·&nbsp; Relics: <b>${G.relics.length}</b>
      &nbsp;·&nbsp; Gold earned: <b>${G.goldEarned} 🪙</b> &nbsp;·&nbsp; Time: <b>${mins} min</b>
    </div>
    <button class="bigbtn" id="btn-again">↻ &nbsp;NEW RUN</button>
  </div>`;
  hint.textContent = 'Every run is different: new map, new drafts, new relics.';
  $('#btn-again').onclick = () => { newRun(); showMap(); };
}

// ---------- input ----------
document.addEventListener('keydown', e => {
  if (e.key === 'm' || e.key === 'M'){ muted = !muted; $('#btn-mute').textContent = muted ? 'Muted' : 'Sound'; }
  if (e.key === 'Tab'){ e.preventDefault(); if (G.screen !== 'title' && G.screen !== 'over') showMap(); }
  if (G.screen !== 'combat' || !G.combat) return;
  if (e.key === 'Enter') endTurn();
  if (e.key === 'Escape'){ G.combat.selected = null; drawCombat(); }
  const n = parseInt(e.key, 10);
  if (n >= 1 && n <= G.combat.hand.length) clickCard(G.combat.hand[n-1]);
});
$('#btn-mute').onclick = () => { muted = !muted; $('#btn-mute').textContent = muted ? 'Muted' : 'Sound'; };
$('#btn-map').onclick = () => { if (G.screen !== 'title' && G.screen !== 'over') showMap(); };

// ---------- screenshot / demo states (?shot=combat|map|draft|boss) ----------
function demoState(kind){
  G.demo = true;
  newRun();
  G.hp = 54; G.gold = 187; G.floor = 4; G.kills = 9;
  G.relics = ['cobek','lampu','dompet'];
  G.potions = ['jamu_kuat','api'];
  G.deck.push(mkCard('sambal'), mkCard('gorengan'), mkCard('cabe_rawit'),
              mkCard('bakso'), mkCard('soto'), mkCard('mercon'));
  G.deck[0].up = true; G.deck[11].up = true;
  if (kind === 'map'){
    G.pos = G.map.rows[3][1].id;
    for (let r=0;r<=3;r++) for (const n of G.map.rows[r]) if (n.col <= 1) n.done = true;
    nodeById(G.pos).done = true; showMap(); return;
  }
  if (kind === 'draft'){
    G.screen = 'reward'; renderTop();
    stage.innerHTML = `<div class="screen">
      <h2 style="color:var(--gold);font-size:38px">🏆 Stall Cleared! +16 🪙</h2>
      <p class="subtitle">🏮 Relic claimed: <b>Lampu Petromak</b> — Draw +1 card on turn 1 of each combat.</p>
      <p class="subtitle">Draft one recipe card into your deck:</p>
      <div class="draftrow"></div>
      <button class="choice" style="width:auto">Skip — keep the deck lean</button></div>`;
    const row = $('.draftrow');
    for (const id of ['mercon','wajan','kopi']) row.appendChild(cardEl(mkCard(id)));
    hint.textContent = 'Drafting builds your deck: attacks, block, draw and powers that combo together.';
    return;
  }
  // combat / boss mid-fight
  G.floor = kind === 'boss' ? 8 : 4;
  startCombat(false, kind === 'boss');
  const C = G.combat; C.turn = 3; C.energy = 2; C.block = 11; C.str = 2;
  C.hand = ['gorengan','tampah','sambal','es_teh','mercon'].map(mkCard);
  C.hand[0].up = true;
  C.drawPile = G.deck.slice(0, 7).map(c => ({...c}));
  C.discard = G.deck.slice(7, 12).map(c => ({...c}));
  if (kind === 'boss'){ C.enemies[0].hp = 96; C.enemies[0].vuln = 2; C.enemies[0].poison = 3; }
  else {
    C.enemies = [
      { id:'dukun', name:'Dukun Gadungan', art:'🧙', hp:31, maxHp:47, block:0, str:0,
        weak:0, vuln:2, poison:3, moveIdx:0, gold:20 },
      { id:'kuntilanak', name:'Kuntilanak', art:'👰', hp:44, maxHp:51, block:8, str:1,
        weak:1, vuln:0, poison:0, moveIdx:0, gold:22 },
      { id:'pocong', name:'Pocong Kecil', art:'👻', hp:18, maxHp:34, block:0, str:0,
        weak:0, vuln:0, poison:0, moveIdx:0, gold:12 },
    ];
  }
  drawCombat();
}
const shot = params.get('shot');
if (shot) demoState(shot); else showTitle();
