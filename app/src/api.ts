// Chamadas à API do Muvia (Node-RED).
import Constants from 'expo-constants';

export type Parada = { id_parada: string; nome: string; distancia_m: number; linhas: string[] };
export type Onibus = { id_onibus: string; numero: string; linha: string; conectado: boolean };
export type Status = 'registrada' | 'monitorando' | 'alerta_acionado' | 'concluida' | 'cancelada' | 'expirada';
export type Pedido = {
  id: number;
  status: Status;
  onibus?: { ate_a_parada_m: number | null; paradas_antes: number | null; ja_passou: boolean } | null;
};
export type Linha = { numero: string; nome: string };
export type Posicao = { lat: number; lon: number; precisao_m?: number | null };

// Em desenvolvimento, o proxy roda no mesmo PC que serve o app (ver docker-compose.yml).
const pc = Constants.expoConfig?.hostUri?.split(':')[0] ?? 'localhost';
const BASE = process.env.EXPO_PUBLIC_API_URL ?? `http://${pc}:8091`;

async function chamar<T>(caminho: string, metodo = 'GET', corpo?: object): Promise<T> {
  const controle = new AbortController();
  const limite = setTimeout(() => controle.abort(), 10000);
  try {
    const resposta = await fetch(BASE + caminho, {
      method: metodo,
      signal: controle.signal,
      headers: {
        Authorization: `Bearer ${process.env.EXPO_PUBLIC_API_TOKEN ?? ''}`,
        ...(corpo ? { 'Content-Type': 'application/json' } : {}),
      },
      body: corpo ? JSON.stringify(corpo) : undefined,
    });
    if (!resposta.ok) throw new Error(`HTTP ${resposta.status}`);
    return (await resposta.json()) as T;
  } finally {
    clearTimeout(limite);
  }
}

export const RAIO_M = 1000;

// Todas as paradas próximas aparecem. A API devolve no máximo 20 por consulta, por isso a segunda
// busca: sem ela, uma parada mais distante onde dá para avisar o motorista sumiria da lista.
export async function paradasPerto({ lat, lon }: Posicao): Promise<Parada[]> {
  const busca = `/paradas?lat=${lat}&lon=${lon}&raio=${RAIO_M}`;
  const [todas, comMuvia] = await Promise.all([chamar<Parada[]>(busca), chamar<Parada[]>(`${busca}&com_onibus=1`)]);
  const unidas = new Map([...todas, ...comMuvia].map((p) => [p.id_parada, p]));
  return [...unidas.values()].sort((a, b) => a.distancia_m - b.distancia_m);
}

export const onibusNaParada = (idParada: string) => chamar<Onibus[]>(`/onibus?parada=${encodeURIComponent(idParada)}`);

export const linhasDaParada = (idParada: string) => chamar<Linha[]>(`/linhas?parada=${encodeURIComponent(idParada)}`);

export const criarPedido = (idOnibus: string, idParada: string) =>
  chamar<Pedido>('/solicitacoes', 'POST', { id_usuario: 'app-muvia', id_onibus: idOnibus, id_parada: idParada });

export const lerPedido = (id: number) => chamar<Pedido>(`/solicitacoes/${id}`);

export const cancelarPedido = (id: number) => chamar<Pedido>(`/solicitacoes/${id}`, 'DELETE');
