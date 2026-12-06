
// =====================================================================
//  PEÇAS — personagens e objetos usados em várias cenas (coordenadas do mundo 1920x1080)
// =====================================================================
const COR = {
  pele: PAL.skin2, cabelo: '#2b1d16', vestido: PAL.teal, bengala: '#fbfbf7', ponta: '#d8433c',
  lente: '#17141a', onibus: '#f3efe6', faixa: PAL.blue, faixa2: PAL.teal, vidro: '#bfe0ee', pneu: '#2e2a30',
  ceu: '#9fd3ea', calcada: '#d9d2c4', rua: '#55505a', mar: '#5fb7c9', placa: '#1f5e45',
};

// ---- a passageira: óculos escuros e bengala branca, sempre. pose: 'bengala' | 'celular' | 'sobe'
function passageira(x, yPe, s, o = {}) {
  const k = o.key ?? 'pas', pose = o.pose ?? 'bengala';
  const y = yPe - 530 * s;                       // topo do vestido (person() desenha o busto a partir daqui)
  const vira = o.vira ?? 0;                       // a cabeça vira para o som (-1..1)
  // pernas e sapatos
  for (const d of [-1, 1]) {
    const dx = pose === 'sobe' && d > 0 ? 30 * s : 0, dy = pose === 'sobe' && d > 0 ? -70 * s : 0;
    cut(capsulePts(x + d * 48 * s, y + 300 * s, x + d * 52 * s + dx, yPe - 18 * s + dy, 44 * s, 6), COR.pele, { key: k + 'pn' + d, sb: 5 });
    cut(ellipsePts(x + d * 58 * s + dx + 10 * s, yPe - 10 * s + dy, 34 * s, 15 * s, 0, 16), PAL.charcoal, { key: k + 'sp' + d, sb: 4 });
  }
  // cabelo comprido, atrás da cabeça
  cut(rect(x - 92 * s + vira * 10 * s, y - 205 * s, 184 * s, 250 * s, 70 * s), COR.cabelo, { key: k + 'cc', sb: 6 });
  person(x + vira * 12 * s, y, s, { key: k, skin: COR.pele, hair: COR.cabelo, shirt: COR.vestido, mood: o.mood ?? 'smile',
    shirtPat: pat.dots('rgba(255,255,255,0.35)', 5 * s, 34 * s) });
  // óculos escuros: lentes cheias por cima dos olhos
  const gx = x + vira * 12 * s, gy = y - 120 * s;
  ink([[gx - 74 * s, gy - 4 * s], [gx + 74 * s, gy - 4 * s]], { w: 6 * s, color: COR.lente, key: k + 'haste', amt: 0.2 });
  for (const d of [-1, 1]) {
    cut(rect(gx + d * 22 * s - 24 * s, gy - 18 * s, 48 * s, 36 * s, 14 * s), COR.lente, { key: k + 'lente' + d, sb: 3, sy: 2, tear: 0.5 });
    ctx.fillStyle = 'rgba(255,255,255,0.45)'; ctx.beginPath(); ctx.ellipse(gx + d * 22 * s - 9 * s, gy - 7 * s, 7 * s, 4 * s, -0.5, 0, TAU); ctx.fill();
  }
  // braços, bengala e celular
  const ombro = (d) => [x + d * 96 * s, y + 40 * s];
  const braco = (d, mao) => {
    cut(capsulePts(...ombro(d), mao[0], mao[1], 52 * s, 6), COR.vestido, { key: k + 'br' + d, sb: 6 });
    cut(ellipsePts(mao[0], mao[1], 25 * s, 22 * s, 0, 16), COR.pele, { key: k + 'mao' + d, sb: 4 });
  };
  const bengala = (mao, ponta) => {
    const P = [mao, ponta];
    ink(P, { w: 12 * s, color: COR.bengala, key: k + 'bg', amt: 0.3 });
    const a = [lerp(mao[0], ponta[0], 0.72), lerp(mao[1], ponta[1], 0.72)], b = [lerp(mao[0], ponta[0], 0.8), lerp(mao[1], ponta[1], 0.8)];
    const c = [lerp(mao[0], ponta[0], 0.92), lerp(mao[1], ponta[1], 0.92)];
    ink([a, b], { w: 13 * s, color: COR.ponta, key: k + 'bgv1', amt: 0.1 });
    ink([c, ponta], { w: 13 * s, color: COR.ponta, key: k + 'bgv2', amt: 0.1 });
    ink([[mao[0] - 4 * s, mao[1] - 6 * s], [mao[0] + 4 * s, mao[1] - 34 * s]], { w: 14 * s, color: PAL.charcoal, key: k + 'cabo', amt: 0.1 });
  };
  if (pose === 'bengala') {
    const balanço = Math.sin(TT * 2.2) * 6 * s * (o.tateia ?? 0);
    const mao = [x + 175 * s, y + 255 * s];
    bengala(mao, [x + 290 * s + balanço, yPe - 4 * s]);
    braco(1, mao);
    braco(-1, [x - 150 * s, y + 280 * s]);
  } else if (pose === 'celular') {
    const mao = [x - 165 * s, y + 280 * s];
    bengala(mao, [x - 190 * s, yPe - 4 * s]);
    braco(-1, mao);
    const m2 = [x + 40 * s, y + 150 * s];
    braco(1, m2);
    celular(m2[0] - 22 * s, m2[1] - 70 * s, 62 * s, o.tela ?? 'tela-4-a-1200.png', { key: k + 'cel', rot: -0.12 });
  } else if (pose === 'sobe') {
    const mao = [x + 150 * s, y + 120 * s];
    braco(1, mao);                                // segura a barra da porta
    const m2 = [x - 160 * s, y + 270 * s];
    bengala(m2, [x - 120 * s, yPe - 4 * s]);
    braco(-1, m2);
  }
}

