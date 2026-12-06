
// =====================================================================
//  CENAS — uma por trecho da narração (ERA_LIST no head). Mundo 1920x1080.
// =====================================================================
// Proporção: a passageira tem ~250 px de altura (s = 0.34) e o ônibus ~420 px (s ≈ 1.1), quase o dobro.
const PE = 1000, ESC = 0.34;   // onde ficam os pés dela na calçada, e a escala dela

// a distância do ônibus até a parada ao longo do trajeto, seguindo o que o celular fala
function distanciaOnibus(t) {
  const P = [[T.trajeto, 1650], [VL('c1200').t0, 1200], [VL('c500').t0, 500], [VL('c200').t0, 200], [VL('c100').t0, 100], [T.silencio, 55]];
  for (let i = 1; i < P.length; i++) if (t <= P[i][0]) return lerp(P[i - 1][1], P[i][1], EZ.io(seg(t, P[i - 1][0], P[i][0])));
  return 55;
}

// ---- 1. a parada: ela ouve os ônibus e não sabe qual é
// A rua fica atrás da calçada: o ônibus passa grande, sem cobrir a passageira.
function mundoParada(o = {}) {
  ceu();
  predios(560, 'prA');
  fioComPassaros(170);
  cut(rect(-30, 590, W + 60, 260, 0), COR.rua, { key: 'ruaA', shadow: false, tear: 0.2 });
  for (let x = -40; x < W; x += 180) cut(rect(x + 30, 690, 100, 10, 3), '#e9e4da', { key: 'faixaA' + x, shadow: false, tear: 0.3 });
  if (o.naRua) o.naRua();
  cut(rect(-30, 828, W + 60, 22, 0), '#bdb4a3', { key: 'meioFio', sb: 8, tear: 0.2 });
  cut(rect(-30, 846, W + 60, H - 820, 0), COR.calcada, { key: 'calcA', shadow: false, tear: 0.2, pat: pat.gingham('rgba(120,100,80,0.10)', 26) });
  palmeira(120, PE + 20, 1.15, 'pa1');
  palmeira(1830, PE + 30, 1.0, 'pa2');
  abrigo(860, PE, 0.95, 'abr');
  cat(1120, PE - 128, 0.45, PAL.mustard, 'gato');
  if (o.semPassageira) return;
  passageira(o.x ?? 640, PE, ESC, { key: 'pas', mood: o.mood ?? 'smile', vira: o.vira ?? 0, tateia: o.tateia ?? 0, pose: o.pose });
}
const CABECA = [640, PE - 646 * ESC];   // o centro do rosto dela na parada
function cenaParada() {
  // ônibus passando na rua: ela vira o rosto para o som
  const t1 = TT - (T.parada + 0.6), t2 = TT - (T.parada + 3.2);
  const vira = clamp(Math.sin(clamp(t1 / 2.2) * Math.PI)) - 0.8 * clamp(Math.sin(clamp(t2 / 2.2) * Math.PI));
  mundoParada({ vira, tateia: 1, naRua: () => {
    if (t2 > 0 && t2 < 2.8) onibus(2000 - t2 * 1300, 742, 0.85, { key: 'bl2', roda: -t2 * 9, numero: '53  MESSEJANA' });
    if (t1 > 0 && t1 < 2.8) onibus(-1000 + t1 * 1300, 832, 1.0, { key: 'bl1', roda: t1 * 9, numero: '41  PARANGABA' });
  } });
  ondas(CABECA[0] + 32, CABECA[1], 26, T.parada + 0.8, { key: 'ouve', lado: vira >= 0 ? 1 : -1, cor: PAL.ink, w: 5, ate: T.passa });
  balaoDuvida(CABECA[0] + 90, CABECA[1] - 130, 0.8, VW('n1', 'qual'), 'duv');
}
// ---- 2. o ônibus passa direto
function cenaPassaDireto() {
  const tb = TT - (T.passa + 0.4);
  mundoParada({ mood: tb > 1.4 ? 'sad' : 'smile', vira: tb > 0 && tb < 1.4 ? 0.6 : 0, naRua: () => {
    if (tb > -0.2 && tb < 2.0) {
      const bx = -1100 + tb * 1900;
      onibus(bx, 832, 1.1, { key: 'bpd', roda: tb * 14, numero: '806  PAPICU' });
      for (let i = 0; i < 5; i++) ink([[bx - 40 - i * 30, 520 + i * 60], [bx - 260 - i * 60, 520 + i * 60]], { w: 6, color: 'rgba(60,50,40,0.5)', key: 'vel' + i });
    }
  } });
  if (tb > 1.0) for (let i = 0; i < 4; i++) cut(ellipsePts(1500 + i * 70 + (tb - 1) * 120, 820 - i * 10, 40 - i * 5, 22, 0, 12), '#e8e0d2', { key: 'poeira' + i, sb: 4 });
}

