// PASAR MALAM — card, enemy, relic, potion and event data.
// A night-market roguelike deckbuilder: you are a street-food vendor fighting
// through the stalls of an endless Indonesian night market with a deck of
// recipe cards, spice relics and bottled jamu.
'use strict';

// Card fields: id, name, cost, type (attack|skill|power), rarity,
// art (glyph drawn big on the card), hue (card banner colour),
// text (shown, with {d} {b} {n} placeholders filled from fx),
// fx: dmg, hits, block, draw, energy, weak, vuln, poison, heal,
//     str (strength), dex, exhaust, aoe, gold, thorns, regen
const CARDS = {
  // --- starter deck ---
  tusuk:    { name:'Sate Tusuk',      cost:1, type:'attack', rarity:'starter', art:'🍢', hue:18,
              text:'Deal {d} damage.', fx:{dmg:6}, up:{dmg:9} },
  tampah:   { name:'Tampah Shield',   cost:1, type:'skill',  rarity:'starter', art:'🧺', hue:96,
              text:'Gain {b} Block.', fx:{block:5}, up:{block:8} },
  rendang:  { name:'Rendang Slam',    cost:2, type:'attack', rarity:'starter', art:'🍖', hue:8,
              text:'Deal {d} damage. Apply {n} Vulnerable.', fx:{dmg:9, vuln:2}, up:{dmg:12, vuln:3} },
  // --- commons ---
  sambal:   { name:'Sambal Splash',   cost:1, type:'attack', rarity:'common', art:'🌶️', hue:0,
              text:'Deal {d} damage. Apply {n} Poison.', fx:{dmg:4, poison:3}, up:{dmg:6, poison:4} },
  kerupuk:  { name:'Kerupuk Wall',    cost:1, type:'skill',  rarity:'common', art:'🍘', hue:42,
              text:'Gain {b} Block. Draw {n} card.', fx:{block:4, draw:1}, up:{block:7, draw:1} },
  gorengan: { name:'Gorengan Flurry', cost:1, type:'attack', rarity:'common', art:'🍤', hue:32,
              text:'Deal {d} damage {h} times.', fx:{dmg:3, hits:3}, up:{dmg:4, hits:3} },
  es_teh:   { name:'Es Teh Manis',    cost:0, type:'skill',  rarity:'common', art:'🧋', hue:28,
              text:'Gain {n} Energy. Exhaust.', fx:{energy:1, exhaust:1}, up:{energy:2, exhaust:1} },
  bawang:   { name:'Bawang Tears',    cost:1, type:'skill',  rarity:'common', art:'🧅', hue:280,
              text:'Apply {n} Weak to ALL enemies.', fx:{weak:2, aoe:1}, up:{weak:3, aoe:1} },
  bakso:    { name:'Bakso Meteor',    cost:2, type:'attack', rarity:'common', art:'🍜', hue:200,
              text:'Deal {d} damage to ALL enemies.', fx:{dmg:8, aoe:1}, up:{dmg:11, aoe:1} },
  jamu:     { name:'Jamu Pahit',      cost:1, type:'skill',  rarity:'common', art:'🍶', hue:130,
              text:'Heal {n} HP. Exhaust.', fx:{heal:6, exhaust:1}, up:{heal:10, exhaust:1} },
  koin:     { name:'Coin Toss',       cost:0, type:'attack', rarity:'common', art:'🪙', hue:48,
              text:'Deal {d} damage. Gain {n} Gold.', fx:{dmg:3, gold:4}, up:{dmg:5, gold:7} },
  // --- uncommons ---
  wajan:    { name:'Wajan Spin',      cost:2, type:'attack', rarity:'uncommon', art:'🍳', hue:220,
              text:'Deal {d} damage. Gain {b} Block.', fx:{dmg:7, block:7}, up:{dmg:10, block:10} },
  cabe_rawit:{name:'Cabe Rawit',      cost:1, type:'power',  rarity:'uncommon', art:'🔥', hue:12,
              text:'Gain {n} Strength.', fx:{str:2}, up:{str:3} },
  daun:     { name:'Banana Leaf',     cost:1, type:'power',  rarity:'uncommon', art:'🍃', hue:120,
              text:'Gain {n} Dexterity.', fx:{dex:2}, up:{dex:3} },
  soto:     { name:'Soto Steam',      cost:1, type:'skill',  rarity:'uncommon', art:'🍲', hue:36,
              text:'Gain {b} Block. Draw {n} cards.', fx:{block:3, draw:2}, up:{block:5, draw:2} },
  martabak: { name:'Martabak Flip',   cost:2, type:'attack', rarity:'uncommon', art:'🥞', hue:44,
              text:'Deal {d} damage. If it kills, gain {n} Gold.', fx:{dmg:13, gold:12, killGold:1}, up:{dmg:17, gold:18, killGold:1} },
  durian:   { name:'Durian Drop',     cost:3, type:'attack', rarity:'uncommon', art:'🌰', hue:80,
              text:'Deal {d} damage. Apply {n} Weak.', fx:{dmg:18, weak:2}, up:{dmg:24, weak:3} },
  angklung: { name:'Angklung Echo',   cost:1, type:'skill',  rarity:'uncommon', art:'🎋', hue:150,
              text:'Draw {n} cards. Gain {e} Energy.', fx:{draw:2, energy:1, exhaust:1}, up:{draw:3, energy:1, exhaust:1}, textUp:'Draw {n} cards. Gain {e} Energy. Exhaust.' },
  // --- rares ---
  tumpeng:  { name:'Tumpeng Feast',   cost:2, type:'skill',  rarity:'rare', art:'🍚', hue:52,
              text:'Heal {n} HP. Gain {b} Block. Exhaust.', fx:{heal:12, block:10, exhaust:1}, up:{heal:18, block:14, exhaust:1} },
  mercon:   { name:'Mercon Barrage',  cost:3, type:'attack', rarity:'rare', art:'🧨', hue:356,
              text:'Deal {d} damage {h} times to ALL enemies.', fx:{dmg:5, hits:3, aoe:1}, up:{dmg:7, hits:3, aoe:1} },
  keris:    { name:'Keris of Dawn',   cost:2, type:'attack', rarity:'rare', art:'🗡️', hue:260,
              text:'Deal {d} damage. Ignores Block.', fx:{dmg:16, pierce:1}, up:{dmg:22, pierce:1} },
  warteg:   { name:'Warteg Blessing', cost:2, type:'power',  rarity:'rare', art:'🏮', hue:24,
              text:'At the start of your turn, gain {b} Block.', fx:{turnBlock:4}, up:{turnBlock:6} },
  sambal_terasi:{name:'Sambal Terasi',cost:1, type:'power',  rarity:'rare', art:'🦐', hue:340,
              text:'Whenever you are attacked, deal {n} damage back.', fx:{thorns:3}, up:{thorns:5} },
  kopi:     { name:'Kopi Tubruk',     cost:0, type:'skill',  rarity:'rare', art:'☕', hue:26,
              text:'Draw {n} cards. Gain {e} Energy. Exhaust.', fx:{draw:3, energy:1, exhaust:1}, up:{draw:4, energy:1, exhaust:1} },
};