// ---- o celular com uma tela real do app (assets/tela-*.png)
function celular(x, y, w, tela, o = {}) {
  const h = w * 2.22, pad = w * 0.06;
  ctx.save(); ctx.translate(x + w / 2, y + h / 2); ctx.rotate(o.rot ?? 0); ctx.translate(-w / 2, -h / 2);
  cut(rect(0, 0, w, h, w * 0.13), '#1c1a1f', { key: (o.key ?? 'cel') + 'c', sb: o.sb ?? 14, tear: 0.4 });
  if (!drawAsset(tela, pad, pad * 1.6, w - 2 * pad, h - pad * 3.2, { fit: 'cover', r: w * 0.07 })) {
    ctx.fillStyle = '#000'; ctx.fillRect(pad, pad * 1.6, w - 2 * pad, h - pad * 3.2);
  }
  ctx.fillStyle = '#3a3640'; ctx.beginPath(); ctx.roundRect(w * 0.4, pad * 0.55, w * 0.2, pad * 0.5, pad); ctx.fill();
  ctx.restore();
}

// ---- ondas de som que saem de um ponto (o celular falando, o bip da placa)
function ondas(x, y, r, t0, o = {}) {
  if (TT < t0) return;
  const cor = o.cor ?? PAL.ink, n = o.n ?? 3, lado = o.lado ?? 1, ab = o.abertura ?? 0.7;
  for (let i = 0; i < n; i++) {
    const u = mod((TT - t0) * 1.4 + i / n, 1), rr = r * (0.55 + 0.9 * u);
    if ((o.ate ?? 1e9) < TT && u < 0.2) continue;
    const a0 = (lado > 0 ? 0 : Math.PI) - ab, a1 = (lado > 0 ? 0 : Math.PI) + ab;
    ink(arcPts(x, y, rr, a0, a1, 14), { w: (o.w ?? 7) * (1 - u * 0.6), color: cor, key: (o.key ?? 'on') + i, amt: 0.3 });
  }
}