// ---- 3. no app: ela escolhe a parada, a linha e faz o pedido (telas reais)
function bustoPassageira(x, y, s, mood, key = 'bp') {
  cut(rect(x - 150 * s, y - 250 * s, 300 * s, 330 * s, 100 * s), COR.cabelo, { key: key + 'cc', sb: 8 });
  person(x, y, s, { key, skin: COR.pele, hair: COR.cabelo, shirt: COR.vestido, mood, shirtPat: pat.dots('rgba(255,255,255,0.35)', 5 * s, 34 * s) });
  ink([[x - 74 * s, y - 124 * s], [x + 74 * s, y - 124 * s]], { w: 6 * s, color: COR.lente, key: key + 'h', amt: 0.2 });
  for (const d of [-1, 1]) {
    cut(rect(x + d * 22 * s - 24 * s, y - 138 * s, 48 * s, 36 * s, 14 * s), COR.lente, { key: key + 'l' + d, sb: 3, sy: 2, tear: 0.5 });
    ctx.fillStyle = 'rgba(255,255,255,0.45)'; ctx.beginPath(); ctx.ellipse(x + d * 22 * s - 9 * s, y - 127 * s, 7 * s, 4 * s, -0.5, 0, TAU); ctx.fill();
  }
}
function fundoCartao(cor, key) {
  cut(rect(-30, -30, W + 60, H + 60, 0), cor, { key, shadow: false, tear: 0, shade: false, pat: pat.gingham('rgba(255,255,255,0.10)', 26) });
}
function toque(x, y, t0, key) {   // o dedo encosta: um anel que se abre
  const u = (TT - t0) / 0.5; if (u < 0 || u > 1) return;
  ctx.save(); ctx.strokeStyle = 'rgba(255,255,255,' + (1 - u) + ')'; ctx.lineWidth = 8; ctx.beginPath(); ctx.arc(x, y, 20 + u * 50, 0, TAU); ctx.stroke(); ctx.restore();
}
function cenaApp() {
  fundoCartao(PAL.mint, 'fApp');
  plant(1700, 900, 1.1, PAL.pink, 'vaso');
  sparkle(1620, 200, 16); sparkle(1760, 300, 10);
  bustoPassageira(430, 640, 1.45, 'smile', 'bApp');
  // a tela muda conforme a narração: paradas -> linhas -> acompanhando
  const tParada = VW('n3', 'parada'), tLinha = VW('n3', 'linha'), tPedido = VW('n3', 'pedido');
  const tela = TT < tParada + 0.6 ? 'tela-2-paradas.png' : TT < tLinha + 0.6 ? 'tela-3-linhas.png' : 'tela-4-a-1200.png';
  const cx = 820, cy = 110, w = 380;
  celular(cx, cy, w, tela, { key: 'celApp', rot: 0.03 });
  const alvo = [cx + w * 0.5, cy + w * 2.22 * 0.31];
  // o polegar vai até o primeiro botão em cada escolha
  const perto = (t0) => clamp(1 - Math.abs(TT - t0) / 0.5);
  const p = Math.max(perto(tParada + 0.3), perto(tLinha + 0.3), perto(tPedido));
  const ponta = [alvo[0] + 60 * (1 - p), alvo[1] + 40 + 260 * (1 - p)];
  cut(capsulePts(1500, 1180, ponta[0] + 40, ponta[1] + 120, 130), COR.vestido, { key: 'manga', sb: 12, pat: pat.dots('rgba(255,255,255,0.3)', 5, 26) });
  cut(capsulePts(ponta[0] + 40, ponta[1] + 130, ponta[0], ponta[1], 46), COR.pele, { key: 'dedo', sb: 8 });
  toque(alvo[0], alvo[1], tParada + 0.3, 't1'); toque(alvo[0], alvo[1], tLinha + 0.3, 't2'); toque(alvo[0], alvo[1], tPedido, 't3');
}