// Enemy moves: {kind:'atk',dmg,hits} {kind:'block',n} {kind:'buff',str}
// {kind:'debuff',weak|vuln} {kind:'poison',n} {kind:'steal',gold} {kind:'heal',n}
const ENEMIES = {
  tikus:   { name:'Tikus Pasar',    art:'🐀', hp:[22,28], tier:1, gold:[8,14],
             moves:[{kind:'atk',dmg:5},{kind:'atk',dmg:3,hits:2},{kind:'block',n:6}] },
  copet:   { name:'Copet Kilat',    art:'🦹', hp:[26,32], tier:1, gold:[14,22],
             moves:[{kind:'steal',gold:8},{kind:'atk',dmg:7},{kind:'atk',dmg:4,hits:2}] },
  pocong:  { name:'Pocong Kecil',   art:'👻', hp:[30,38], tier:1, gold:[10,16],
             moves:[{kind:'atk',dmg:8},{kind:'debuff',weak:2},{kind:'atk',dmg:6}] },
  ayam:    { name:'Ayam Lepas',     art:'🐓', hp:[24,30], tier:1, gold:[8,13],
             moves:[{kind:'atk',dmg:4,hits:2},{kind:'buff',str:2},{kind:'atk',dmg:9}] },
  dukun:   { name:'Dukun Gadungan', art:'🧙', hp:[42,50], tier:2, gold:[16,24],
             moves:[{kind:'poison',n:3},{kind:'atk',dmg:9},{kind:'heal',n:8},{kind:'debuff',vuln:2}] },
  es_raksasa:{name:'Es Raksasa',    art:'🧊', hp:[52,62], tier:2, gold:[16,24],
             moves:[{kind:'atk',dmg:11},{kind:'block',n:12},{kind:'atk',dmg:6,hits:2}] },
  kuntilanak:{name:'Kuntilanak',    art:'👰', hp:[46,54], tier:2, gold:[18,26],
             moves:[{kind:'atk',dmg:12},{kind:'debuff',weak:2},{kind:'atk',dmg:5,hits:3}] },
  preman:  { name:'Preman Pasar',   art:'💪', hp:[78,88], tier:3, gold:[35,50], elite:true,
             moves:[{kind:'atk',dmg:13},{kind:'buff',str:3},{kind:'atk',dmg:7,hits:2},{kind:'block',n:14}] },
  nyi:     { name:'Nyi Roro Kidul', art:'🧜‍♀️', hp:[72,84], tier:3, gold:[38,54], elite:true,
             moves:[{kind:'poison',n:4},{kind:'atk',dmg:14},{kind:'heal',n:12},{kind:'atk',dmg:6,hits:3}] },
  juragan: { name:'JURAGAN PASAR MALAM', art:'🎩', hp:[150,150], tier:4, gold:[120,120], boss:true,
             moves:[{kind:'atk',dmg:15},{kind:'buff',str:3},{kind:'atk',dmg:8,hits:2},
                    {kind:'debuff',vuln:2},{kind:'block',n:18},{kind:'atk',dmg:20}] },
};