// ---- o ônibus, de lado, andando para a direita. o: { porta 0..1, roda (giro), placa: 0 desligada | 1 apitando, numero }
function onibus(x, yChao, s, o = {}) {
  const k = o.key ?? 'bus', L = 900 * s, A = 330 * s, y = yChao - 48 * s - A;
  // sombra no chão
  ctx.fillStyle = 'rgba(30,20,10,0.25)'; ctx.beginPath(); ctx.ellipse(x + L / 2, yChao - 4 * s, L * 0.52, 14 * s, 0, 0, TAU); ctx.fill();
  cut(rect(x, y, L, A, 40 * s), COR.onibus, { key: k + 'corpo', sb: 16 });
  cut(rect(x, y + A * 0.62, L, A * 0.2, 4 * s), COR.faixa2, { key: k + 'f1', shadow: false, pat: pat.stripes('rgba(255,255,255,0.18)', 8 * s, 40 * s, 0.6) });
  cut(rect(x + 8 * s, y + 6 * s, L - 16 * s, 26 * s, 12 * s), COR.faixa, { key: k + 'teto', shadow: false });
  // janelas dos passageiros, com cabecinhas
  for (let i = 0; i < 6; i++) {
    const wx = x + 40 * s + i * 118 * s;
    cut(rect(wx, y + 52 * s, 100 * s, 120 * s, 12 * s), COR.vidro, { key: k + 'jan' + i, shadow: false, tear: 0.4, pat: pat.stripes('rgba(255,255,255,0.35)', 10 * s, 60 * s, -0.5) });
    if ((i * 7) % 3 === 1) cut(ellipsePts(wx + 50 * s, y + 140 * s, 24 * s, 28 * s, 0, 14), [PAL.skin1, PAL.skin3, PAL.skin2][i % 3], { key: k + 'pass' + i, shadow: false });
  }
  // porta da frente (abre deslizando)
  const px = x + L - 230 * s, porta = clamp(o.porta ?? 0);
  cut(rect(px, y + 52 * s, 110 * s, A - 60 * s, 10 * s), '#3b3640', { key: k + 'vao', shadow: false, tear: 0.3 });
  cut(rect(px + porta * 90 * s, y + 52 * s, 110 * s * (1 - porta * 0.82), A - 60 * s, 10 * s), COR.vidro, { key: k + 'porta', shadow: false, tear: 0.3, pat: pat.lines('rgba(60,80,100,0.35)', 40 * s) });
  if (porta > 0.3) cut(rect(px + 8 * s, yChao - 70 * s, 100 * s, 26 * s, 4 * s), PAL.grey, { key: k + 'degrau', sb: 4 });
  // para-brisa, motorista e a placa do Muvia no painel
  const fx = x + L - 110 * s;
  cut([[fx, y + 52 * s], [x + L - 18 * s, y + 52 * s], [x + L - 6 * s, y + 210 * s], [fx, y + 210 * s]], COR.vidro, { key: k + 'parab', shadow: false, tear: 0.4 });
  if (o.motorista !== false) {
    cut(ellipsePts(fx + 46 * s, y + 132 * s, 26 * s, 30 * s, 0, 14), PAL.skin3, { key: k + 'mot', shadow: false });
    cut(rect(fx + 18 * s, y + 96 * s, 58 * s, 18 * s, 6 * s), PAL.navy, { key: k + 'bone', shadow: false });
  }
  const pl = o.placa ?? 0;
  cut(rect(fx + 18 * s, y + 186 * s, 46 * s, 22 * s, 4 * s), COR.placa, { key: k + 'placa', shadow: false, tear: 0.2 });
  if (pl > 0) {
    ctx.fillStyle = MUVIA; ctx.beginPath(); ctx.arc(fx + 56 * s, y + 192 * s, 7 * s, 0, TAU); ctx.fill();
    ctx.save(); ctx.globalAlpha = 0.35 * pl; ctx.beginPath(); ctx.arc(fx + 56 * s, y + 192 * s, 26 * s, 0, TAU); ctx.fill(); ctx.restore();
  } else dot(fx + 56 * s, y + 192 * s, 5 * s, '#5d6b55');
  // letreiro com a linha
  cut(rect(x + L - 330 * s, y + 4 * s, 300 * s, 40 * s, 6 * s), '#26222a', { key: k + 'let', shadow: false, tear: 0.2 });
  ctx.save(); ctx.font = `700 ${30 * s}px ${MONO}`; ctx.fillStyle = '#ff9f43'; ctx.textBaseline = 'middle';
  ctx.fillText(o.numero ?? '806  PAPICU', x + L - 316 * s, y + 25 * s); ctx.restore();
  // farol e rodas
  cut(ellipsePts(x + L - 10 * s, y + A - 60 * s, 12 * s, 20 * s, 0, 12), '#fff7d6', { key: k + 'farol', shadow: false });
  for (const rx of [x + 170 * s, x + L - 300 * s]) {
    cut(ellipsePts(rx, yChao - 50 * s, 56 * s, 56 * s, 0, 24), COR.pneu, { key: k + 'roda' + rx, sb: 6 });
    cut(ellipsePts(rx, yChao - 50 * s, 24 * s, 24 * s, 0, 16), PAL.grey, { key: k + 'calota' + rx, shadow: false });
    const a = o.roda ?? 0;
    for (let i = 0; i < 3; i++) ink([[rx, yChao - 50 * s], [rx + Math.cos(a + i * 2.09) * 22 * s, yChao - 50 * s + Math.sin(a + i * 2.09) * 22 * s]], { w: 4 * s, color: PAL.charcoal, key: k + 'raio' + i, amt: 0 });
  }
}

