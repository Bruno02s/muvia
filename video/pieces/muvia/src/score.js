  // =====================================================================
  //  TRILHA DO MUVIA (dentro de buildScore(); ver kit/score-head.js)
  //  Música calma em Ré maior por baixo da narração; som da rua e dos ônibus no bus de efeitos.
  //  Antes do alerta, tudo cala (T.silencio → T.alerta). O apito da placa é o som mais forte do vídeo,
  //  e cai na pausa antes da frase que o nomeia. Depois, a música resolve no embarque e no logo.
  //  `T` aqui é o T do head (os inícios das cenas); VL/VW dão os tempos das falas e palavras.
  // =====================================================================
  const FIM = LOOP_T;
  const rua = [[T.parada, T.app], [T.trajeto, T.silencio], [T.embarque, FIM]];

  // ---- efeitos ----
  to = 's';
  // o ruído da cidade: um chiado grave e baixinho, nas cenas de rua
  function ambiente(t0, t1, vel) {
    const src = ac.createBufferSource(); src.buffer = noise; src.loop = true;
    const f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 520; f.Q.value = 0.5;
    const g = ac.createGain(); g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(vel, t0 + 0.4);
    g.gain.setValueAtTime(vel, t1 - 0.3); g.gain.exponentialRampToValueAtTime(0.0001, t1);
    src.connect(f); f.connect(g); out(g, 0, 0); src.start(t0, (t0 * 1.7) % 2); src.stop(t1 + 0.05);
  }
  for (const [a, b] of rua) ambiente(a, b, a >= T.embarque ? 0.03 : 0.05);
  // um ônibus passando: o ronco do motor sobe e desce, e vai de um lado para o outro
  function passa(t0, dur, vel, de = -1) {
    const o = osc('sawtooth', 52, t0, t0 + dur + 0.1); o.frequency.linearRampToValueAtTime(64, t0 + dur * 0.5); o.frequency.linearRampToValueAtTime(48, t0 + dur);
    const lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 260;
    const g = ac.createGain(); g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(vel, t0 + dur * 0.5); g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    const p = ac.createStereoPanner(); p.pan.setValueAtTime(0.8 * de, t0); p.pan.linearRampToValueAtTime(-0.8 * de, t0 + dur);
    o.connect(lp); lp.connect(g); g.connect(p); p.connect(sfxBus);
    noiseHit(t0 + dur * 0.35, dur * 0.4, 'bandpass', 700, 0.8, vel * 0.5, 0, 0, 1800);   // o vento do ônibus
  }
  passa(T.parada + 0.4, 2.8, 0.16, -1);
  passa(T.parada + 3.0, 2.8, 0.12, 1);
  passa(T.passa + 0.2, 2.0, 0.22, -1);   // o que passa direto: mais perto, mais forte
  // no trajeto, o motor se aproximando devagar
  {
    const a = T.trajeto, b = T.silencio;
    const o = osc('sawtooth', 46, a, b + 0.1);
    const lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 220;
    const g = ac.createGain(); g.gain.setValueAtTime(0.0001, a); g.gain.exponentialRampToValueAtTime(0.03, a + 1); g.gain.linearRampToValueAtTime(0.09, b - 0.4); g.gain.exponentialRampToValueAtTime(0.0001, b);
    o.connect(lp); lp.connect(g); out(g, -0.3, 0);
  }
  // os toques na tela, no app
  for (const t of [VW('n3', 'parada') + 0.3, VW('n3', 'linha') + 0.3, VW('n3', 'pedido')]) blip(t, 1500, 1100, 0.05, 0.05, 0.2);
  // o pedido viajando: celular → servidor → placa
  {
    const tSrv = VW('n4', 'servidor'), tGps = VW('n4', 'gps');
    for (let i = 0; i < 4; i++) blip(VL('n4').t0 + i * 0.18, 900 + i * 180, 1100 + i * 180, 0.06, 0.035, -0.5 + i * 0.15);
    chime(tSrv, [nz('A5')], 0.04, 0);
    for (let i = 0; i < 4; i++) blip(tGps + i * 0.18, 1200 + i * 180, 1400 + i * 180, 0.06, 0.035, 0.1 + i * 0.15);
  }
  // o celular "pigarreia" antes de cada aviso, como o som do leitor de tela
  for (const id of ['c1200', 'c500', 'c200', 'c100', 'c40']) blip(VL(id).t0 - 0.18, 1320, 1320, 0.05, 0.05, 0.35);

  // O APITO da placa a 40 m: três bipes de buzzer, quadrados e agudos, com peso embaixo.
  {
    const t = T.alerta;
    for (let i = 0; i < 3; i++) {
      const ti = t + i * 0.22, o = osc('square', 2700, ti, ti + 0.16);
      const g = ac.createGain(); env(g, ti, 0.003, 0.32, 0.13);
      const bp = ac.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 2700; bp.Q.value = 2;
      o.connect(bp); bp.connect(g); out(g, 0.25, 0.25);
    }
    sub(t, 0.7);
  }
  // a porta do ônibus abre (o ar comprimido) e ele sai no fim
  noiseHit(T.embarque + 0.1, 0.6, 'highpass', 2500, 0.6, 0.14, 0.3, 0.1, 6000);
  passa(T.fim + 0.1, 3.5, 0.06, 1);

  // ---- música ----
  to = 'm';
  const D = ['D3', 'A3', 'Fs4'], G = ['G2', 'D3', 'B3'], Bm = ['B2', 'Fs3', 'D4'], A = ['A2', 'E3', 'Cs4'];
  // a dúvida: uma cama morna e suspensa, que termina sem resolver
  pad(0.2, T.app, ['D3', 'A3', 'E4'], 0.022, { type: 'triangle', cut: 900, att: 1.2, rel: 0.8 });
  pluck(VW('n1', 'qual'), nz('E5'), 0.07, 0.1, 0.9, 1600, 0.5);
  // o pedido: entra um pulso suave em colcheias, que leva até o fim do trajeto
  const prog = [D, Bm, G, A];
  const ini = T.app, fimPulso = T.silencio - 0.2;
  for (let k = 0, t = ini; t < fimPulso; k++, t += BEAT * 4) {
    const c = prog[k % 4], t1 = Math.min(t + BEAT * 4, fimPulso);
    pad(t, t1 + 0.1, c, 0.021, { type: 'triangle', cut: 1000, att: 0.4, rel: 0.3 });
    bass(t, nz(c[0]), 0.09);
    for (let e = 0; e < 8 && t + e * E8 < t1 - 0.05; e++) if (e % 2 === 0 || k > 0) pluck(t + e * E8, nz(c[(e % 3)]) * 2, 0.032 + (e % 4 === 0 ? 0.01 : 0), (e % 2 ? 0.25 : -0.25), 0.25, 2200, 0.2);
  }
  // o silêncio: só um zumbido baixo que cresce até o apito
  drone(T.silencio + 0.7, T.alerta, nz('D2'), 0.006, { att: 0.5, rel: 0.05 });
  // depois do apito: o acorde se abre, cheio, e acompanha o aviso do celular e o embarque
  chime(T.alerta + 0.05, [nz('D5'), nz('Fs5'), nz('A5')], 0.09);
  pad(T.alerta + 0.6, T.embarque + 1.5, ['D3', 'A3', 'D4', 'Fs4'], 0.045, { cut: 1300, att: 0.8, rel: 0.4, send: 0.45 });
  pluck(T.embarque + 0.9, nz('A4'), 0.04, -0.2, 0.6, 1800, 0.4);
  pluck(T.embarque + 1.4, nz('D5'), 0.045, 0.2, 0.8, 1800, 0.4);
  // o logo: um acorde final com o motivo do Muvia (sobe e para no Ré)
  const tLogo = T.fim + 0.6;
  [['Fs4', 0], ['A4', 0.18], ['D5', 0.36]].forEach(([n, dt], i) => pluck(tLogo + dt, nz(n), 0.05, -0.2 + i * 0.2, 0.9, 2000, 0.45));
  pad(tLogo, FIM - 0.05, ['D3', 'A3', 'D4', 'Fs4', 'A4'], 0.014, { cut: 1500, att: 0.6, rel: 1.4, send: 0.5 });