// ---- 4. a tecnologia: celular -> servidor do Muvia -> placa com GPS no ônibus
function sinal(a, b, t0, d, key) {   // pontinhos amarelos indo de a até b
  if (TT < t0) return;
  for (let i = 0; i < 6; i++) {
    const u = mod((TT - t0) / d - i / 6, 1); if ((TT - t0) / d < i / 6) continue;
    const x = lerp(a[0], b[0], u), y = lerp(a[1], b[1], u) - Math.sin(u * Math.PI) * 60;
    cut(ellipsePts(x, y, 13, 13, 0, 12), MUVIA, { key: key + i, sb: 5, tear: 0.3 });
  }
}
function cenaTecnologia() {
  fundoCartao(PAL.navy, 'fTec');
  cut(rect(-30, 900, W + 60, 220, 0), '#1d244a', { key: 'chaoTec', shadow: false, tear: 0.4 });
  for (let i = 0; i < 14; i++) sparkle(RNG('st', i).r(0, W), RNG('st2', i).r(30, 400), 6 + (B + i) % 3 * 2);
  const t0 = VL('n4').t0, tSrv = VW('n4', 'servidor'), tLin = VW('n4', 'linhas'), tGps = VW('n4', 'gps');
  // à esquerda, ela com o celular
  passageira(230, 905, ESC, { key: 'pTec', pose: 'celular', tela: 'tela-4-a-1200.png' });
  celular(360, 330, 150, 'tela-4-a-1200.png', { key: 'celTec' });
  tag('Celular', 435, 740, 46, { rot: -0.03, s: popS(t0 - 0.1) });
  // no meio, o servidor do Muvia e o mapa das linhas
  servidor(830, 380, 0.95, tSrv, 'srv');
  tag('Servidor Muvia', 954, 810, 46, { rot: 0.02, s: popS(tSrv) });
  const km = popS(tLin);
  if (km > 0) {
    ctx.save(); ctx.translate(960, 200); ctx.scale(km, km);
    cut(rect(-190, -110, 380, 200, 10), PAL.paper, { key: 'mapa', sb: 10 });
    [[PAL.blue, 0], [PAL.pink, 1], [PAL.green, 2], [PAL.purple, 3]].forEach(([c, i]) => {
      const P = []; for (let x = -160; x <= 160; x += 40) P.push([x, -60 + i * 36 + Math.sin(x * 0.03 + i) * 22]);
      ink(P, { w: 7, color: c, key: 'lin' + i }); P.filter((_, j) => j % 2 === 0).forEach(([px, py], j) => dot(px, py, 7, PAL.ink));
    });
    ctx.restore();
  }
  sinal([480, 420], [830, 470], tSrv - 0.6, 1.1, 'sg1');
  // à direita, o ônibus com a placa; o satélite do GPS
  onibus(1150, 905, 0.82, { key: 'bTec', placa: 0 });
  satelite(1760, 130, 0.8, 'sat');
  if (TT > tGps) for (let i = 0; i < 3; i++) { const u = mod((TT - tGps) * 0.8 + i / 3, 1); ink(arcPts(1760, 130, 60 + u * 340, 1.85, 2.45, 14), { w: 6 * (1 - u), color: '#cfe2ee', key: 'gpsOnda' + i, amt: 0.2 }); }
  sinal([1090, 470], [1800, 640], tGps, 1.1, 'sg2');
  // a lupa sobre a placa do painel
  const lz = popS(tGps - 0.4);
  if (lz > 0) {
    ctx.save(); ctx.translate(1600, 420); ctx.scale(lz, lz);
    ink([[-60, 120], [40, 250]], { w: 10, color: 'rgba(255,255,255,0.6)', key: 'lupaL', amt: 0.2 });
    cut(ellipsePts(0, 0, 190, 150, 0, 40), '#2a3566', { key: 'lupa', sb: 14, line: '#ffffff', lw: 6 });
    placaMuvia(-150, -90, 1.0, 0, 'espTec');
    ctx.restore();
    tag('Placa: GPS + alarme', 1600, 640, 44, { rot: -0.02, s: popS(tGps) });
  }
}