// ---- cenário de Fortaleza: céu, prédios, palmeiras, calçada e rua
function ceu(cor = COR.ceu, key = 'ceu') {
  cut(rect(-30, -30, W + 60, H + 60, 0), cor, { key, shadow: false, tear: 0, shade: false, pat: pat.stripes('rgba(255,255,255,0.10)', 40, 120, 0) });
  cut(ellipsePts(1640, 170, 70, 70, 0, 30), '#fff1d6', { key: key + 'sol', sb: 8, crayon: '#f3d9a6' });
  [[260, 150, 110], [820, 110, 80], [1300, 200, 95]].forEach(([cx, cy, r], i) =>
    cut(ellipsePts(cx + mod(TT * 12 + i * 300, W + 400) - 200 - cx + cx, cy, r, r * 0.38, 0, 22), '#ffffff', { key: key + 'nuv' + i, sb: 6 }));
}
function predios(yBase, key = 'pr') {
  const R = RNG(key);
  let x = -40;
  for (let i = 0; x < W + 40; i++) {
    const w = R.r(120, 210), h = R.r(160, 330), c = [PAL.pinkL, '#e9dccb', PAL.mint, '#cfd7e6', PAL.brick][i % 5];
    cut(rect(x, yBase - h, w, h + 20, 6), c, { key: key + i, sb: 6, pat: (bb) => { ctx.fillStyle = 'rgba(70,90,120,0.28)'; for (let yy = bb.y0 + 24; yy < bb.y1 - 40; yy += 46) for (let xx = bb.x0 + 18; xx < bb.x1 - 30; xx += 40) ctx.fillRect(xx, yy, 20, 24); } });
    x += w + R.r(8, 30);
  }
}
function palmeira(x, yChao, s, key = 'palm') {
  const bal = Math.sin(TT * 1.3 + x) * 0.05;
  const topo = [x + 40 * s, yChao - 420 * s];
  ink([[x, yChao], [x + 14 * s, yChao - 200 * s], topo], { w: 30 * s, color: PAL.wood, key: key + 'tr', amt: 0.6 });
  for (let i = 0; i < 7; i++) {
    const a = -Math.PI / 2 + (i - 3) * 0.48 + bal;
    cut(ellipsePts(topo[0] + Math.cos(a) * 110 * s, topo[1] + Math.sin(a) * 60 * s + 20 * s, 130 * s, 26 * s, a, 18), i % 2 ? PAL.green : PAL.greenD, { key: key + 'f' + i, sb: 5 });
  }
  for (const d of [-1, 1]) cut(ellipsePts(topo[0] + d * 14 * s, topo[1] + 18 * s, 15 * s, 15 * s, 0, 12), PAL.woodD, { key: key + 'coco' + d, sb: 3 });
}
function calcadaERua(yCalcada = 830, key = 'rua') {
  cut(rect(-30, yCalcada, W + 60, 70, 0), COR.calcada, { key: key + 'c', sy: -3, tear: 0.3, pat: pat.gingham('rgba(120,100,80,0.10)', 22) });
  cut(rect(-30, yCalcada + 62, W + 60, 16, 0), '#bdb4a3', { key: key + 'meio', shadow: false, tear: 0.2 });
  cut(rect(-30, yCalcada + 76, W + 60, H - yCalcada, 0), COR.rua, { key: key + 'r', shadow: false, tear: 0.2 });
  for (let x = -40; x < W; x += 180) cut(rect(x + 30, yCalcada + 160, 100, 12, 3), '#e9e4da', { key: key + 'f' + x, shadow: false, tear: 0.3 });
}
// fio com passarinhos (vida de fundo)
function fioComPassaros(y, key = 'fio') {
  ink([[-20, y], [W / 2, y + 30], [W + 20, y]], { w: 3, color: PAL.charcoal, key, amt: 0.4 });
  [[300, 0], [380, 1], [1500, 2]].forEach(([bx, i]) => {
    const by = y + 30 * Math.sin(Math.PI * bx / W) - 14, pula = (Math.floor(TT * 1.5 + i) % 4 === 0) ? -6 : 0;
    cut(ellipsePts(bx, by + pula, 18, 13, 0, 12), [PAL.navy, PAL.charcoal, PAL.purple][i], { key: key + 'p' + i, sb: 3 });
    cut(ellipsePts(bx + 14, by - 8 + pula, 9, 9, 0, 10), [PAL.navy, PAL.charcoal, PAL.purple][i], { key: key + 'c' + i, shadow: false });
    dot(bx + 17, by - 10 + pula, 2, '#fff');
  });
}
// o abrigo da parada, com placa de ônibus
function abrigo(x, yChao, s, key = 'abr') {
  cut(rect(x - 10 * s, yChao - 360 * s, 20 * s, 360 * s, 4 * s), PAL.charcoal, { key: key + 'p1', sb: 5 });
  cut(rect(x + 470 * s, yChao - 360 * s, 20 * s, 360 * s, 4 * s), PAL.charcoal, { key: key + 'p2', sb: 5 });
  cut(rect(x, yChao - 330 * s, 480 * s, 220 * s, 6 * s), 'rgba(200,230,240,0.55)', { key: key + 'vid', shadow: false, tear: 0.4, shade: false, pat: pat.stripes('rgba(255,255,255,0.35)', 14 * s, 90 * s, -0.5) });
  cut([[x - 50 * s, yChao - 380 * s], [x + 530 * s, yChao - 380 * s], [x + 510 * s, yChao - 340 * s], [x - 30 * s, yChao - 340 * s]], PAL.blue, { key: key + 'teto', sb: 10 });
  cut(rect(x + 60 * s, yChao - 120 * s, 360 * s, 26 * s, 6 * s), PAL.wood, { key: key + 'banco', sb: 6, pat: pat.grainWood('rgba(120,60,20,0.18)') });
  for (const bx of [x + 90 * s, x + 390 * s]) cut(rect(bx, yChao - 96 * s, 12 * s, 96 * s, 2 * s), PAL.charcoal, { key: key + 'pe' + bx, shadow: false });
  // poste com a placa de parada
  const px = x + 600 * s;
  cut(rect(px - 7 * s, yChao - 470 * s, 14 * s, 470 * s, 4 * s), PAL.grey, { key: key + 'poste', sb: 6 });
  cut(ellipsePts(px, yChao - 470 * s, 58 * s, 58 * s, 0, 26), PAL.blue, { key: key + 'disco', sb: 8 });
  cut(rect(px - 32 * s, yChao - 500 * s, 64 * s, 46 * s, 10 * s), '#ffffff', { key: key + 'icone', shadow: false, tear: 0.2 });
  dot(px - 18 * s, yChao - 448 * s, 8 * s, '#ffffff'); dot(px + 18 * s, yChao - 448 * s, 8 * s, '#ffffff');
}
// um balão de pensamento com "?" (a dúvida)
function balaoDuvida(x, y, s, t0, key = 'bal') {
  const k = popS(t0); if (k <= 0) return;
  ctx.save(); ctx.translate(x, y); ctx.scale(k, k);
  cut(ellipsePts(0, 0, 70 * s, 60 * s, 0, 24), PAL.paper, { key: key + 'b', sb: 8 });
  cut(ellipsePts(-60 * s, 70 * s, 16 * s, 14 * s, 0, 12), PAL.paper, { key: key + 'b2', sb: 5 });
  cut(ellipsePts(-84 * s, 104 * s, 9 * s, 8 * s, 0, 10), PAL.paper, { key: key + 'b3', sb: 4 });
  handText('?', -22 * s, 32 * s, 96 * s, PAL.ink, { key: key + 'q', weight: 700 });
  ctx.restore();
}

