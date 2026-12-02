(() => {
'use strict';
const $ = s => document.querySelector(s);
const radice = document.documentElement;
const CATALOGO = JSON.parse($('#catalogo').textContent);
const ANTEPRIMA = window.anteprima || null; // solo per la prova privata, mai nel sito
const MARCA = 'avvento26-scena', LEGGERA = 'avvento26-leggero';
let leggero = false;
try {
  if (/[#&]leggero=no(&|$)/.test(location.hash)) localStorage.removeItem(LEGGERA); // per riprovare gli effetti
  if (localStorage.getItem(MARCA)) { localStorage.removeItem(MARCA); localStorage.setItem(LEGGERA, '1'); } // l'ultima volta è rimasta a metà: schermo nero o app chiusa
  leggero = localStorage.getItem(LEGGERA) === '1';
} catch (e) { /* senza memoria si continua */ }
const CALMO = matchMedia('(prefers-reduced-motion:reduce)').matches || leggero;
const attendi = ms => new Promise(ok => setTimeout(ok, ms));
/* ---------- Diario di bordo: resta sul telefono anche se la pagina si blocca; si legge con 5 tocchi in alto a sinistra (o #diagnosi) ---------- */
const DIARIO = 'avvento26-diario';
const diario = t => {
  try {
    const d = JSON.parse(localStorage.getItem(DIARIO) || '[]');
    d.push([Date.now(), String(t).slice(0, 120)]);
    localStorage.setItem(DIARIO, JSON.stringify(d.slice(-80)));
  } catch (e) { /* ok */ }
};
diario(`avvio leggero=${leggero} calmo=${CALMO} ${document.visibilityState}`);
addEventListener('error', e => diario(`ERRORE ${e.message} ${(e.filename || '').split('/').pop()}:${e.lineno}`));
addEventListener('unhandledrejection', e => diario(`PROMESSA ${e.reason && e.reason.message || e.reason}`));
let ultimoBattito = Date.now();
setInterval(() => { // se la pagina resta ferma più di 2 s mentre è visibile, lo scrive
  const ora = Date.now(), ritardo = ora - ultimoBattito - 500;
  ultimoBattito = ora;
  if (ritardo > 2000 && document.visibilityState === 'visible') diario(`pagina ferma ${Math.round(ritardo / 1000)} s`);
}, 500);
function mostraDiagnosi() {
  let q = $('#diagnosi'); if (q) { q.remove(); return; }
  q = document.createElement('div'); q.id = 'diagnosi';
  q.style.cssText = 'position:fixed;inset:0;z-index:99999;background:#000;color:#9f9;font:11px/1.35 monospace;overflow:auto;padding:8px;white-space:pre-wrap';
  let gl = '?';
  try { const g = document.createElement('canvas').getContext('webgl'), x = g && g.getExtension('WEBGL_debug_renderer_info'); gl = g ? (x ? g.getParameter(x.UNMASKED_RENDERER_WEBGL) : 'webgl senza nome') : 'NO webgl'; } catch (e) { gl = 'errore webgl'; }
  let st = {}; try { st = JSON.parse(localStorage.getItem('avvento26') || '{}'); } catch (e) { /* ok */ }
  const meta = document.querySelector('meta[name=versione]');
  const righe = [
    `versione ${meta ? meta.content : '?'}  adesso ${new Date().toLocaleTimeString('it')}`,
    `leggero=${localStorage.getItem(LEGGERA)} segno=${localStorage.getItem(MARCA)} calmo=${CALMO}`,
    `aperti=${(st.aperti || []).join(',')} ascoltati=${(st.ascoltati || []).join(',')} scene=${(st.scene || []).join(',')}`,
    `schermo ${innerWidth}x${innerHeight} dpr=${devicePixelRatio} ram=${navigator.deviceMemory || '?'} core=${navigator.hardwareConcurrency || '?'}`,
    `app installata=${matchMedia('(display-mode:standalone)').matches} sw=${navigator.serviceWorker && navigator.serviceWorker.controller ? 'si' : 'no'}`,
    `gpu ${gl}`, navigator.userAgent, '--- diario (ultimo in fondo) ---'];
  let d = []; try { d = JSON.parse(localStorage.getItem(DIARIO) || '[]'); } catch (e) { /* ok */ }
  const t0 = d.length ? d[0][0] : 0;
  for (const [t, x] of d) righe.push(`${new Date(t).toLocaleTimeString('it')} +${Math.round((t - t0) / 1000)}s ${x}`);
  q.textContent = righe.join('\n') + '\n\n';
  for (const [nome, azione] of [['CHIUDI', () => q.remove()], ['CANCELLA DIARIO', () => { localStorage.removeItem(DIARIO); q.remove(); }]]) {
    const b = document.createElement('button'); b.textContent = nome; b.style.cssText = 'font:14px sans-serif;padding:10px 14px;margin:4px'; b.onclick = azione; q.append(b);
  }
  document.body.append(q);
}
{ // 5 tocchi in 3 secondi nell'angolo in alto a sinistra
  let tocchi = [];
  addEventListener('pointerdown', e => {
    if (e.clientX > 70 || e.clientY > 70) return;
    const ora = Date.now(); tocchi = tocchi.filter(t => ora - t < 3000); tocchi.push(ora);
    if (tocchi.length >= 5) { tocchi = []; mostraDiagnosi(); }
  }, true);
  if (/[#&]diagnosi(&|$)/.test(location.hash)) addEventListener('load', mostraDiagnosi);
}
// il segno resta scritto finché una transizione pesante (apertura, ritorno, scena) non è finita da qualche secondo
let timerMarca;
const inizia = () => { diario('inizia'); clearTimeout(timerMarca); try { localStorage.setItem(MARCA, '1'); } catch (e) { /* ok */ } };
const finisce = () => { diario('finisce'); clearTimeout(timerMarca); timerMarca = setTimeout(() => { try { localStorage.removeItem(MARCA); } catch (e) { /* ok */ } }, 3500); };

/* ---------- Progressi: restano sul telefono e non dipendono dalla versione ---------- */
const NOME_STATO = 'avvento26';
const stato = Object.assign({ aperti: [], ascoltati: [], scene: [], pos: {} }, leggiStato());
function leggiStato() {
  try { return JSON.parse(localStorage.getItem(NOME_STATO)) || {}; } catch (e) { return {}; }
}
function salva() {
  try { localStorage.setItem(NOME_STATO, JSON.stringify(stato)); } catch (e) { /* senza memoria si continua */ }
}
function segna(lista, v) {
  if (!stato[lista].includes(v)) { stato[lista].push(v); salva(); }
}

/* ---------- Calendario: ora italiana, ricalcolata ogni volta ---------- */
function giorniAperti() {
  const p = {};
  for (const x of new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Rome', year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(new Date())) p[x.type] = x.value;
  const oggi = `${p.year}-${p.month}-${p.day}`;
  return oggi < '2026-12-01' ? 0 : oggi > '2026-12-24' ? 24 : Number(p.day);
}

/* ---------- Villaggio: teatrino di carta a strati ---------- */
let seme = 26;
const caso = () => (seme = seme * 16807 % 2147483647) / 2147483647;
const FILE = [
  { y: 408, s: .9, x: 62, salto: 18, case: [[17], [5, 20], [11]] },
  { y: 496, s: .96, x: 36, salto: 17, case: [[8, 14], [23], [2, 19]] },
  { y: 584, s: 1, x: 30, salto: 12, case: [[10], [16, 1], [22], [7]] },
  { y: 673, s: 1, x: 36, salto: 14, case: [[13, 4], [24], [9, 18]] },
  { y: 764, s: 1.02, x: 34, salto: 14, case: [[21], [6, 12], [3, 15]] }
];

function finestra(g, x) {
  return `<g class="fin" data-g="${g}" role="button" tabindex="0" transform="translate(${x} -22)">
    <circle class="alone" r="44"/><rect class="tocco" x="-27" y="-32" width="54" height="60"/>
    <path class="imposta" d="M-26-16h8v32h-8zM18-16h8v32h-8z"/>
    <path class="fiore" d="M-22-8l2.4 4-2.4 4-2.4-4zM-22 4l2.4 4-2.4 4-2.4-4zM22-8l2.4 4-2.4 4-2.4-4zM22 4l2.4 4-2.4 4-2.4-4z"/>
    <rect class="telaio" x="-18" y="-18" width="36" height="36" rx="2"/><rect class="vetro" x="-15" y="-15" width="30" height="30"/>
    <path class="croce" d="M0-15v30M-15 0h30"/><text y="6">${g}</text></g>`;
}
// [x, y, larghezza, altezza]: le mani del diavolo sono a (-54, -9), la borsa a (30, 22) in entrambe le pose
const PUPAZZI = { cammina: [-66.6, -76, 142, 174], fugge: [-52.4, -54.7, 161, 146.5], strega: [-59, -43, 118, 86], neve: [-48, -43, 96, 86],
  compari: [98, 732, 39.2, 54], oksana: [-18, -14.7, 32, 34.6], gatto: [-12, -32, 30.8, 32],
  sacco1: [70, 752, 25, 35], sacco2: [98, 752, 23.3, 35], sacco3: [124, 763, 17, 24], cantori: [236, 728, 86, 60.2],
  pacjuk: [6, 733, 52, 54.5], raviolo: [-19, -32, 38, 32.5], ladri: [420, 735, 76, 51.8], vakula: [-19, -62, 37.900, 62], slitta: [420, 728, 84, 59], volo: [-60, -39.3, 120, 78.7],
  pietroburgo: [30, 240, 340, 108.8], scarpette: [6, -86, 20, 16], comare1: [-13, -12, 26, 29.4], comare2: [-11, -12, 22, 31], gallo: [-18, -40.8, 36, 40.8], casa: [10, 700, 112, 87], coppia: [92, 720, 52, 67] };
const dipinto = n => `<image class="dipinto" id="p-${n}" x="${PUPAZZI[n][0]}" y="${PUPAZZI[n][1]}" width="${PUPAZZI[n][2]}" height="${PUPAZZI[n][3]}"/>`;
/* Piccole cose che compaiono dopo l'ascolto e restano. Giorno: ultimo giorno ascoltato in cui si vedono ancora. */
const VITA = { 2: 24, 3: 6, 4: 24, 5: 24, 6: 24, 9: 24, 10: 16, 11: 24, 12: 24, 13: 23, 14: 14, 15: 15, 16: 16, 17: 17, 18: 18, 19: 24, 20: 20, 21: 24, 22: 24, 23: 24, 24: 24 };
// i sacchi spariscono uno alla volta: il piccolo dal giorno 12, un grande dal 15, l'ultimo dal 17 (con tutto il gruppo)
const SACCHI_VIA = { s3: 12, s2: 15 };
// classe 'fermo': non fa gesti periodici (scene che passano una volta sola, o cose che stanno ferme)
const vita = (g, x, y, disegno, classe = '') => `<g transform="translate(${x} ${y})"><g class="vita ${classe}" data-v="${g}">${disegno}</g></g>`;
const CUORE = 'M0 5C-10-2-6-11 0-6 6-11 10-2 0 5z';
// sulle case: la chiave è il primo numero della casa, w la sua larghezza
// 22: le comari spettegolano da due abbaini (sulle case 16 e 22), una di fronte all'altra
const abbaino = (x, pezzo, fumetto) => vita(22, x, -62, `<g transform="scale(1.150)"><path d="M-15 10V-4a15 14 0 0 1 30 0v14z" fill="#4a2233"/><path d="M-11.500 8V-4a11.500 10.500 0 0 1 23 0V8z" fill="#ffd984"/>
  <g clip-path="url(#abbaino)"><g class="comare">${dipinto(pezzo)}</g></g><path d="M-17-4a17 16 0 0 1 34 0" fill="none" class="neve-bordo"/></g>${fumetto}`);
const ARREDI = {
  8: w => `<circle id="bagliore" cx="${w - 28}" cy="-92" r="42" fill="url(#alone)" opacity="0"/>`, // per il ritorno della luna
  2: w => vita(2, w - 28, -96, `<g class="fumo"><circle cy="-5" r="5"/><circle cx="4" cy="-14" r="6.500"/><circle cx="-1" cy="-25" r="8"/><circle cx="5" cy="-38" r="9.500"/></g>
    <g class="scintille"><circle cx="-4" cy="-6" r="1.500"/><circle cx="5" cy="-10" r="1.800"/><circle cy="-16" r="1.300"/><circle cx="8" cy="-20" r="1.500"/></g>`),
  13: () => vita(4, 50, -60, `<path d="M-15 10V-4a15 14 0 0 1 30 0v14z" fill="#4a2233"/><path d="M-11.500 8V-4a11.500 10.500 0 0 1 23 0V8z" fill="#ffd984"/>
    <g clip-path="url(#abbaino)"><g class="ragazza"><g class="a-mano"><path d="M-9 14Q-9 4 0 4t9 10z" fill="#fff7ea"/><path d="M-3 5.500h6" stroke="#c02c40" stroke-width="1.600"/>
      <path d="M-6-1Q-7-9 0-9T6-1Q8 6 6 11L4 4h-8l-2 7Q-8 6-6-1z" fill="#1d1420"/><circle cy="0" r="4.600" fill="#e3a27a"/>
      <path d="M-5-3Q0-7.500 5-3" fill="none" stroke="#1d1420" stroke-width="2.400"/><g fill="#d8344a"><circle cx="-4.500" cy="-5.500" r="1.700"/><circle cy="-7.500" r="1.800"/><circle cx="4.500" cy="-5.500" r="1.700"/></g>
      <circle cx="-1.600" cy="0" r=".7"/><circle cx="1.600" cy="0" r=".7"/><path d="M-1.400 2.200q1.400 1.200 2.800 0" fill="none" stroke="#a82f3c" stroke-width=".8"/></g>${dipinto('oksana')}</g></g>
    <path d="M-17-4a17 16 0 0 1 34 0" fill="none" class="neve-bordo"/><path class="lampo" d="M7-11l1.500 4.500L13-5 8.500-3.500 7 1 5.500-3.500 1-5l4.500-1.500z" fill="#fff"/>`),
  // 9: le note; dal giorno 23 il gallo canta al centro del tetto della casa 9-18
  9: w => vita(9, w / 2 - 6, -70, `<g class="note">${[[0, '#e0841c', 1.5], [-15, '#b8324a', 1.3], [13, '#5b3a9a', 1.4]].map(([x, col, k]) => `<g transform="translate(${x} 0) scale(${k})"><g><ellipse rx="3.200" ry="2.400" transform="rotate(-20)" fill="${col}"/><path d="M2.700-.8V-12q4.500 1 4.500 6" fill="none" stroke="${col}" stroke-width="1.400" stroke-linecap="round"/></g></g>`).join('')}</g>`)
    + vita(23, w / 2, -82, `<g class="gallo"><g class="a-mano" transform="scale(2)"><path d="M-6 0Q-8-9-2-12 0-17 3-14 6-14 6-9 8-3 5 0z" fill="#b8541e"/><circle cx="3.500" cy="-15" r="2" fill="#c8301f"/></g>${dipinto('gallo')}</g>
    <g class="canto"><path transform="scale(2)" d="M-10-14q-4 2-4 6M-13-17q-6 3-7 9M-16-20q-8 4-10 12" fill="none" stroke="#ffe08a" stroke-width="1.200" stroke-linecap="round"/></g>`),
  5: w => vita(5, w - 28, -98, `<g class="cuori"><g transform="translate(1 -10)"><path d="${CUORE}"/></g><g transform="translate(-8 -30) scale(.75)"><path d="${CUORE}"/></g><g transform="translate(8 -50) scale(.6)"><path d="${CUORE}"/></g></g>`),
  16: w => abbaino(66, 'comare1', `<g class="chiac c1"><ellipse cx="20" cy="-30" rx="9" ry="5.500" fill="#fff"/><g fill="#3a4a8a"><circle cx="16" cy="-30" r="1.100"/><circle cx="20" cy="-30" r="1.100"/><circle cx="24" cy="-30" r="1.100"/></g></g>`)
    + vita(16, 0, 0, `<g class="una neve-giu">${[[w - 36, -66, 7.500], [w - 52, -70, 6.500], [w - 24, -58, 6]].map(([x, y, r], i) => `<ellipse class="zolla z${i}" cx="${x}" cy="${y}" rx="${r}" ry="${r * .7}"/>`).join('')}</g>`, 'fermo'),
  22: w => abbaino(w / 2, 'comare2', `<g class="chiac c2"><ellipse cx="-16" cy="-30" rx="8" ry="5.500" fill="#fff"/><text x="-16" y="-26.500" text-anchor="middle" font-size="10" fill="#a1243a">!</text></g>`),
  21: () => vita(21, 0, 0, `<g class="scarpette"><g class="a-mano"><path d="M8-72q4-7 9-3l2 5q-6 3-11-2zM15-69q4-7 9-3l2 5q-6 3-11-2z" fill="#f4e4b4" stroke="#c99a3c" stroke-width=".8"/></g>${dipinto('scarpette')}<g class="lampo-oro"><path d="M16-82l1.400 4.200 4.200 1.400-4.200 1.400L16-70.800l-1.400-4.200-4.200-1.400 4.200-1.400z"/></g></g>`),
  6: () => vita(6, 50, -81, `<g class="a-mano"><g class="gatto" fill="#0c0a18" stroke="#8d9be0" stroke-width=".7"><path class="coda" d="M8-2C19-2 21-12 15-19" fill="none" stroke="#0c0a18" stroke-width="3.200" stroke-linecap="round"/>
    <path d="M-8 0C-9-9-5-14 1-14 9-13 12-6 11 0z"/><path d="M-10-19l-.5-9 5.500 4.500q2-.6 4 0L4.500-28 4-18Q3-11-3-11t-7-8z"/></g><g class="occhi" fill="#ffd84a"><ellipse cx="-5.800" cy="-18" rx="1.400" ry="1.800"/><ellipse cx=".2" cy="-18" rx="1.400" ry="1.800"/></g></g>
    <g class="dipinto">${dipinto('gatto')}<g fill="#0c0a18"><ellipse class="palpebra" cx="-6.700" cy="-24.700" rx="1.300" ry="1"/><ellipse class="palpebra" cx="-2.300" cy="-24.700" rx="1.300" ry="1"/></g></g>`)
};
// in primo piano, sulla neve: Čub e Panas cercano la luna
const COMPARI = vita(3, 0, 0, `<g class="compari"><g class="a-mano"><path d="M103 778v7.500M109 778v7.500M124 779v6.500M133 779v6.500" stroke="#2b1a22" stroke-width="3"/>
  <path d="M99.500 780l2.500-25q4-4 8 0l2.500 25z" fill="#c89b5e"/><path d="M101 768h10" stroke="#a12a3b" stroke-width="1.800"/><g class="testa"><circle cx="106" cy="749" r="4.400" fill="#e3a984"/><path d="M103 751q3 9 6 0z" fill="#4a3226"/><path d="M101 746.500q5-10 10 0z" fill="#7a5238"/><path d="M101 746.500h10" stroke="#b08a5c" stroke-width="1.800"/><circle cx="104.300" cy="749" r=".7"/><circle cx="107.700" cy="749" r=".7"/></g>
  <path d="M117 782q-1-19 11.500-19T140 782z" fill="#e0c48c"/><path d="M118 774h21.500" stroke="#a12a3b" stroke-width="2.200"/><g class="testa"><circle cx="128.500" cy="760" r="5" fill="#e9ad8b"/><path d="M124 761q4.500 8 9 0-4.500-2-9 0z" fill="#d9d9e2"/><path d="M122.500 760q-.5-9 6-9t6 9l-1.500 2-1.500-4h-6l-1.500 4z" fill="#7a5238"/><path d="M124 757h9" stroke="#c9a06c" stroke-width="2.200"/><circle cx="126.800" cy="759.600" r=".8"/><circle cx="130.200" cy="759.600" r=".8"/></g>
  <path d="M138 770l7 1" stroke="#e0c48c" stroke-width="3" stroke-linecap="round"/><circle class="luce" cx="146" cy="777" r="17" fill="url(#alone)"/><path d="M143.500 773h5v8h-5zM144.500 773q1.500-3 3 0" fill="#ffe08a" stroke="#4a2233" stroke-width="1.200"/></g>
  <g class="dipinto">${dipinto('compari')}<circle class="luce" cx="117.200" cy="751.800" r="11" fill="url(#alone)"/></g></g>
  ${['a-mano', 'dipinto'].map(k => `<g class="${k}"${k === 'dipinto' ? ' transform="translate(6 -6)"' : ''}><g class="dubbio"><path d="M99 739l5-6h-6q-4 0-4-4v-7q0-4 4-4h15q4 0 4 4v7q0 4-4 4h-5z" fill="#fff"/><text x="105.500" y="730">?</text></g></g>`).join('')}`);

// in primo piano, dove prima c'erano Čub e Panas: i tre sacchi di Solocha
const sacco = (n, k, forma) => `<g class="sacco s${n}"><g class="a-mano"><path d="${forma}" fill="#b69a6e" stroke="#6d5a3d" stroke-width="1"/></g>${dipinto('sacco' + n)}</g>`;
const SACCHI = vita(10, 0, 0, sacco(1, 0, 'M72 786Q68 770 76 760q-3-5 3-8h8q6 3 3 8 8 10 4 26z') + sacco(2, 0, 'M100 786Q96 772 102 760q-3-5 2-8h8q5 3 2 8 7 10 5 26z') + sacco(3, 0, 'M126 786Q124 776 128 770q-2-4 2-7h6q4 3 1 7 5 6 2 16z'));

// in primo piano, a destra: i ragazzi che cantano con la stella (stella a 310 739); coprono la finestra 3, già aperta il giorno 11
const nota = (x, col, k) => `<g transform="translate(${x} 730) scale(${k})"><g><ellipse rx="3.200" ry="2.400" transform="rotate(-20)" fill="${col}"/><path d="M2.700-.8V-12q4.500 1 4.500 6" fill="none" stroke="${col}" stroke-width="1.400" stroke-linecap="round"/></g></g>`;
const CANTORI = vita(11, 0, 0, `<g class="cantori"><g class="passo"><g class="a-mano">${[0, 1, 2, 3].map(i => `<g transform="translate(${248 + i * 18} 787) scale(1.5)"><path d="M-5 0Q-5-14 0-14T5 0z" fill="${['#b59a6a', '#f2e7d0', '#b59a6a', '#d9c39a'][i]}"/><circle cy="-17" r="3.600" fill="#e3a27a"/><path d="M-4.500-18q4.500-6 9 0z" fill="${i % 2 ? '#c02c40' : '#4a3226'}"/></g>`).join('')}
  <path transform="translate(310.400 738.800) scale(1.400)" d="M0-8L2.200-2.600 8-2.600 3.400 1 5 6.800 0 3.400-5 6.800-3.400 1-8-2.600-2.200-2.600z" fill="#f2b632"/></g>${dipinto('cantori')}</g>
  <circle class="astro" cx="310.400" cy="738.800" r="24" fill="url(#alone)"/>
  <g class="note">${nota(252, '#e0841c', 1.5)}${nota(274, '#b8324a', 1.3)}${nota(294, '#5b3a9a', 1.5)}</g></g>`);

// 12: Vakula arriva da sinistra, prende il sacco piccolo e se ne va a destra; restano le impronte.
// Il sacco che ha in spalla nel dipinto resta nascosto (#senza-sacco) finché non lo prende.
const orma = (x, y, r, i) => `<ellipse style="--i:${i}" cx="${x}" cy="${y}" rx="2.200" ry="1.200" transform="rotate(${r} ${x} ${y})"/>`;
const IMPRONTE = vita(12, 0, 0, `<g class="orme">${[...Array(10)].map((_, i) => orma(150 + i * 13.500, 781 + (i % 2) * 3.500, i % 2 ? 8 : -8, i)).join('')}</g>
  <g class="una ladro"><g transform="translate(0 786)"><g class="v-passo"><g class="a-mano"><path d="M-6 0L-5-24Q0-29 5-24L6 0z" fill="#2f5a3a"/><circle cy="-31" r="5" fill="#e3a984"/><path d="M-5-33q5-7 10 0z" fill="#3a2a22"/></g>${dipinto('vakula')}
  <g class="spalla"><g class="a-mano"><path d="M3-40q14-6 14 6t-12 9z" fill="#b69a6e" stroke="#6d5a3d"/></g></g></g></g></g>`, 'fermo');
// 13: il pupazzo di neve
const PACJUK = vita(13, 0, 0, `<g class="pacjuk"><g class="a-mano"><circle cx="26" cy="780" r="7.500" fill="#f2f6ff" stroke="#b4c5ec" stroke-width=".7"/><circle cx="26" cy="768" r="5.500" fill="#f2f6ff" stroke="#b4c5ec" stroke-width=".7"/><path d="M20.500 775h11" stroke="#c02c40" stroke-width="2.200"/></g>${dipinto('pacjuk')}</g>`);
// 24: il villaggio di giorno, la casa dipinta di Vakula e lui con Oksana
// a sinistra, in primo piano: il giorno 24 tutte le finestre sono già aperte
const FESTA = vita(24, 0, 0, `<g class="casa-dipinta">${dipinto('casa')}</g>`, 'fermo');
const COPPIA = vita(24, 0, 0, `<g class="coppia">${dipinto('coppia')}</g>`, 'fermo');
// 15 e 17: passano portando via i sacchi
// le figure guardano a sinistra: i ladri e la slitta passano da destra a sinistra
const LADRI = vita(15, 0, 0, `<g class="una ladri"><g class="rimbalzo">${dipinto('ladri')}</g></g>`, 'fermo');
const SLITTA = vita(17, 0, 0, `<g class="una slitta"><g class="rimbalzo">${dipinto('slitta')}</g></g>`, 'fermo');

function casa(giorni, x, y, s) {
  const w = giorni.length === 2 ? 122 : 64;
  const tetto = fine => `Q-4-50 5-64Q12-80 26-82L${w - 26}-82Q${w - 12}-80 ${w - 5}-64Q${w + 4}-50 ${fine}`;
  let orlo = '';
  const n = Math.round((w + 20) / 12), passo = (w + 18) / n;
  for (let i = 0; i < n; i++) orlo += `q${-passo / 2} ${(4 + caso() * 7).toFixed(1)} ${-passo} 0`;
  return `<g class="casa" data-casa="${giorni[0]}" transform="translate(${x} ${y}) scale(${s})">
    <g class="camino"><path class="legno" d="M${w - 34}-90h12v16h-12z"/><path class="neve-tetto tappo" d="M${w - 36}-89q7-6 16 0v3h-16z"/></g>
    <path class="muro" d="M1-46h${w - 2}l1 50H0z"/><path class="ombra" d="M1-46h${w - 2}v9Q${w / 2}-31 1-37z"/>
    <path class="paglia" d="M-11-41${tetto(`${w + 11}-42`)}Q${w / 2}-33-11-41z"/>
    <path class="neve-tetto" d="M-9-48${tetto(`${w + 9}-48`)}${orlo}z"/>
    ${giorni.map((g, i) => finestra(g, giorni.length === 2 ? 33 + i * 56 : 32)).join('')}${ARREDI[giorni[0]] ? ARREDI[giorni[0]](w) : ''}</g>`;
}
function abete(x, y, s) {
  return `<g transform="translate(${x} ${y}) scale(${s})"><path class="legno" d="M-3-8h6V4h-6z"/>
    ${[[0, 26], [-22, 21], [-42, 15]].map(([dy, r]) => `<path class="abete" d="M0 ${dy - 40}Q${r * .5} ${dy - 16} ${r} ${dy - 6}Q0 ${dy + 1} ${-r} ${dy - 6}Q${-r * .5} ${dy - 16} 0 ${dy - 40}z"/><path class="neve-tetto" d="M0 ${dy - 41}Q${r * .4} ${dy - 22} ${r * .62} ${dy - 17}q${-r * .3} 5 ${-r * .6} 0q${-r * .3} 5 ${-r * .64} 0Q${-r * .4} ${dy - 22} 0 ${dy - 41}z"/>`).join('')}</g>`;
}
const collina = (c, y, a, b) => `<path class="${c}" d="M-40 ${y}Q80 ${y - a} 200 ${y - 4}T440 ${y - b}V860H-40z"/>`;
const DIAVOLO = `<g id="diavolo" style="transform:translate(520px,230px)"><g class="a-mano"><g stroke="#8d9be0" stroke-width="1.2" stroke-linejoin="round" fill="#0b0818">
  <path d="M15 18C46 34 50-8 80-14" fill="none" stroke="#8d9be0" stroke-width="6"/><path d="M15 18C46 34 50-8 80-14" fill="none" stroke="#0b0818" stroke-width="3.6"/><path d="M76-13l-3-11 17 4-9 13z"/>
  <path d="M8 18l20 20-9 22 5 2-1 8H10l3-10 6-20L2 28z"/><path d="M-12 20l-12 20 6 20 4 2-2 8h-13l4-10-6-21 10-22z"/>
  <path d="M-16-24C4-34 24-14 20 10 17 30-6 34-15 22-22 10-26-16-16-24z"/>
  <path d="M-4-48l12-12 2 18z"/><path d="M-19-49q-2-12-12-15 0 10 4 19z" fill="#efe0bd"/><path d="M-9-51q4-12-2-20-7 8-6 20z" fill="#efe0bd"/>
  <path d="M-6-52C8-46 8-24-8-20c-8 3-16 1-20-4l-20 2q-5-7 0-15l19-6c4-8 14-13 23-9z"/>
  <path d="M-32-23q0 14-10 22 15-2 20-19z"/>
</g><ellipse cx="-48" cy="-29.500" rx="4.500" ry="8" fill="#e58e9c"/><circle cx="-49" cy="-33" r="1.200"/><circle cx="-49" cy="-27" r="1.200"/>
<circle cx="-22" cy="-39" r="4" fill="#ffd65c"/><circle cx="-23.500" cy="-39" r="1.700"/>
<path d="M10-24L-10 20" stroke="#b9793f" stroke-width="3"/><path d="M-12 8h22q4 18-2 22H-10q-6-6-2-22z" fill="#8b5530" stroke="#d59a5b"/>
<g fill="none" stroke-linecap="round"><path d="M-8-12L-30-2-52-12M-4-4L-28 10-54 2" stroke="#8d9be0" stroke-width="8"/><path d="M-8-12L-30-2-52-12M-4-4L-28 10-54 2" stroke="#0b0818" stroke-width="5.600"/></g></g>${dipinto('cammina')}${dipinto('fugge')}<circle id="borsa" r="20" fill="url(#alone)" opacity="0"/></g>`;
const STREGA = `<g id="strega" style="transform:translate(-90px,250px)"><g class="a-mano" fill="#080a1e" stroke="#7283cc" stroke-width=".8">
  <path d="M-34 9L40-2" stroke="#080a1e" stroke-width="3"/><path d="M-32 6l-26-5 2 8-4 6 30-3z"/>
  <path d="M-16 8C-20-10-8-26 6-24c10 2 8 16 14 28l6 10-8 2-8-10z"/><path d="M2-30q4-9 12-5 5 5 1 11-8 5-13-1zM3-31l-14 3 10 5z"/>
  <g fill="#fff0b8" stroke="none"><circle cx="2" cy="-10" r="1.600"/><circle cx="7" cy="-6" r="1.300"/><circle cx="3" cy="-3" r="1.500"/></g></g>${dipinto('strega')}</g>`;
// il diavolo della bufera: uno strato tutto suo, con lo stesso movimento della fila del camino da cui esce
const NEVE = `<g id="diavolo-neve" style="transform:translate(-200px,300px)">${dipinto('neve')}</g>
  <g id="spruzzo">${[...Array(9)].map(() => '<circle r="4"/>').join('')}</g>`;
const LUNA = `<g id="luna" style="transform:translate(292px,172px)"><circle r="118" fill="url(#raggi)"/><circle r="43" fill="url(#disco)"/>
  <g fill="#dfc27c" opacity=".5"><circle cx="-14" cy="-12" r="8"/><circle cx="13" cy="6" r="11"/><circle cx="-10" cy="20" r="5"/><circle cx="16" cy="-21" r="4"/></g></g>`;

// strato del cielo, davanti alla luna e dietro alle colline: San Pietroburgo, i fuochi, il volo, il raviolo, la scia, il sole
const scoppio = (x, y, col, n) => `<g class="fw" transform="translate(${x} ${y})" fill="${col}">${[...Array(n)].map((_, i) => `<g transform="rotate(${i * 360 / n})"><circle r="2.800"/></g>`).join('')}${[...Array(n)].map((_, i) => `<g transform="rotate(${(i + .5) * 360 / n})"><circle class="in" r="2.100"/></g>`).join('')}<circle class="fl" r="7" fill="#fff"/></g>`;
const CIELO = `<g class="sole" opacity="0"><circle cx="292" cy="172" r="95" fill="url(#raggi)"/><circle cx="292" cy="172" r="30" fill="#fff3b8"/></g>`
  + vita(19, 0, 0, `<g class="pietroburgo">${dipinto('pietroburgo')}<g class="luci">${[58, 104, 150, 196, 242, 288, 334].map((x, i) => `<circle style="--i:${i}" cx="${x}" cy="${322 + (i % 2) * 6}" r="10" fill="url(#alone)"/>`).join('')}</g></g>`)
  + vita(14, 94.400, 332, `<g class="una raviolo"><g class="a-mano"><path d="M-16 0a16 13 0 0 1 32 0z" fill="#f1dfae" stroke="#c9a867" stroke-width=".8"/></g>${dipinto('raviolo')}</g>`, 'fermo')
  + vita(18, 0, 172, `<g class="una volo">${dipinto('volo')}</g>`, 'fermo')
  + vita(20, 0, 0, scoppio(95, 235, '#ffd35a', 14) + scoppio(215, 92, '#ff7a8a', 14) + scoppio(345, 122, '#8fd0ff', 14) + scoppio(60, 150, '#b7ff9a', 12), 'fermo')
  + vita(21, 0, 0, `<g class="una scia"><path d="M430 24Q270 110 120 330" fill="none" stroke="#ffe08a" stroke-width="7" stroke-linecap="round" pathLength="100" opacity=".25"/><path d="M430 24Q270 110 120 330" fill="none" stroke="#fff6c8" stroke-width="2.600" stroke-linecap="round" pathLength="100"/></g>`, 'fermo');

// 23: la chiesa si illumina e suonano le campane
const CHIESA = vita(23, 92, 324, `<g class="fin-chiesa"><rect x="-12" y="-8" width="6" height="11" rx="3" fill="#ffd36a"/><rect x="6" y="-8" width="6" height="11" rx="3" fill="#ffd36a"/><rect x="-3" y="-3" width="6" height="15" rx="3" fill="#ffd36a"/><circle cx="0" cy="-4" r="26" fill="url(#alone)" opacity=".55"/></g>
  <g class="campane"><circle cy="-29" r="3.200" fill="#ffd36a"/><g class="onda"><circle cy="-29" r="9" fill="none" stroke="#ffe08a" stroke-width="1.200"/></g><g class="onda o2"><circle cy="-29" r="9" fill="none" stroke="#ffe08a" stroke-width="1.200"/></g><g class="onda o3"><circle cy="-29" r="9" fill="none" stroke="#ffe08a" stroke-width="1.200"/></g></g>`);

function disegna() {
  let stelle = '';
  for (let i = 0; i < 58; i++) {
    const x = caso() * 420 - 10, y = 14 + caso() * 290;
    if (Math.hypot(x - 292, y - 172) < 62 || (x < 235 && y < 150)) continue;
    stelle += `<circle class="stella" data-x="${x.toFixed(0)}" cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${(.7 + caso() * 1.5).toFixed(1)}"/>`;
  }
  const strati = [
    [2, `${stelle}`],
    [4, `${LUNA}${STREGA}${DIAVOLO}`],
    [5, CIELO],
    [6, `${collina('n0', 345, 46, 34)}<g transform="translate(92 324)"><path class="n1" d="M-20 12v-32h40v32zM-9-20v-18H9v18z"/><path class="legno" d="M-25-19Q-12-22 0-34 12-22 25-19zM-10-37q-5-12 10-23 15 11 10 23z"/><path d="M0-60v-12M-4-68h8" stroke="#d9a94a" stroke-width="1.800"/></g>${CHIESA}`]
  ];
  FILE.forEach((f, i) => {
    let x = f.x, case_ = '';
    for (const c of f.case) { case_ += casa(c, x, f.y, f.s); x += (c.length === 2 ? 122 : 64) * f.s + f.salto; }
    const alberi = [[abete(24, 398, .8), abete(380, 402, .9)], [], [], [], []][i].join('');
    strati.push([8 + i * 3, collina('n' + (i + 1), f.y - 8, 12 - i, 6 + i * 2) + alberi + case_]);
  });
  let cristalli = '';
  for (let i = 0; i < 34; i++) cristalli += `<g transform="translate(${(caso() * 370 + 15).toFixed(0)} ${(335 + i * 13.4).toFixed(0)}) scale(${(1.1 + caso()).toFixed(2)})"><path class="cristallo" d="M0-7Q.8-.8 7 0 .8.8 0 7-.8.8-7 0-.8-.8 0-7z"/></g>`;
  strati.push([24, `<path class="n5" d="M-40 792Q90 770 210 786T440 778V880H-40z"/>${abete(8, 806, 1.1)}${abete(394, 808, 1.2)}${COMPARI}${SACCHI}${IMPRONTE}${FESTA}${PACJUK}${CANTORI}${COPPIA}${LADRI}${SLITTA}${cristalli}`]);
  strati.push([11, NEVE]);
  const vista = 'viewBox="0 0 400 800" preserveAspectRatio="xMidYMax slice"';
  $('#strati').innerHTML = `<svg ${vista}><defs>
    <radialGradient id="alone"><stop offset="0" stop-color="#ffcf6b" stop-opacity=".95"/><stop offset="1" stop-color="#ffb84a" stop-opacity="0"/></radialGradient>
    <radialGradient id="raggi"><stop offset=".3" stop-color="#fff0c0" stop-opacity=".5"/><stop offset=".55" stop-color="#fff0c0" stop-opacity=".18"/><stop offset="1" stop-color="#fff0c0" stop-opacity="0"/></radialGradient>
    <radialGradient id="disco" cx=".38" cy=".34"><stop offset="0" stop-color="#fffbe8"/><stop offset="1" stop-color="#f3d78e"/></radialGradient>
    <clipPath id="senza-sacco" clipPathUnits="objectBoundingBox"><path clip-rule="evenodd" d="M0 0H1V1H0zM.04 .36L.06 .29 .14 .24 .2 .17 .32 .17 .33 .22 .27 .26 .23 .3 .22 .4 .12 .41 .05 .4z"/></clipPath>
    <clipPath id="abbaino"><path d="M-11.500 8V-4a11.500 10.500 0 0 1 23 0V8z"/></clipPath>
    </defs></svg>` + strati.map(([p, c]) => `<svg ${vista} data-p="${p}">${c}</svg>`).join('');
}

function aggiornaVillaggio() {
  const max = giorniAperti();
  document.querySelectorAll('.fin').forEach(f => {
    const g = Number(f.dataset.g), aperta = stato.aperti.includes(g) && g <= max;
    f.classList.toggle('aperta', aperta);
    f.classList.toggle('pronta', !aperta && g <= max && !!CATALOGO.giorni[g]);
    f.setAttribute('aria-label', `Giorno ${g}, ${aperta ? 'già aperto' : g <= max ? 'da aprire' : 'ancora chiuso'}`);
  });
}

/* ---------- Cielo: segue le parti ascoltate e le scene già viste, non la data ---------- */
const ultimo = () => Math.max(0, ...stato.ascoltati);
function mettiCielo() {
  const buio = stato.scene.includes('furto') && !stato.scene.includes('ritorno');
  tempesta = stato.scene.includes('bufera') && !stato.scene.includes('ritorno') ? 1 : 0; // la luna la ferma
  const pieno = stato.scene.includes('v24'), alba = stato.scene.includes('v23');
  radice.dataset.cielo = buio ? 'buio' : pieno ? 'giorno' : alba ? 'alba' : 'luna';
  $('#luna').style.opacity = buio || pieno ? 0 : alba ? .35 : 1;
  document.querySelectorAll('.stella').forEach((s, i) => { s.style.opacity = buio && i % 11 ? 0 : 1; });
}
let caricamento = null;
const vedraPupazzi = () => ultimo() < 8 && !(stato.scene.includes('furto') && stato.scene.includes('bufera'));
function caricaPupazzi() {
  const voci = CATALOGO.pupazzi;
  if (!voci) return Promise.resolve(false);
  if (!caricamento) caricamento = Promise.all(Object.keys(PUPAZZI).map(async n => {
    const url = await prendi(voci[n], `pupazzi/${n}`), im = new Image();
    im.src = url;
    await im.decode();
    return [n, url];
  })).then(tutti => {
    for (const [n, url] of tutti) $(`#p-${n}`).setAttribute('href', url);
    $('#strati').classList.add('dipinti');
    return true;
  }).catch(() => { caricamento = null; return false; });
  return caricamento;
}
let scenaInCorso = false;
async function mostraScena() {
  if (scenaInCorso || document.visibilityState !== 'visible') return; // riparte quando si torna sull'app
  inizia();
  if (ultimo() < 8) { await mostraFurto(); await mostraBufera(); } else await mostraRitorno();
  mettiCielo();
  mostraVita();
  finisce();
}
async function mostraFurto() {
  const u = ultimo();
  if (u < 1 || u > 7 || stato.scene.includes('furto')) return;
  scenaInCorso = true; diario('scena furto');
  try { if (!CALMO) await Promise.race([furto(await Promise.race([caricaPupazzi(), attendi(4000)]) === true), attendi(45000)]); } catch (e) { /* l'animazione non deve bloccare il calendario */ }
  segna('scene', 'furto');
  finisciScena();
}
async function mostraBufera() {
  if (ultimo() !== 7 || !stato.scene.includes('furto') || stato.scene.includes('bufera')) return;
  scenaInCorso = true; diario('scena bufera');
  try { if (!CALMO) await Promise.race([bufera(await Promise.race([caricaPupazzi(), attendi(4000)]) === true), attendi(45000)]); } catch (e) { /* l'animazione non deve bloccare il calendario */ }
  segna('scene', 'bufera');
  finisciScena();
}
async function mostraRitorno() {
  if (ultimo() < 8 || !stato.scene.includes('furto') || stato.scene.includes('ritorno')) return;
  scenaInCorso = true; diario('scena ritorno');
  try { if (!CALMO) await Promise.race([ritorno(), attendi(45000)]); } catch (e) { /* l'animazione non deve bloccare il calendario */ }
  segna('scene', 'ritorno');
  finisciScena();
}
function finisciScena() {
  mettiCielo();
  // figure di nuovo fuori scena, luna al suo posto (invisibile finché il cielo è buio) e dietro le colline
  $('#strati svg[data-p="5"]').before($('#luna').closest('svg'));
  $('#strati').append($('#diavolo-neve').closest('svg'));
  $('.vita[data-v="3"]').style.opacity = '';
  const posti = { diavolo: 'translate(520px,230px)', strega: 'translate(-90px,250px)', luna: 'translate(292px,172px)', 'diavolo-neve': 'translate(-200px,300px)' };
  for (const id in posti) $('#' + id).style.transform = posti[id];
  $('#borsa').style.opacity = 0;
  $('#diavolo').classList.remove('scappa');
  scenaInCorso = false;
}
// Le piccole cose: ognuna arriva una volta sola, poi resta e ogni tanto si muove
const daMostrare = () => Object.keys(VITA).map(Number).filter(g => stato.ascoltati.includes(g) && !stato.scene.includes('v' + g));
const tenuti = new Set(); // sacchi che restano in vista finché qualcuno non li porta via
function mettiVita() {
  const attesa = daMostrare();
  document.querySelectorAll('.vita').forEach(v => {
    const g = Number(v.dataset.v);
    v.classList.toggle('presente', stato.ascoltati.includes(g) && ultimo() <= VITA[g] && !attesa.includes(g) || (g === 10 && tenuti.has('gruppo')));
  });
  for (const k in SACCHI_VIA) document.querySelectorAll('.sacco.' + k).forEach(e => { e.style.display = ultimo() >= SACCHI_VIA[k] && !tenuti.has(k) ? 'none' : ''; });
}
const timerVita = new Map();
function anima(v, classe, durata) {
  v.classList.remove('arriva', 'gesto'); void v.getBoundingClientRect(); v.classList.add(classe);
  clearTimeout(timerVita.get(v)); timerVita.set(v, setTimeout(() => v.classList.remove(classe), durata));
}
function mostraVita() {
  const nuove = daMostrare();
  nuove.forEach(g => segna('scene', 'v' + g));
  mettiVita();
  const m = nuove.length ? Math.max(...nuove) : 0;
  if (m && !CALMO) {
    document.querySelectorAll(`.vita.presente[data-v="${m}"]`).forEach(v => anima(v, 'arriva', DURATA[m] || 5200));
    const r = RUBA[m]; // il sacco resta finché non lo portano via
    if (r) {
      const chi = r[1] || 'gruppo';
      tenuti.add(chi); mettiVita();
      setTimeout(() => { tenuti.delete(chi); mettiVita(); }, r[0]);
    }
    if (m === 16) { const k = $('.casa[data-casa="16"]'); if (k) { k.classList.add('scossa'); setTimeout(() => k.classList.remove('scossa'), 3000); } }
  }
  mettiCielo();
}
const DURATA = { 9: 9000, 11: 9000, 12: 7800, 13: 2400, 14: 7800, 15: 7800, 17: 7800, 18: 8000, 19: 3600, 20: 7000, 21: 6200, 23: 6000, 24: 6000 };
const RUBA = { 12: [2500, 's3'], 15: [3800, 's2'], 17: [4300, null] }; // [quando, quale sacco]
let giroVita = 0;
setInterval(() => { // un solo movimento alla volta, e solo se il villaggio è in vista
  if (CALMO || stanzaAperta || scenaInCorso || document.visibilityState !== 'visible' || $('.vita.arriva')) return;
  const tutte = document.querySelectorAll('.vita.presente:not(.fermo)');
  if (tutte.length) anima(tutte[giroVita++ % tutte.length], 'gesto', 6200);
}, 6800);
const muovi = (el, passi, ms, easing = 'ease-in-out') => {
  el.style.transform = passi[passi.length - 1]; // niente fill: finita l'animazione vale lo stile
  const a = el.animate(passi.map(p => ({ transform: p })), { duration: ms, easing });
  return Promise.race([a.finished, attendi(ms + 1500)]);
};
const t = (x, y, s = 1, r = 0) => `translate(${x}px,${y}px) rotate(${r}deg) scale(${s})`;
async function furto(dipinti) {
  const d = $('#diavolo'), l = $('#luna'), borsa = dipinti ? [30, 22] : [-1, 19];
  if (!dipinti) $('#strati').classList.remove('dipinti'); // se arrivano in ritardo non cambiano a metà scena
  $('#borsa').setAttribute('cx', borsa[0]); $('#borsa').setAttribute('cy', borsa[1]);
  await attendi(900);
  // la strega raccoglie le stelle
  document.querySelectorAll('.stella').forEach((s, i) => {
    if (!(i % 11)) return;
    // visibile solo finché dura l'animazione: alla fine vale lo stile, e non c'è nulla da annullare
    s.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 350, delay: 500 + Number(s.dataset.x) * 7, fill: 'backwards' });
    s.style.opacity = 0;
  });
  const strega = muovi($('#strega'), [t(-90, 270), t(110, 212, 1, -8), t(250, 90, 1, 4), t(490, 50, 1, -6)], 4200, 'linear');
  await attendi(2900);
  // il diavolo si avvicina, si scotta, riprova
  await muovi(d, [t(520, 262), t(440, 250, 1, -3), t(400, 236, 1, 3), t(358, 228)], 2100);
  await muovi(d, [t(358, 228), t(344, 222)], 350);
  if (navigator.vibrate) navigator.vibrate(30);
  await muovi(d, [t(344, 222), t(388, 212, 1, 14), t(382, 222, 1, -7), t(384, 218, 1, 7)], 700, 'ease-out');
  await attendi(300);
  await muovi(d, [t(384, 218), t(332, 222)], 500, 'ease-in');
  await muovi(l, [t(292, 172), t(276, 198, .42)], 450);
  if (navigator.vibrate) navigator.vibrate([20, 60, 20]);
  // se la passa da una mano all'altra
  await muovi(l, [t(276, 198, .42), t(268, 146, .42), t(280, 204, .42), t(264, 140, .42), t(274, 196, .42), t(270, 150, .42), t(278, 202, .42)], 2200);
  radice.dataset.cielo = 'buio';
  l.style.opacity = 0;
  l.animate([{ opacity: 1 }, { opacity: 1, offset: .7 }, { opacity: 0 }], { duration: 750 });
  $('#borsa').style.opacity = 1;
  $('#borsa').animate([{ opacity: 0 }, { opacity: 1 }], { duration: 800 });
  await muovi(l, [t(278, 202, .42), t(318, 190, .3), t(332 + borsa[0], 222 + borsa[1], .08)], 750, 'ease-in');
  await attendi(500);
  d.classList.add('scappa');
  await muovi(d, [t(332, 222), t(250, 150, 1, 7), t(160, 210, 1, -7), t(50, 135, 1, 7), t(-170, 175, 1, -5)], 2500, 'ease-in');
  await strega;
}
// Il diavolo esce dal camino di Solocha, scende a balzi fino alla strada di Čub e Panas e solleva la bufera
async function bufera(dipinti) {
  const d = $('#diavolo-neve'), strato = d.closest('svg'), camino = $('.fin[data-g="8"]').parentNode.querySelector('.camino');
  const f = FILE[1], cx = f.x + 94 * f.s, cy = f.y - 92 * f.s; // bocca del camino, nello stesso strato della sua fila
  const T = (x, y, s = 1, dir = 1, r = 0, sy = 1) => `translate(${x}px,${y}px) rotate(${r}deg) scale(${dir * s},${s * sy})`;
  const spruzzo = (x, y, forza) => {
    $('#spruzzo').style.transform = `translate(${x}px,${y}px)`;
    $('#spruzzo').querySelectorAll('circle').forEach((c, i) => {
      const a = -Math.PI / 2 + (i / 8 - .5) * 2.6, r = (16 + i % 3 * 9) * forza;
      c.animate([{ transform: 'translate(0px,0px) scale(.4)', opacity: .95 }, { transform: `translate(${(Math.cos(a) * r).toFixed(1)}px,${(Math.sin(a) * r).toFixed(1)}px) scale(${1 + forza * .6})`, opacity: 0 }], { duration: 800 + i % 3 * 150, easing: 'ease-out' });
    });
  };
  let qui = { x: cx, y: cy - 66, s: .75, dir: 1 };
  const salta = async (a, h, ms, vento) => { // un balzo a parabola, poi si schiaccia sulla neve
    const b = { dir: qui.dir, ...a }, passi = [];
    for (let i = 0; i <= 10; i++) {
      const u = i / 10, m = (k) => qui[k] + (b[k] - qui[k]) * u;
      passi.push(T(m('x'), m('y') - h * 4 * u * (1 - u), m('s'), qui.dir + (b.dir - qui.dir) * u, (b.x > qui.x ? 1 : -1) * (12 - 24 * u)));
    }
    await muovi(d, passi, ms, 'linear');
    qui = b;
    if (navigator.vibrate) navigator.vibrate(25);
    spruzzo(b.x, b.y + 38 * b.s, b.s * (1 + vento));
    tempesta = Math.max(tempesta, vento);
    await muovi(d, [T(b.x, b.y, b.s, b.dir), T(b.x, b.y + 4 * b.s, b.s * 1.1, b.dir, 0, .82), T(b.x, b.y, b.s, b.dir)], 260, 'ease-out');
  };
  await attendi(900);
  if (!dipinti) { tempesta = 1; await attendi(2500); return; } // senza figure, solo la bufera
  camino.closest('svg').before(strato); // esce da dietro il camino
  const c0 = 'rotate(0deg) scale(1,1)';
  d.style.transform = T(cx, cy + 32, .12);
  await muovi(camino, [c0, 'rotate(-6deg) scale(1.08,1)', 'rotate(6deg) scale(1.15,.97)', 'rotate(-5deg) scale(1.25,.94)', 'rotate(0deg) scale(1.3,.9)'], 900);
  if (navigator.vibrate) navigator.vibrate([30, 40, 50]);
  muovi(camino, ['rotate(0deg) scale(1.3,.9)', 'rotate(0deg) scale(.85,1.25)', 'rotate(0deg) scale(1.1,.95)', c0], 700, 'ease-out');
  muovi(camino.querySelector('.tappo'), ['translate(0px,0px) rotate(0deg)', 'translate(-12px,-24px) rotate(-45deg)', 'translate(-6px,-10px) rotate(-15deg)', 'translate(0px,0px) rotate(0deg)'], 1000);
  // stretto e allungato finché ha i piedi nel camino, poi si apre
  d.animate([{ transform: T(cx, cy + 32, .12) }, { transform: T(cx, cy - 20, .12, 1, 0, 3.8), offset: .5 }, { transform: T(qui.x, qui.y, qui.s, 1, 10) }], { duration: 650, easing: 'ease-out' });
  d.style.transform = T(qui.x, qui.y, qui.s, 1, 10);
  await attendi(650);
  $('#strati').append(strato); // fuori dal camino passa davanti a tutto
  await salta({ x: 201, y: 387, s: .8 }, 40, 650, .2); // tetto della 23
  await salta({ x: 272, y: 470, s: .85 }, 45, 650, .4); // tetto della 22
  await salta({ x: 338, y: 556, s: .9 }, 45, 650, .6); // tetto della 9 e 18
  await salta({ x: 200, y: 742, s: 1, dir: -1 }, 120, 950, .8); // giù sulla strada, e si gira
  const compari = $('.vita.presente[data-v="3"]');
  if (compari) anima(compari, 'gesto', 3600);
  await salta({ x: 128, y: 744, s: 1, dir: -1 }, 30, 420, .9); // taglia la strada a Čub e Panas
  await salta({ x: 52, y: 746, s: 1, dir: -1 }, 30, 420, 1);
  if (compari) { // spariscono nella bufera
    compari.style.opacity = 0;
    compari.animate([{ opacity: 1 }, { opacity: 1, offset: .3 }, { opacity: 0 }], { duration: 2600 });
  }
  await attendi(500);
  // torna a tuffarsi nel camino
  await salta({ x: cx, y: cy - 66, s: .7, dir: 1 }, 150, 1200, 1);
  camino.closest('svg').before(strato);
  await muovi(d, [T(cx, cy - 66, .7), T(cx, cy - 20, .12, 1, 0, 3.8), T(cx, cy + 32, .12, 1, 0, 3.8)], 450, 'ease-in');
  muovi(camino, [c0, 'rotate(0deg) scale(1.25,.9)', 'rotate(0deg) scale(.95,1.08)', c0], 600, 'ease-out');
  await attendi(2600);
}
// La luna scappa dal camino di Solocha (qui la casa della finestra 8) e risale in cielo
async function ritorno() {
  const l = $('#luna'), camino = $('.fin[data-g="8"]').parentNode.querySelector('.camino');
  await attendi(900);
  camino.closest('svg').before(l.closest('svg')); // davanti alle case lontane, dietro il camino
  // la bocca del camino si misura sullo schermo: gli strati si spostano con l'inclinazione
  l.style.transform = t(0, 0);
  const c = camino.getBoundingClientRect(), d = l.children[1].getBoundingClientRect(), k = d.width / 86;
  const x = (c.x + c.width / 2 - d.x - d.width / 2) / k, y = (c.y - d.y - d.height / 2) / k;
  // il camino s'illumina e trema
  l.style.opacity = 1;
  l.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 900 });
  $('#bagliore').animate([0, .5, .2, .7, .3, .9, .5, 1, 1, 0].map(o => ({ opacity: o })), { duration: 3000 });
  muovi(l, [t(x, y + 20, .12), t(x, y + 12, .12)], 1700);
  const c0 = 'rotate(0deg) scale(1,1)';
  await muovi(camino, [c0, 'rotate(-5deg) scale(1.05,1)', 'rotate(5deg) scale(1.1,1)', 'rotate(-6deg) scale(1.15,1)', 'rotate(6deg) scale(1.2,.97)', 'rotate(-5deg) scale(1.25,.95)', 'rotate(0deg) scale(1.35,.9)'], 1700);
  // passa a fatica, poi salta fuori
  await muovi(l, [t(x, y + 12, '.12,.12'), t(x, y + 3, '.11,.2')], 450, 'ease-in');
  if (navigator.vibrate) navigator.vibrate([30, 40, 60]);
  muovi(camino, ['rotate(0deg) scale(1.35,.9)', 'rotate(0deg) scale(.85,1.25)', 'rotate(0deg) scale(1.12,.94)', c0], 800, 'ease-out');
  muovi(camino.querySelector('.tappo'), ['translate(0px,0px) rotate(0deg)', 'translate(13px,-26px) rotate(50deg)', 'translate(9px,-12px) rotate(20deg)', 'translate(0px,0px) rotate(0deg)'], 1100);
  await muovi(l, [t(x, y + 3, '.11,.2'), t(x, y - 40, '.4,.48'), t(x, y - 34, '.4,.36'), t(x, y - 36, .38)], 800, 'ease-out');
  await attendi(350);
  // sale piano lungo una curva, e tutto si rischiara
  const salita = [];
  for (let i = 0; i <= 16; i++) {
    const u = i / 16, v = 1 - u;
    salita.push(t(v * v * x + 2 * v * u * x + u * u * 292, v * v * (y - 36) + 2 * v * u * 195 + u * u * 172, .38 + .62 * u));
  }
  const su = muovi(l, salita, 4800);
  await attendi(1500);
  radice.dataset.cielo = 'luna';
  tempesta = 0; // «la bufera, come se non ci fosse mai stata»
  document.querySelectorAll('.stella').forEach((s, i) => {
    if (!(i % 11)) return;
    s.style.opacity = 1;
    s.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 500, delay: 300 + Number(s.dataset.x) * 7, fill: 'backwards' });
  });
  await attendi(500);
  // la neve si copre di stelle di cristallo
  const brilla = [...document.querySelectorAll('.cristallo')].map((s, i) => s.animate(
    [{ opacity: 0, transform: 'scale(.1) rotate(0deg)' }, { opacity: 1, transform: 'scale(1) rotate(45deg)' }, { opacity: 0, transform: 'scale(.1) rotate(90deg)' }],
    { duration: 1300, delay: i * 60 + i % 3 * 300, iterations: 2 }).finished);
  await su;
  await Promise.race([Promise.all(brilla), attendi(6000)]);
}

/* ---------- Profondità e neve ---------- */
let vento = 0, ventoVerso = 0; // da -1.3 (sinistra) a 1.3 (destra), segue la gravità
let tempesta = 0; // 0 neve tranquilla, 1 bufera
function profondita() {
  if (CALMO) return;
  const strati = [...document.querySelectorAll('#strati svg[data-p]')];
  let mx = 0, my = 0, x = 0, y = 0, base = null, attivo = false;
  const passo = () => {
    x += (mx - x) * .08; y += (my - y) * .08;
    for (const s of strati) s.style.transform = `translate3d(${(x * s.dataset.p * .75).toFixed(2)}px,${(y * s.dataset.p * .3).toFixed(2)}px,0)`;
    attivo = Math.abs(mx - x) + Math.abs(my - y) > .004 && !stanzaAperta;
    if (attivo) requestAnimationFrame(passo);
  };
  const vai = (a, b) => {
    mx = Math.max(-1, Math.min(1, a)); my = Math.max(-1, Math.min(1, b));
    if (!attivo && !stanzaAperta) { attivo = true; requestAnimationFrame(passo); }
  };
  addEventListener('deviceorientation', e => {
    if (e.gamma === null || e.beta === null) return;
    // direzione della gravità sullo schermo: stabile anche con il telefono in verticale, dove gamma da solo salta
    const rad = Math.PI / 180, lato = Math.cos(e.beta * rad) * Math.sin(e.gamma * rad), alto = Math.sin(e.beta * rad);
    ventoVerso = Math.max(-1.3, Math.min(1.3, lato * 2.4));
    if (!base) base = { lato, alto };
    base.lato += (lato - base.lato) * .0015; base.alto += (alto - base.alto) * .0015; // si adatta piano a come si tiene il telefono
    vai((lato - base.lato) * 2.8, (alto - base.alto) * 2.8);
  });
  addEventListener('pointermove', e => { if (e.pointerType === 'mouse') vai(e.clientX / innerWidth * 2 - 1, e.clientY / innerHeight * 2 - 1); });
}
function nevica() {
  const c = $('#neve'), k = c.getContext('2d');
  let w, h, prima = 0;
  const fiocchi = Array.from({ length: CALMO ? 0 : 200 }, () => ({ x: Math.random(), y: Math.random(), r: .7 + Math.random() * 2, f: Math.random() * 6 }));
  let forza = 0;
  const misura = () => { w = c.width = c.clientWidth; h = c.height = c.clientHeight; };
  new ResizeObserver(misura).observe(c); misura();
  const giro = ora => {
    requestAnimationFrame(giro);
    if (stanzaAperta || ora - prima < 30) return;
    const dt = Math.min(60, ora - prima) / 1000; prima = ora;
    vento += (ventoVerso - vento) * .07;
    forza += (tempesta - forza) * .025;
    const raffica = forza * (1.7 * Math.sin(ora / 1700) + .8 * Math.sin(ora / 610)); // avanti e indietro, come una rete
    k.clearRect(0, 0, w, h);
    if (forza > .01) { k.globalAlpha = .14 * forza; k.fillStyle = '#dfe7ff'; k.fillRect(0, 0, w, h); }
    k.fillStyle = '#f4f8ff'; k.globalAlpha = .8; k.beginPath();
    for (const p of fiocchi.slice(0, 60 + Math.round(140 * forza))) {
      p.y += p.r * .024 * dt * (1 + 1.4 * forza); p.x += Math.sin(ora / 1900 + p.f) * .012 * dt + (vento + raffica) * p.r * .06 * dt;
      if (p.y > 1.01) { p.y = -.01; p.x = Math.random(); }
      if (p.x > 1.02) p.x = -.02; else if (p.x < -.02) p.x = 1.02;
      k.moveTo(p.x * w + p.r, p.y * h); k.arc(p.x * w, p.y * h, p.r, 0, 7);
    }
    k.fill();
  };
  if (fiocchi.length) requestAnimationFrame(giro);
}

/* ---------- Chiave e contenuti cifrati ---------- */
let chiave = null;
function archivio(modo, fai) {
  return new Promise((ok, no) => {
    const r = indexedDB.open('avvento26', 1);
    r.onupgradeneeded = () => r.result.createObjectStore('kv');
    r.onerror = () => no(r.error);
    r.onsuccess = () => {
      const q = fai(r.result.transaction('kv', modo).objectStore('kv'));
      q.onsuccess = () => { ok(q.result); r.result.close(); };
      q.onerror = () => { no(q.error); r.result.close(); };
    };
  });
}
const daBase64 = t => Uint8Array.from(atob(t.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
function decifra(k, dati, etichetta) {
  return crypto.subtle.decrypt({ name: 'AES-GCM', iv: dati.subarray(0, 12), additionalData: new TextEncoder().encode(etichetta) }, k, dati.subarray(12));
}
async function valida(k) {
  try { await decifra(k, daBase64(CATALOGO.prova), 'prova'); return true; } catch (e) { return false; }
}
// Una chiave sbagliata non sostituisce mai quella giusta già salvata.
async function usaTesto(testo) {
  const m = /(?:^|[#&])k=([\w-]{43})(?:$|&)/.exec(testo.trim());
  if (!m) return false;
  try {
    const k = await crypto.subtle.importKey('raw', daBase64(m[1]), 'AES-GCM', false, ['decrypt']);
    if (!(await valida(k))) return false;
    chiave = k;
    await archivio('readwrite', s => s.put(k, 'chiave')).catch(() => {});
    return true;
  } catch (e) { return false; }
}
async function trovaChiave() {
  if (ANTEPRIMA || await usaTesto(location.hash)) return true;
  const k = await archivio('readonly', s => s.get('chiave')).catch(() => null);
  if (k && await valida(k)) { chiave = k; return true; }
  return false;
}

async function prendi(voce, etichetta, progresso) {
  if (ANTEPRIMA) return voce.f;
  const url = new URL('contenuti/' + voce.f, location.href.split('#')[0]).href;
  const cache = await caches.open('avvento26-contenuti').catch(() => null);
  for (let giro = 0; giro < 2; giro++) {
    const copia = cache && await cache.match(url);
    try {
      const dati = copia ? new Uint8Array(await copia.arrayBuffer()) : await scarica(url, voce.n, progresso);
      const chiaro = await decifra(chiave, dati, etichetta);
      if (cache && !copia) await cache.put(url, new Response(dati)).catch(() => {});
      return URL.createObjectURL(new Blob([chiaro], { type: voce.t }));
    } catch (e) {
      if (!copia) throw e;
      await cache.delete(url); // copia rovinata: si riscarica
    }
  }
}
async function scarica(url, totale, progresso) {
  const r = await fetch(url);
  if (!r.ok) throw new Error('HTTP ' + r.status);
  const dati = new Uint8Array(totale), lettore = r.body.getReader();
  let n = 0;
  for (;;) {
    const { done, value } = await lettore.read();
    if (done) break;
    dati.set(value, n); n += value.length;
    if (progresso) progresso(n / totale);
  }
  if (n !== totale) throw new Error('file incompleto');
  return dati;
}
async function pulisci() {
  const cache = await caches.open('avvento26-contenuti');
  const buoni = [...Object.values(CATALOGO.giorni), CATALOGO.pupazzi || {}].flatMap(g => Object.values(g).map(v => v.f));
  for (const r of await cache.keys()) if (!buoni.some(f => r.url.endsWith('/' + f))) await cache.delete(r);
}
async function anticipa() { // scarica in anticipo la finestra di oggi
  const g = giorniAperti(), voci = CATALOGO.giorni[g];
  if (ANTEPRIMA || !voci || stato.aperti.includes(g) || (navigator.connection && navigator.connection.saveData)) return;
  for (const tipo of ['img', 'audio']) if (voci[tipo]) URL.revokeObjectURL(await prendi(voci[tipo], `${g}/${tipo}`));
}

/* ---------- Finestra del giorno ---------- */
const voce = $('#voce'), stanza = $('#stanza'), brina = $('#brina');
let stanzaAperta = false, giorno = 0, turno = 0, urlAttivi = [], finito = false, pulito = true;
const ms = t => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`;

let timerMessaggio;
function messaggio(t) {
  const m = $('#messaggio');
  m.textContent = t; m.classList.add('vedi');
  clearTimeout(timerMessaggio); timerMessaggio = setTimeout(() => m.classList.remove('vedi'), 2800);
}
async function tocca(f) {
  const g = Number(f.dataset.g);
  if (scenaInCorso || stanzaAperta) return;
  if (g > giorniAperti() || !CATALOGO.giorni[g]) {
    f.classList.remove('trema'); void f.getBoundingClientRect(); f.classList.add('trema');
    messaggio(g > giorniAperti() ? `Questa finestra si apre il ${g} dicembre` : 'Questa finestra è quasi pronta: riprova tra poco');
    return;
  }
  diario(`tocco giorno ${g}`);
  inizia();
  stanzaAperta = true; giorno = g; finito = false;
  if (vedraPupazzi()) caricaPupazzi(); // se prima non c'era rete, riprova
  const r = f.getBoundingClientRect(), x = r.x + r.width / 2, y = r.y + r.height / 2, v = $('#villaggio'), rv = v.getBoundingClientRect();
  history.pushState({ giorno: g }, '');
  prepara(g);
  v.style.transformOrigin = `${x - rv.x}px ${y - rv.y}px`;
  if (!CALMO) v.classList.add('entra-zoom');
  stanza.hidden = false;
  // a stanza aperta il villaggio non si vede: si toglie dal disegno, così libera la memoria video
  clearTimeout(timerVilla); timerVilla = setTimeout(() => { if (stanzaAperta) v.style.visibility = 'hidden'; }, CALMO ? 150 : 1300);
  preparaBrina();
  if (!CALMO) stanza.animate([{ clipPath: `circle(0px at ${x}px ${y}px)` }, { clipPath: `circle(150vmax at ${x}px ${y}px)` }], { duration: 1000, easing: 'cubic-bezier(.6,0,.3,1)' });
  $('#chiudi').focus({ preventScroll: true });
  finisce();
}
let timerVilla;
function prepara(g) {
  const nuova = !stato.aperti.includes(g) || /[#&]brina(&|$)/.test(location.hash); // &brina nel link: per provare la brina su una finestra già aperta
  pulito = !nuova;
  $('#nome-giorno').textContent = `Giorno ${g}`;
  $('#figura').hidden = true;
  $('#barra').value = 0; $('#ora').textContent = $('#totale').textContent = '0:00';
  brina.hidden = !nuova; brina.classList.remove('sciolta');
  $('#invito').hidden = !nuova; $('#invito').classList.remove('via');
  $('#sciogli').hidden = !nuova; $('#comandi').hidden = nuova;
  carica(g);
}
async function carica(g) {
  const io = ++turno, voci = CATALOGO.giorni[g];
  copertina = [];
  $('#suona').disabled = true; $('#riprova').hidden = true; $('#avviso').textContent = 'Preparo il racconto…';
  const tieni = u => { if (io === turno) { urlAttivi.push(u); return true; } URL.revokeObjectURL(u); return false; };
  const figura = async () => {
    if (!voci.img) return;
    const u = await prendi(voci.img, `${g}/img`);
    if (!tieni(u)) return;
    $('#figura').src = u;
    await $('#figura').decode().catch(() => {});
    if (io === turno) { $('#figura').hidden = false; schermata(u, voci.img.t); }
  };
  const audio = async () => {
    const u = await prendi(voci.audio, `${g}/audio`, p => { if (io === turno) $('#avviso').textContent = `Preparo il racconto… ${Math.round(p * 100)}%`; });
    if (!tieni(u)) return;
    voce.src = u;
    $('#suona').disabled = false; $('#avviso').textContent = '';
    schermata();
    if (daSuonare) avvia();
  };
  const esiti = await Promise.allSettled([figura(), audio()]);
  if (io === turno && esiti.some(e => e.status === 'rejected')) {
    $('#avviso').textContent = navigator.onLine ? 'Non riesco a scaricare questa finestra.' : 'Sei senza connessione.';
    $('#riprova').hidden = false;
  }
}
let copertina = [];
function schermata(u, t) { // comandi nella schermata di blocco
  if (!('mediaSession' in navigator)) return;
  if (u) copertina = [{ src: u, type: t }];
  try { navigator.mediaSession.metadata = new MediaMetadata({ title: `Giorno ${giorno}`, artist: 'La notte prima di Natale', artwork: copertina }); } catch (e) { /* facoltativo */ }
}

let daSuonare = false;
function avvia() {
  daSuonare = false;
  voce.play().catch(() => { $('#avviso').textContent = 'Tocca il pulsante per ascoltare.'; });
}
const sposta = s => { if (voce.duration) voce.currentTime = Math.max(0, Math.min(voce.duration, voce.currentTime + s)); };
function ricorda() {
  if (!giorno || !voce.duration) return;
  stato.pos[giorno] = voce.ended || voce.currentTime > voce.duration - 8 ? 0 : Math.floor(voce.currentTime);
  salva();
}
voce.addEventListener('loadedmetadata', () => {
  $('#totale').textContent = ms(voce.duration);
  const p = stato.pos[giorno] || 0;
  if (p && p < voce.duration) voce.currentTime = p;
});
let ultimoSalvataggio = 0;
voce.addEventListener('timeupdate', () => {
  if (!voce.duration) return;
  $('#ora').textContent = ms(voce.currentTime);
  $('#barra').value = voce.currentTime / voce.duration * 1000;
  if (voce.currentTime > voce.duration - 8) segna('ascoltati', giorno);
  if (Date.now() - ultimoSalvataggio > 5000) { ultimoSalvataggio = Date.now(); ricorda(); }
});
const tasto = () => {
  const on = !voce.paused && !voce.ended;
  stanza.classList.toggle('suona', on);
  $('#suona').setAttribute('aria-label', on ? 'Pausa' : 'Ascolta');
};
for (const e of ['play', 'pause', 'ended']) voce.addEventListener(e, tasto);
for (const e of ['play', 'pause', 'ended', 'error', 'waiting', 'stalled', 'loadedmetadata']) voce.addEventListener(e, () => diario(`audio ${e}${e === 'error' && voce.error ? ' codice ' + voce.error.code : ''}`));
voce.addEventListener('pause', ricorda);
voce.addEventListener('ended', () => { segna('ascoltati', giorno); ricorda(); finito = true; setTimeout(esciSeFinito, 1800); });
function esciSeFinito() {
  if (finito && stanzaAperta && voce.ended && document.visibilityState === 'visible') { finito = false; history.back(); }
}
$('#suona').addEventListener('click', () => (voce.paused ? avvia() : voce.pause()));
$('#indietro').addEventListener('click', () => sposta(-15));
$('#avanti').addEventListener('click', () => sposta(15));
$('#barra').addEventListener('input', e => { if (voce.duration) voce.currentTime = e.target.value / 1000 * voce.duration; });
$('#riprova').addEventListener('click', () => carica(giorno));
$('#chiudi').addEventListener('click', () => history.back());
if ('mediaSession' in navigator) {
  const azioni = { play: avvia, pause: () => voce.pause(), seekbackward: () => sposta(-15), seekforward: () => sposta(15) };
  for (const a in azioni) try { navigator.mediaSession.setActionHandler(a, azioni[a]); } catch (e) { /* non supportata */ }
}
// Il tasto Indietro di Android riporta al villaggio, senza chiudere l'app.
addEventListener('popstate', async () => {
  diario('popstate');
  if (!stanzaAperta) return;
  voce.pause(); ricorda();
  turno++; daSuonare = false;
  if ('mediaSession' in navigator) navigator.mediaSession.metadata = null;
  voce.removeAttribute('src'); voce.load();
  urlAttivi.forEach(u => URL.revokeObjectURL(u)); urlAttivi = [];
  stanza.hidden = true;
  inizia();
  clearTimeout(timerVilla); $('#villaggio').style.visibility = '';
  $('#villaggio').classList.remove('entra-zoom');
  stanzaAperta = false; giorno = 0;
  aggiornaVillaggio();
  await mostraScena();
  finisce();
  if (window.calendarioLibero) window.calendarioLibero();
});

/* ---------- Brina da togliere con il dito ---------- */
let pulisciBrina = () => {};
function preparaBrina() {
  if (pulito) return;
  const k = brina.getContext('2d'), w = brina.clientWidth, h = brina.clientHeight, dpr = Math.min(2, devicePixelRatio || 1);
  brina.width = w * dpr; brina.height = h * dpr; k.scale(dpr, dpr);
  const fondo = k.createLinearGradient(0, 0, w, h);
  fondo.addColorStop(0, '#e9f3ff'); fondo.addColorStop(.5, '#c3d8f5'); fondo.addColorStop(1, '#eef6ff');
  k.fillStyle = fondo; k.fillRect(0, 0, w, h);
  k.strokeStyle = '#fff'; k.lineCap = 'round';
  const ramo = (x, y, a, l, n) => {
    const x2 = x + Math.cos(a) * l, y2 = y + Math.sin(a) * l;
    k.lineWidth = n * .55; k.globalAlpha = .35 + n * .12;
    k.beginPath(); k.moveTo(x, y); k.lineTo(x2, y2); k.stroke();
    if (n < 2) return;
    for (let i = 1; i <= 4; i++) for (const v of [-1, 1]) ramo(x + (x2 - x) * i / 4, y + (y2 - y) * i / 4, a + v * 1.05, l * (.42 - i * .05), n - 1);
  };
  for (let i = 0; i < 26; i++) {
    const t = i / 26 * Math.PI * 2 + Math.random() * .2;
    ramo(w / 2 + Math.cos(t) * w * .56, h / 2 + Math.sin(t) * h * .56, t + Math.PI + (Math.random() - .5) * .7, w * (.2 + Math.random() * .22), 4);
  }
  k.globalAlpha = 1; k.globalCompositeOperation = 'destination-out';
  const R = w * .1, NX = 15, NY = 20, celle = new Set();
  let ultimoP = null, strada = 0;
  const punto = e => { const r = brina.getBoundingClientRect(); return { x: e.clientX - r.x, y: e.clientY - r.y }; };
  const strofina = e => {
    const p = punto(e), da = ultimoP || p, dist = Math.hypot(p.x - da.x, p.y - da.y), n = Math.max(1, Math.ceil(dist / (R * .3)));
    for (let i = 0; i <= n; i++) {
      const x = da.x + (p.x - da.x) * i / n, y = da.y + (p.y - da.y) * i / n, g = k.createRadialGradient(x, y, R * .45, x, y, R);
      g.addColorStop(0, '#000'); g.addColorStop(1, 'transparent');
      k.fillStyle = g; k.beginPath(); k.arc(x, y, R, 0, 7); k.fill();
      for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) {
        const cx = Math.floor(x / w * NX) + a, cy = Math.floor(y / h * NY) + b;
        if (cx >= 0 && cy >= 0 && cx < NX && cy < NY) celle.add(cy * NX + cx);
      }
    }
    ultimoP = p; strada += dist;
    if (strada > 70) { strada = 0; if (navigator.vibrate) navigator.vibrate(6); }
    $('#invito').classList.add('via');
  };
  brina.onpointerdown = e => { if (pulito) return; brina.setPointerCapture(e.pointerId); ultimoP = null; strofina(e); };
  brina.onpointermove = e => { if (!pulito && ultimoP) strofina(e); };
  brina.onpointerup = brina.onpointercancel = () => { ultimoP = null; if (celle.size > NX * NY * .5) pulisciBrina(); };
  pulisciBrina = () => {
    if (pulito) return;
    pulito = true;
    segna('aperti', giorno);
    if (navigator.vibrate) navigator.vibrate([15, 40, 25]);
    brina.classList.add('sciolta'); $('#invito').classList.add('via');
    $('#sciogli').hidden = true; $('#comandi').hidden = false;
    if (voce.src) avvia(); else daSuonare = true;
  };
}
$('#sciogli').addEventListener('click', () => pulisciBrina());

/* ---------- Avvio ---------- */
window.calendarioOccupato = () => stanzaAperta || scenaInCorso;
function ripresa() { // a ogni ritorno sull'app: data, finestra finita, scena in sospeso
  if (document.visibilityState !== 'visible') return;
  aggiornaVillaggio();
  esciSeFinito();
  if (!stanzaAperta && (chiave || ANTEPRIMA)) { mostraScena().then(() => window.calendarioLibero && window.calendarioLibero()); anticipa().catch(() => {}); }
}
async function entra() {
  $('#soglia').hidden = true;
  aggiornaVillaggio();
  if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
  if (!ANTEPRIMA) pulisci().catch(() => {});
  // i dettagli compaiono quando si sa se ci sono le figure dipinte: niente disegno che cambia sotto gli occhi
  await Promise.race([caricaPupazzi(), attendi(4000)]);
  $('#strati').classList.remove('attesa');
  ripresa();
}
let invitoInstalla = null;
addEventListener('beforeinstallprompt', e => { e.preventDefault(); invitoInstalla = e; $('#installa').hidden = false; });
addEventListener('appinstalled', () => { $('#installa').hidden = true; });
$('#installa').addEventListener('click', async () => {
  if (!invitoInstalla) return;
  invitoInstalla.prompt(); await invitoInstalla.userChoice;
  invitoInstalla = null; $('#installa').hidden = true;
});
$('#entra').addEventListener('click', async () => {
  if (await usaTesto($('#link').value)) { $('#link').value = ''; entra(); }
  else $('#errore-link').textContent = 'Questo link non apre il calendario. Controlla di averlo copiato tutto.';
});

if (history.state && history.state.giorno) history.replaceState(null, '');
disegna();
$('#strati').classList.add('attesa');
mettiCielo();
mettiVita();
aggiornaVillaggio();
$('#strati').addEventListener('click', e => { const f = e.target.closest('.fin'); if (f) tocca(f); });
$('#strati').addEventListener('keydown', e => {
  const f = e.target.closest('.fin');
  if (f && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); tocca(f); }
});
profondita();
nevica();
document.addEventListener('visibilitychange', () => diario(`visibilita ${document.visibilityState}`));
document.addEventListener('visibilitychange', ripresa);
addEventListener('pageshow', ripresa);
addEventListener('pagehide', ricorda);
addEventListener('pagehide', () => diario('pagehide'));
addEventListener('pagehide', () => { clearTimeout(timerMarca); try { localStorage.removeItem(MARCA); } catch (e) { /* ok */ } }); // chiusura o ricarica normale: non è un blocco
setInterval(aggiornaVillaggio, 30000);
addEventListener('hashchange', async () => { if (!chiave && await usaTesto(location.hash)) entra(); });
trovaChiave().then(ok => { if (ok) entra(); else $('#soglia').hidden = false; });
})();
