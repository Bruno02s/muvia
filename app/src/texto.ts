// Textos pensados para serem ouvidos (TalkBack ou voz do aparelho), não só lidos.
import type { Pedido } from './api';

const ABREVIACOES: Record<string, string> = {
  AV: 'Avenida', DR: 'Doutor', DOR: 'Doutor', ENG: 'Engenheiro', DES: 'Desembargador', PROF: 'Professor',
  CEL: 'Coronel', CAP: 'Capitão', GOV: 'Governador', SEN: 'Senador', DEP: 'Deputado', PE: 'Padre',
  CJ: 'Conjunto', BL: 'Bloco',
};
const MINUSCULAS = new Set(['de', 'da', 'do', 'das', 'dos', 'e']);

// "RUA DOR CARLOS R PAMPLONA, SN" -> "Rua Doutor Carlos R Pamplona, sem número"
export function nomeDaParada(nome: string): string {
  return nome
    .replace(/\bS\s*\/\s*N[º°]?|\bSN\b/gi, 'sem número')
    .split(' ')
    .map((palavra, i) => {
      if (palavra === 'sem' || palavra.startsWith('número')) return palavra;
      const [, miolo, resto] = /^([^.,]*)(.*)$/.exec(palavra)!;
      const extensa = ABREVIACOES[miolo.toUpperCase()];
      if (extensa) return extensa + resto.replace(/^\./, '');
      const baixa = miolo.toLowerCase();
      if (i > 0 && MINUSCULAS.has(baixa)) return baixa + resto;
      return baixa.charAt(0).toUpperCase() + baixa.slice(1) + resto;
    })
    .join(' ');
}

export function distancia(metros: number): string {
  if (metros < 15) return 'bem perto';
  return `a ${metros < 100 ? Math.round(metros / 10) * 10 : Math.round(metros / 50) * 50} metros`;
}

export const nomeDaLinha = (linha: string) => linha.split('/').join(', ');

// Ao achar um ônibus a caminho, o passageiro ouve a distância dele. Depois é avisado a cada 500
// metros, a 200, a 100 e a 50, que é quando o motorista é alertado (ALERTA_DISTANCIA_M no Node-RED;
// mude os dois juntos).
const PASSO_M = 500;
const FINAIS_M = [100, 200]; // do menor para o maior
const PERTO_M = 50;
const marco = (metros: number) =>
  FINAIS_M.find((m) => metros <= m) ?? Math.ceil(metros / PASSO_M) * PASSO_M;

// 480 -> "480 metros"; 1500 -> "1,5 quilômetro"; 2340 -> "2,3 quilômetros"
export function medida(metros: number): string {
  const dezenas = Math.round(metros / 10) * 10;
  if (dezenas < 1000) return `${dezenas} metros`;
  const km = Math.round(metros / 100) / 10;
  return `${String(km).replace('.', ',')} ${km < 2 ? 'quilômetro' : 'quilômetros'}`;
}

// Em que ponto o pedido está. Só vale um aviso novo quando isto avança (ver mudou).
export type Momento = { fase: string; marco: number };

export function momento(pedido: Pedido): Momento {
  const o = pedido.onibus;
  if (pedido.status !== 'registrada' && pedido.status !== 'monitorando') return { fase: pedido.status, marco: 0 };
  // Sem posição ou já depois da parada: para o passageiro é a mesma coisa, não há ônibus vindo.
  if (!o || o.ja_passou || o.ate_a_parada_m == null) return { fase: 'sem-onibus', marco: 0 };
  return { fase: 'chegando', marco: marco(o.ate_a_parada_m) };
}

// Um GPS oscilando em volta de um marco não repete o aviso: a distância só conta quando diminui.
export const mudou = (antes: Momento | null, agora: Momento) =>
  !antes || agora.fase !== antes.fase || agora.marco < antes.marco;

// primeira: ônibus que acabou de aparecer; diz a distância dele em vez do marco.
export function situacao(pedido: Pedido, primeira = false): string {
  const perto = `Ônibus a menos de ${PERTO_M} metros.`;
  if (pedido.status === 'concluida') return `${perto} Motorista avisado.`;
  if (pedido.status === 'cancelada') return 'Pedido cancelado.';
  // O servidor encerra o pedido que passa de uma hora sem o ônibus chegar.
  if (pedido.status === 'expirada') return 'Pedido encerrado após uma hora sem ônibus. Faça um novo pedido.';
  if (pedido.status === 'alerta_acionado') return `${perto} Avisando o motorista.`;
  const o = pedido.onibus;
  if (!o || o.ja_passou || o.ate_a_parada_m == null) {
    return 'Não há ônibus a caminho no momento. Aguarde a próxima partida do terminal.';
  }
  if (primeira) return `Ônibus a ${medida(o.ate_a_parada_m)}.`;
  return `Ônibus a menos de ${medida(marco(o.ate_a_parada_m))}.`;
}