// ---- 5. o trajeto: o ônibus vem pela avenida; o celular dela conta a distância
const DIVISA = 1150;
function telaDaDistancia(t) {
  if (t < VL('c500').t0) return 'tela-4-a-1200.png';
  if (t < VL('c200').t0) return 'tela-4-b-500.png';
  if (t < VL('c100').t0) return 'tela-4-c-200.png';
  return 'tela-4-d-100.png';
}
function cenaTrajeto() {
  // à esquerda: a avenida e o ônibus chegando
  ctx.save(); ctx.beginPath(); ctx.rect(0, 0, DIVISA, H); ctx.clip();
  ceu(COR.ceu, 'ceuT');
  predios(700, 'prT');
  palmeira(560, 840, 0.7, 'paT');
  calcadaERua(830, 'ruaT');
  const d = distanciaOnibus(TT), frente = 1040 - 760 * Math.sqrt(d / 1200);
  onibus(frente - 720, 1010, 0.8, { key: 'bT', roda: TT * 10, placa: 0 });
  // a parada no fim da avenida
  cut(rect(DIVISA - 70, 520, 12, 330, 4), PAL.grey, { key: 'posteT', sb: 6 });
  cut(ellipsePts(DIVISA - 64, 520, 40, 40, 0, 22), PAL.blue, { key: 'discoT', sb: 6 });
  ctx.restore();
  // a divisa de papel rasgado
  cut([[DIVISA - 10, -30], [DIVISA + 22, -30], [DIVISA + 22, H + 30], [DIVISA - 10, H + 30]], PAL.paper, { key: 'divisa', tear: 2.4, sb: 14 });
  // à direita: ela na parada, tranquila, com o celular falando
  ctx.save(); ctx.beginPath(); ctx.rect(DIVISA + 22, 0, W - DIVISA, H); ctx.clip();
  fundoCartao('#f3c6a7', 'fT');
  cut(rect(DIVISA, 905, W - DIVISA + 30, 200, 0), COR.calcada, { key: 'calcT', tear: 0.3, sy: -3, pat: pat.gingham('rgba(120,100,80,0.10)', 22) });
  passageira(1240, 960, 0.5, { key: 'pT', pose: 'celular', tela: telaDaDistancia(TT), mood: 'smile' });
  // o celular dela, em destaque
  const cel = [1500, 70, 340];
  celular(cel[0], cel[1], cel[2], telaDaDistancia(TT), { key: 'celT', rot: 0.04 });
  zoomTela(telaDaDistancia(TT), 1350, 640, 540, 0.15, 'zT', 0.8);
  for (const id of ['c1200', 'c500', 'c200', 'c100']) {
    const l = VL(id);
    if (TT >= l.t0 && TT <= l.t1 + 0.2) ondas(cel[0] + cel[2] + 8, cel[1] + 300, 45, l.t0, { key: 'onT' + id, cor: PAL.ink });
  }
  ctx.restore();
}