const RELICS = {
  cobek:    { name:'Cobek Batu',     art:'🪨', text:'Start each combat with 8 Block.' },
  ulekan:   { name:'Ulekan Sakti',   art:'🥄', text:'Your first attack each combat deals +4 damage.' },
  lampu:    { name:'Lampu Petromak', art:'🏮', text:'Draw +1 card on turn 1 of each combat.' },
  dompet:   { name:'Dompet Kulit',   art:'👛', text:'Gain 25% more Gold from battles.' },
  sarung:   { name:'Sarung Tenun',   art:'🧣', text:'Heal 4 HP after each battle.' },
  kuali:    { name:'Kuali Besi',     art:'🍯', text:'Gain 1 Strength at the start of each combat.' },
  sendok:   { name:'Sendok Perak',   art:'🥈', text:'Potions are 50% stronger.' },
  tikar:    { name:'Tikar Pandan',   art:'🟩', text:'Resting heals 50% more.' },
};

const POTIONS = {
  jamu_kuat:{ name:'Jamu Kuat',     art:'🧪', text:'Gain 2 Strength.', fx:{str:2} },
  es_cendol:{ name:'Es Cendol',     art:'🥤', text:'Heal 15 HP.', fx:{heal:15} },
  minyak:   { name:'Minyak Gosok',  art:'🫙', text:'Gain 12 Block.', fx:{block:12} },
  api:      { name:'Api Unggun',    art:'🔥', text:'Deal 12 damage to ALL enemies.', fx:{dmg:12, aoe:1} },
};

const EVENTS = [
  { title:'The Lost Wallet', art:'👛',
    body:'A fat wallet lies under a satay cart. Its owner is nowhere in sight — but the cart lady is watching you sideways.',
    choices:[
      { label:'Take it (+45 Gold, lose 6 HP to guilt… and a thrown sandal)', fx:{gold:45, hp:-6} },
      { label:'Hand it to the cart lady (heal 10 HP, she feeds you)', fx:{hp:10} },
    ] },
  { title:'Mystery Jamu Seller', art:'🍶',
    body:'"One sip, strong like a bull!" The bottle glows faintly green. It might be spinach. It might not.',
    choices:[
      { label:'Drink it (gain a random relic, lose 8 HP)', fx:{relic:1, hp:-8} },
      { label:'Politely decline (+20 Gold for your trouble)', fx:{gold:20} },
    ] },
  { title:'Broken Ferris Wheel', art:'🎡',
    body:'The bianglala has stopped with a kid stuck at the top. The operator begs for a strong back to crank it down.',
    choices:[
      { label:'Crank it down (lose 7 HP, upgrade a random card)', fx:{hp:-7, upgrade:1} },
      { label:'Charge him 30 Gold first', fx:{gold:30} },
    ] },
  { title:'Old Recipe Book', art:'📖',
    body:'A water-stained cookbook: "1001 Sambal of the Archipelago". Half the pages are stuck together with palm sugar.',
    choices:[
      { label:'Study it (add a rare card to your deck)', fx:{rareCard:1} },
      { label:'Sell it to a collector (+35 Gold)', fx:{gold:35} },
    ] },
];
