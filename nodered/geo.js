// Conta do Muvia sobre o trajeto: onde o ônibus está na rota e qual é a próxima parada.
// Carregado pelo settings.js; nos blocos de função: const geo = global.get('geo').
'use strict';

const M_POR_GRAU = 111194.9;
const FORA_DO_TRAJETO_M = 80;

// Ponto mais próximo de (lat, lon) no segmento a-b, limitado ao pedaço [de, ate] do trajeto.
function noSegmento(a, b, inicio, fim, lat, lon, de, ate) {
    const k = Math.cos(lat * Math.PI / 180);
    const ax = (a[1] - lon) * k * M_POR_GRAU, ay = (a[0] - lat) * M_POR_GRAU;
    const dx = (b[1] - a[1]) * k * M_POR_GRAU, dy = (b[0] - a[0]) * M_POR_GRAU;
    const comprimento = fim - inicio;
    const l2 = dx * dx + dy * dy;
    let t = l2 ? -(ax * dx + ay * dy) / l2 : 0;
    const tMin = comprimento ? Math.max(0, (de - inicio) / comprimento) : 0;
    const tMax = comprimento ? Math.min(1, (ate - inicio) / comprimento) : 1;
    t = Math.min(tMax, Math.max(tMin, t));
    return { m: inicio + t * comprimento, d: Math.hypot(ax + t * dx, ay + t * dy) };
}

// "Encaixa" a posição no trajeto entre os metros `de` e `ate`. Se o trajeto passa duas vezes
// pelo mesmo lugar, vale a primeira passagem.
function encaixar(rota, lat, lon, de = 0, ate = Infinity) {
    const { pontos, acumulado } = rota;
    const candidatos = [];
    for (let i = 1; i < pontos.length; i++) {
        if (acumulado[i] < de || acumulado[i - 1] > ate) continue;
        candidatos.push(noSegmento(pontos[i - 1], pontos[i], acumulado[i - 1], acumulado[i], lat, lon, de, ate));
    }
    if (!candidatos.length) return null;
    const menor = Math.min(...candidatos.map((c) => c.d));
    const primeiro = candidatos.find((c) => c.d <= menor + 15);
    return candidatos
        .filter((c) => c.m >= primeiro.m && c.m <= primeiro.m + 60)
        .reduce((a, b) => (b.d < a.d ? b : a));
}

// pontos: [[lat, lon], ...] do desenho do trajeto; paradas: [{ordem, stop_id, nome, lat, lon}] em ordem.
function prepararRota(pontos, paradas) {
    const acumulado = [0];
    for (let i = 1; i < pontos.length; i++) {
        const k = Math.cos(pontos[i - 1][0] * Math.PI / 180);
        acumulado.push(acumulado[i - 1] + M_POR_GRAU *
            Math.hypot(pontos[i][0] - pontos[i - 1][0], (pontos[i][1] - pontos[i - 1][1]) * k));
    }
    const rota = { pontos, acumulado };
    let anterior = 0;
    rota.paradas = paradas.map((p) => {
        anterior = encaixar(rota, p.lat, p.lon, anterior).m;
        return { ...p, m: anterior };
    });
    return rota;
}

// Posição do ônibus em metros no trajeto. Com a posição anterior, procura perto dela e não anda
// para trás por erro de leitura; se ficar longe demais, procura no trajeto inteiro.
function localizar(rota, lat, lon, anterior) {
    if (anterior != null) {
        const perto = encaixar(rota, lat, lon, anterior - 30, anterior + 500);
        if (perto && perto.d <= FORA_DO_TRAJETO_M) {
            return { m: Math.max(perto.m, anterior), d: perto.d, fora: false };
        }
    }
    const r = encaixar(rota, lat, lon);
    return { ...r, fora: r.d > FORA_DO_TRAJETO_M };
}

// A primeira parada ainda à frente (vale como próxima até 10 m depois dela).
function proximaParada(rota, m) {
    return rota.paradas.find((p) => p.m > m - 10) || null;
}

module.exports = { prepararRota, localizar, proximaParada };