// ---- 6. dentro do ônibus, atrás do motorista: silêncio; a 40 m a placa apita e o motorista olha
function cenaPainel() {
  const alerta = TT >= T.alerta, aproxima = EZ.io(seg(TT, T.silencio, T.celular));
  // pelo para-brisa: a avenida em perspectiva e a parada à direita, com ela, chegando
  fundoCartao(COR.ceu, 'ceuP');
  predios(470, 'prP');
  cut([[-30, 470], [W + 30, 470], [W + 30, H], [-30, H]], COR.calcada, { key: 'calcP', shadow: false, tear: 0.2 });
  cut([[700, 470], [1200, 470], [1900, 1100], [0, 1100]], COR.rua, { key: 'ruaP', shadow: false, tear: 0.3 });
  for (let i = 0; i < 4; i++) { const u = mod(i / 4 + TT * 0.25 * (1 - aproxima * 0.7), 1), y = 480 + u * u * 600, w = 6 + u * 30;
    cut(rect(950 - w / 2, y, w, 18 + u * 50, 3), '#e9e4da', { key: 'listra' + i, shadow: false, tear: 0.2 }); }
  const z = 0.55 + 0.75 * aproxima, px = 1290 + 260 * aproxima, py = 520 + 260 * aproxima;
  ctx.save(); ctx.translate(px, py); ctx.scale(z, z);
  cut(rect(110, -470, 14, 470, 4), PAL.grey, { key: 'posteP', sb: 6 });
  cut(ellipsePts(117, -470, 44, 44, 0, 22), PAL.blue, { key: 'discoP', sb: 6 });
  passageira(0, 0, 0.6, { key: 'pP', pose: 'celular', tela: 'tela-4-d-100.png' });
  ctx.restore();
  // a cabine: teto, colunas do para-brisa, retrovisor
  cut([[-30, -30], [W + 30, -30], [W + 30, 110], [-30, 150]], '#34303c', { key: 'tetoP', sb: 14 });
  cut([[-30, -30], [120, -30], [250, 760], [-30, 760]], '#34303c', { key: 'colunaE', sb: 14 });
  cut([[W - 90, -30], [W + 30, -30], [W + 30, 760], [W - 200, 760]], '#34303c', { key: 'colunaD', sb: 14 });
  cut(rect(860, 110, 200, 60, 14), '#2a272e', { key: 'retrov', sb: 8, pat: pat.stripes('rgba(255,255,255,0.15)', 8, 40, -0.6) });
  // o painel, com a placa do Muvia
  cut([[-30, 760], [W + 30, 730], [W + 30, H + 30], [-30, H + 30]], '#4b4655', { key: 'painel', sb: 18, pat: pat.lines('rgba(255,255,255,0.06)', 18) });
  const k = alerta ? (0.6 + 0.4 * Math.sin(TT * 18)) * clamp(1 - (TT - T.alerta) / 4) + 0.3 : 0;
  placaMuvia(1180, 770, 0.95, k, 'espP');
  // o motorista, de costas, com o boné; as mãos no volante
  const vira = alerta ? EZ.io(seg(TT, T.alerta + 0.1, T.alerta + 0.5)) : 0;
  cut(rect(260, 760, 560, 400, 150), PAL.blue, { key: 'costas', sb: 14 });
  cut(ellipsePts(540 + vira * 14, 640, 105, 120, 0, 30), '#1b1512', { key: 'nuca', sb: 10 });
  cut(ellipsePts(445 + vira * 4, 650, 22, 32, 0, 14), PAL.skin3, { key: 'orelhaE', shadow: false });
  cut(ellipsePts(635 + vira * 30, 650, 22, 32, 0, 14), PAL.skin3, { key: 'orelhaD', shadow: false });
  cut(rect(430 + vira * 14, 520, 220, 90, 40), PAL.navy, { key: 'boneP', sb: 6 });
  cut(ellipsePts(540, 930, 260, 90, 0, 40), '#2a272e', { key: 'volante', sb: 10 });
  cut(ellipsePts(540, 930, 210, 60, 0, 40), '#4b4655', { key: 'volanteM', shadow: false });
  for (const d of [-1, 1]) cut(ellipsePts(540 + d * 230, 900, 40, 30, 0, 14), PAL.skin3, { key: 'maoV' + d, sb: 4 });
  // um banco e a barra de apoio: estamos dentro do ônibus
  cut(rect(-60, 640, 200, 470, 30), '#3f5fa8', { key: 'banco', sb: 12, pat: pat.dots('rgba(255,255,255,0.15)', 4, 24) });
  ink([[180, -30], [180, H + 30]], { w: 22, color: '#b8b4ae', key: 'barra', amt: 0.2 });
  if (alerta) {
    ondas(1180 + 237, 770 + 114, 60, T.alerta, { key: 'bip', cor: MUVIA, w: 10, ate: T.alerta + 3 });
    if (TT < T.alerta + 3) tag('BIIIP!', 1560, 660, 70, { rot: 0.06, s: popS(T.alerta), fill: MUVIA });
    // ele olha para a parada
    handText('!', 690, 520, 120, PAL.paper, { key: 'excl', weight: 700, frac: ev(T.alerta + 0.2, 0.15) });
  }
}
// ---- 6b. o celular dela avisa: prepare-se para embarcar
function cenaCelular() {
  fundoCartao(PAL.mint, 'fCel');
  plant(1720, 900, 1.1, PAL.pink, 'vasoC');
  bustoPassageira(500, 660, 1.45, TT > VL('c40').t0 + 1 ? 'happy' : 'smile', 'bCel');
  celular(980, 110, 380, 'tela-5-embarcar.png', { key: 'celC', rot: -0.03 });
  const l = VL('c40');
  if (TT <= l.t1 + 0.2) ondas(1380, 520, 70, l.t0, { key: 'onC', cor: PAL.ink, w: 9 });
  zoomTela('tela-5-embarcar.png', 1080, 640, 760, 0.15, 'zC');
}