// ---- a tecnologia: a placa no ônibus (ESP32 + GPS + alarme) e o servidor do Muvia
function placaMuvia(x, y, s, ligada, key = 'esp') {
  cut(rect(x, y, 300 * s, 180 * s, 14 * s), COR.placa, { key: key + 'pcb', sb: 12, pat: pat.dots('rgba(255,255,255,0.12)', 3 * s, 22 * s) });
  for (let i = 0; i < 12; i++) { dot(x + 24 * s + i * 22 * s, y + 14 * s, 5 * s, '#d9b86a'); dot(x + 24 * s + i * 22 * s, y + 166 * s, 5 * s, '#d9b86a'); }
  cut(rect(x + 40 * s, y + 50 * s, 90 * s, 80 * s, 6 * s), '#2b2b30', { key: key + 'chip', sb: 4 });               // o ESP32
  cut(rect(x + 160 * s, y + 46 * s, 64 * s, 64 * s, 6 * s), '#d9c49a', { key: key + 'gps', sb: 4 });               // antena do GPS
  cut(rect(x + 176 * s, y + 62 * s, 32 * s, 32 * s, 4 * s), '#b7a174', { key: key + 'gps2', shadow: false });
  cut(ellipsePts(x + 250 * s, y + 120 * s, 30 * s, 30 * s, 0, 18), '#1d1b20', { key: key + 'buz', sb: 4 });        // o alarme (buzzer)
  dot(x + 250 * s, y + 120 * s, 6 * s, '#3c3a40');
  // o LED: amarelo do Muvia quando apita
  if (ligada > 0) {
    ctx.save(); ctx.globalAlpha = 0.3 * ligada; ctx.fillStyle = MUVIA; ctx.beginPath(); ctx.arc(x + 70 * s, y + 150 * s, 60 * s, 0, TAU); ctx.fill(); ctx.restore();
    dot(x + 70 * s, y + 150 * s, 13 * s, MUVIA);
  } else dot(x + 70 * s, y + 150 * s, 11 * s, '#5d6b55');
}
function servidor(x, y, s, t0, key = 'srv') {
  cut(rect(x, y, 260 * s, 380 * s, 18 * s), '#3a3642', { key: key + 'cx', sb: 14 });
  for (let i = 0; i < 4; i++) {
    cut(rect(x + 20 * s, y + 110 * s + i * 64 * s, 220 * s, 50 * s, 8 * s), '#4b4655', { key: key + 'u' + i, shadow: false, tear: 0.3 });
    const pisca = TT > t0 && (Math.floor(TT * 6 + i * 3) % 4 !== 0);
    dot(x + 210 * s, y + 135 * s + i * 64 * s, 8 * s, pisca ? '#7be07b' : '#2f4a35');
    for (let j = 0; j < 5; j++) ctx.fillRect(x + 40 * s + j * 22 * s, y + 126 * s + i * 64 * s, 12 * s, 18 * s);
  }
  // a faixa amarela com o logo: este servidor é do Muvia
  cut(rect(x + 14 * s, y + 18 * s, 232 * s, 74 * s, 12 * s), MUVIA, { key: key + 'faixa', sb: 4, tear: 0.5 });
  drawAsset('logo.png', x + 34 * s, y + 26 * s, 192 * s, 58 * s, { fit: 'contain' });
}
function satelite(x, y, s, key = 'sat') {
  ctx.save(); ctx.translate(x, y); ctx.rotate(-0.35 + Math.sin(TT) * 0.04);
  for (const d of [-1, 1]) cut(rect(d > 0 ? 50 * s : -170 * s, -32 * s, 120 * s, 64 * s, 4 * s), PAL.blue, { key: key + 'pa' + d, sb: 6, pat: pat.gingham('rgba(255,255,255,0.25)', 8 * s) });
  cut(rect(-50 * s, -46 * s, 100 * s, 92 * s, 12 * s), '#d8d4cc', { key: key + 'co', sb: 8 });
  ink([[0, 46 * s], [0, 80 * s]], { w: 6 * s, color: PAL.charcoal, key: key + 'an' });
  ctx.restore();
}

// ---- o topo de uma tela real, ampliado num cartão de papel (para ler o aviso no vídeo)
function zoomTela(tela, x, y, w, fr = 0.15, key = 'zoom', fw = 1) {
  const img = asset(tela); if (!img) return;
  const iw = img.naturalWidth * fw, ih = img.naturalHeight, sh = ih * fr, h = w * sh / iw;
  cut(rect(x - 14, y - 14, w + 28, h + 28, 10), PAL.paper, { key: key + 'p', sb: 14, tear: 1.4 });
  ctx.save(); ctx.beginPath(); ctx.roundRect(x, y, w, h, 8); ctx.clip();
  ctx.drawImage(img, 0, 0, iw, sh, x, y, w, h); ctx.restore();
}
