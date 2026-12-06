// =====================================================================
//  CÂMERAS E CORES DE CADA CENA (kit/morph.js). Sem pontes: as cenas se ligam por cortes na pausa da voz.
// =====================================================================
const ERA_BG = [COR.ceu, COR.ceu, PAL.mint, PAL.navy, COR.ceu, COR.ceu, PAL.mint, COR.ceu, COR.ceu];
function pieceCam(era, t) {
  if (era === 1) return camOf({ z: 1.25, p: [700, 700], to: [820, 640] });   // mais perto dela quando o ônibus passa
  // depois do pedido, a câmera chega devagar no celular dela
  if (era === 2) { const k = EZ.io(seg(t, VW('n3', 'pedido'), T.tecnologia)); return camOf({ z: 1 + 0.18 * k, p: [1010, 520], to: [lerp(1010, 960, k), 520] }); }
  // o aviso de embarque: aproxima do celular e do cartão com o texto
  if (era === 6) { const k = EZ.io(seg(t, T.celular, T.embarque)); return camOf({ z: 1 + 0.15 * k, p: [1300, 600], to: [lerp(1300, 1180, k), lerp(600, 560, k)] }); }
  return null;
}
const BRIDGES = [];