// ---- 7. ele para e ela embarca (o ônibus encosta na calçada, na frente da rua)
const ONIB = { x: 520, chao: 1010, s: 1.12 };
function cenaEmbarque() {
  const t = TT - T.embarque;
  mundoParada({ semPassageira: true });
  const porta = EZ.io(seg(t, 0.1, 0.7)), { x: bx, chao, s } = ONIB;
  onibus(bx, chao, s, { key: 'bE', porta, numero: '806  PAPICU' });
  const portaX = bx + 900 * s - 230 * s + 55 * s;
  const sobe = EZ.io(seg(t, 0.9, 2.4));
  passageira(lerp(portaX + 190, portaX, sobe), chao - 10 - sobe * 46, ESC, { key: 'pE', pose: sobe > 0.05 ? 'sobe' : 'bengala', mood: 'happy' });
  // o motorista acena pela janela da frente
  if (t > 0.8) cut(ellipsePts(bx + 900 * s - 70 * s, chao - 48 * s - 330 * s + 110 * s + Math.sin(TT * 10) * 6, 16, 22, 0.3, 12), PAL.skin3, { key: 'aceno', sb: 4 });
}
// ---- 8. a mesma parada, agora vazia; o logo do Muvia
function cenaFim() {
  const t = TT - T.fim;
  mundoParada({ semPassageira: true, naRua: () => onibus(ONIB.x + 200 + t * 480, 832, 1.0, { key: 'bF', roda: t * 8, numero: '806  PAPICU' }) });
  const k = springMove(T.fim + 0.6, 0, 1, SPRING.heavy);
  if (k > 0.01) {
    ctx.save(); ctx.translate(W / 2, 300); ctx.scale(k, k); ctx.rotate(-0.02);
    cut(rect(-470, -130, 940, 260, 26), MUVIA, { key: 'faixaFim', sb: 18, tear: 1.6 });
    drawAsset('logo.png', -400, -100, 800, 200, { fit: 'contain' });
    ctx.restore();
  }
}
