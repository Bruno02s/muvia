// Percorre o app pelos papéis e rótulos, que é o que o leitor de tela enxerga.
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import * as Location from 'expo-location';
import * as Speech from 'expo-speech';
import { AccessibilityInfo, StyleSheet } from 'react-native';

import App from '../App';
import { Momento, momento, mudou, nomeDaParada, situacao } from '../src/texto';

jest.mock('expo-location', () => ({
  Accuracy: { High: 4 },
  requestForegroundPermissionsAsync: jest.fn(),
  getCurrentPositionAsync: jest.fn(),
}));
jest.mock('expo-speech', () => ({ speak: jest.fn(), stop: jest.fn() }));
jest.mock('expo-haptics', () => ({
  ImpactFeedbackStyle: {},
  NotificationFeedbackType: {},
  impactAsync: jest.fn(),
  selectionAsync: jest.fn(),
  notificationAsync: jest.fn(),
}));
jest.mock('expo-keep-awake', () => ({ useKeepAwake: jest.fn() }));
jest.mock('react-native-safe-area-context', () => require('react-native-safe-area-context/jest/mock').default);

const parada = (id: string, nome: string, distancia_m: number) => ({ id_parada: id, nome, distancia_m, linhas: ['806'] });
const onibus = { id_onibus: 'BUS-023', numero: '806', linha: 'Édson Queiroz/Papicu', conectado: true };

let statusDoPedido = 'monitorando';
let semOnibus = false;
const chamadas: string[] = [];

beforeEach(() => {
  chamadas.length = 0;
  statusDoPedido = 'monitorando';
  semOnibus = false;
  jest.mocked(Speech.speak).mockClear();
  jest.spyOn(AccessibilityInfo, 'isScreenReaderEnabled').mockResolvedValue(true);
  jest.spyOn(AccessibilityInfo, 'sendAccessibilityEvent').mockImplementation(() => {});
  globalThis.fetch = jest.fn(async (url: string, opcoes: RequestInit) => {
    const caminho = url.replace(/^https?:\/\/[^/]+/, '');
    chamadas.push(`${opcoes.method} ${caminho} ${opcoes.body ?? ''}`.trim());
    let corpo: unknown;
    if (caminho.startsWith('/paradas')) {
      const comMuvia = parada('3331', 'AVENIDA WASHINGTON SOARES, 1550', 17);
      const outras = [10, 30, 40, 50, 60, 70].map((m) => parada(`${m}`, `RUA DA CASA, ${m}`, m));
      corpo = caminho.includes('com_onibus=1') ? [comMuvia] : [comMuvia, ...outras];
    } else if (caminho.startsWith('/linhas')) {
      corpo = [{ numero: '41', nome: 'Parangaba/Oliveira Paiva' }, { numero: '806', nome: 'Édson Queiroz/Papicu' }];
    } else if (caminho.startsWith('/onibus')) {
      corpo = caminho.endsWith('3331') ? [onibus] : [];
    } else {
      const o = { ate_a_parada_m: 180, paradas_antes: 0, ja_passou: false };
      corpo = { id: 7, status: opcoes.method === 'DELETE' ? 'cancelada' : statusDoPedido, onibus: semOnibus ? null : o };
    }
    return { ok: true, status: 200, json: async () => corpo };
  }) as unknown as typeof fetch;
});

const SEM_ONIBUS = 'Não há ônibus a caminho no momento. Aguarde a próxima partida do terminal.';
const botao = (nome: RegExp) => screen.findByRole('button', { name: nome });

async function pedirOnibus() {
  await render(<App />);
  await fireEvent.press(await botao(/demonstração/));
  await fireEvent.press(await botao(/Washington Soares, 1550, a 20 metros$/));
  await fireEvent.press(await botao(/^Linha 806, Édson Queiroz, Papicu$/));
}

test('mostra todas as paradas próximas, sem termos internos', async () => {
  await render(<App />);
  await fireEvent.press(await botao(/demonstração/));
  await botao(/Washington Soares, 1550, a 20 metros$/);
  await botao(/Rua da Casa, 10, bem perto$/);
  expect(chamadas.filter((c) => c.includes('/paradas?'))).toHaveLength(2);
  expect(chamadas.join()).toContain('raio=1000&com_onibus=1');
  expect(screen.queryByRole('button', { name: /ônibus Muvia|Linha|806/i })).toBeNull();

  // Cinco por vez; o resto aparece em "Mais paradas".
  expect(screen.queryByRole('button', { name: /Rua da Casa, 60/ })).toBeNull();
  await fireEvent.press(await botao(/Mais paradas/));
  await botao(/Rua da Casa, 70/);

  // Dentro da parada aparecem as linhas; sem ônibus do Muvia, explica e não faz pedido.
  await fireEvent.press(await botao(/Rua da Casa, 10,/));
  await screen.findByText(/2 linhas passam aqui\./);
  await fireEvent.press(await botao(/^Linha 41, Parangaba, Oliveira Paiva$/));
  await screen.findByText(/não está disponível na linha 41\. Nenhum pedido foi feito/);
  expect(chamadas.some((c) => c.startsWith('POST'))).toBe(false);
  await fireEvent.press(await botao(/Voltar/));
  await botao(/Rua da Casa, 70/);
  await screen.unmount();
});

test('todos os botões têm o mesmo tamanho, com texto curto ou longo', async () => {
  const alturas = () => screen.getAllByRole('button').map((b) => StyleSheet.flatten(b.props.style).height);
  await render(<App />);
  await botao(/Procurar paradas perto de mim/);
  const vistas = alturas();
  await fireEvent.press(await botao(/demonstração/));
  await botao(/Washington Soares/);
  vistas.push(...alturas());
  await fireEvent.press(await botao(/Washington Soares/));
  await botao(/^Linha 806,/);
  vistas.push(...alturas());
  expect(vistas[0]).toBeGreaterThanOrEqual(72);
  expect(new Set(vistas).size).toBe(1);
  await screen.unmount();
});

test('faz o pedido e avisa quando o alerta toca', async () => {
  statusDoPedido = 'concluida';
  await pedirOnibus();
  expect(await screen.findByText('Ônibus a menos de 50 metros. Motorista avisado.')).toBeTruthy();
  expect(chamadas).toContain(
    'POST /solicitacoes {"id_usuario":"app-muvia","id_onibus":"BUS-023","id_parada":"3331"}',
  );
  await fireEvent.press(await botao(/Novo pedido/));
  await botao(/Procurar paradas perto de mim/);
  await screen.unmount();
});

test('pedido expirado pelo servidor encerra o acompanhamento', async () => {
  statusDoPedido = 'expirada';
  await pedirOnibus();
  expect(await screen.findByText('Pedido encerrado após uma hora sem ônibus. Faça um novo pedido.')).toBeTruthy();
  await botao(/Novo pedido/);
  await screen.unmount();
});

test('cancelar o pedido avisa o servidor e volta ao início', async () => {
  await pedirOnibus();
  await screen.findByText('Ônibus a 180 metros.');
  await fireEvent.press(await botao(/Cancelar pedido/));
  await screen.findByText('Pedido cancelado.');
  expect(chamadas).toContain('DELETE /solicitacoes/7');
  await screen.unmount();
});

test('com leitor de tela o app não fala sozinho; sem leitor, fala', async () => {
  await pedirOnibus();
  await screen.findByText(/Ônibus a 180 metros/);
  expect(Speech.speak).not.toHaveBeenCalled();
  expect(screen.queryByRole('button', { name: /Repetir/ })).toBeNull();
  await screen.unmount();

  jest.spyOn(AccessibilityInfo, 'isScreenReaderEnabled').mockResolvedValue(false);
  await render(<App />);
  await waitFor(() => expect(Speech.speak).toHaveBeenCalledWith(expect.stringContaining('Muvia'), { language: 'pt-BR' }));
  await screen.unmount();
});

test('sem leitor de tela, o primeiro toque só fala e o toque seguinte confirma', async () => {
  jest.spyOn(AccessibilityInfo, 'isScreenReaderEnabled').mockResolvedValue(false);
  await render(<App />);
  await waitFor(() => expect(Speech.speak).toHaveBeenCalledWith(expect.stringContaining('Toque de novo'), expect.anything()));
  const demo = await botao(/demonstração/);
  const gps = await botao(/Procurar paradas perto de mim/);
  const falado = () => jest.mocked(Speech.speak).mock.lastCall?.[0];

  await fireEvent.press(demo);
  expect(falado()).toBe('Local de demonstração');
  expect(chamadas).toHaveLength(0);

  // Tocar em outro botão só muda a seleção; voltar ao primeiro exige dois toques de novo.
  await fireEvent.press(gps);
  expect(falado()).toBe('Procurar paradas perto de mim');
  await fireEvent.press(demo);
  expect(chamadas).toHaveLength(0);

  await fireEvent.press(demo);
  await botao(/Washington Soares/);
  expect(chamadas.length).toBeGreaterThan(0);

  // Tela nova: nada vem selecionado.
  const parada_ = await botao(/Washington Soares/);
  await fireEvent.press(parada_);
  expect(screen.queryByRole('button', { name: /^Linha 806, Édson/ })).toBeNull();
  await fireEvent.press(parada_);
  await botao(/^Linha 806, Édson/);
  await screen.unmount();
});

test('sem permissão de localização, explica o que fazer', async () => {
  jest.mocked(Location.requestForegroundPermissionsAsync).mockResolvedValue({ granted: false } as never);
  await render(<App />);
  await fireEvent.press(await botao(/Procurar paradas perto de mim/));
  await screen.findByText(/Libere a localização/);
  await screen.unmount();
});

test('textos feitos para serem ouvidos', () => {
  expect(nomeDaParada('RUA DOR CARLOS R PAMPLONA, 100')).toBe('Rua Doutor Carlos R Pamplona, 100');
  expect(nomeDaParada('AVENIDA ENG SANTANA JUNIOR, SN')).toBe('Avenida Engenheiro Santana Junior, sem número');
  expect(nomeDaParada('RUA XIV JAO ESMEC, S/Nº')).toBe('Rua Xiv Jao Esmec, sem número');
  expect(nomeDaParada('PRAÇA TERMINAL DO PAPICU, S/N')).toBe('Praça Terminal do Papicu, sem número');
  const em = (paradas_antes: number, ate_a_parada_m: number) =>
    situacao({ id: 1, status: 'monitorando', onibus: { paradas_antes, ate_a_parada_m, ja_passou: false } });
  expect(em(2, 730)).toBe('Ônibus a menos de 1 quilômetro.');
  expect(em(1, 260)).toBe('Ônibus a menos de 500 metros.');
});

test('diz a distância do ônibus, depois avisa a cada 500 metros, a 200, a 100 e a 50', () => {
  let anterior: Momento | null = null;
  const avisos: string[] = [];
  const chega = (status: 'monitorando' | 'concluida', ate_a_parada_m: number) => {
    const pedido = { id: 1, status, onibus: { paradas_antes: 0, ate_a_parada_m, ja_passou: false } };
    if (!mudou(anterior, momento(pedido))) return;
    avisos.push(situacao(pedido, anterior?.fase !== 'chegando'));
    anterior = momento(pedido);
  };
  // 1020 oscila de volta depois de 990: não repete.
  for (const m of [2340, 2100, 1990, 1400, 1200, 1020, 990, 1020, 700, 501, 500, 300, 201, 200, 150, 101, 100, 60, 51]) chega('monitorando', m);
  chega('concluida', 50);
  expect(avisos).toEqual([
    'Ônibus a 2,3 quilômetros.',
    'Ônibus a menos de 2 quilômetros.',
    'Ônibus a menos de 1,5 quilômetro.',
    'Ônibus a menos de 1 quilômetro.',
    'Ônibus a menos de 500 metros.',
    'Ônibus a menos de 200 metros.',
    'Ônibus a menos de 100 metros.',
    'Ônibus a menos de 50 metros. Motorista avisado.',
  ]);
});

test('sem ônibus vindo, avisa só depois de algumas consultas', async () => {
  semOnibus = true;
  await pedirOnibus();
  // Entra na tela calado: nada de "pedido enviado" antes de saber do ônibus.
  await screen.findByText('Acompanhando');
  expect(screen.queryByText(/Pedido enviado/)).toBeNull();
  expect(screen.queryByText(SEM_ONIBUS)).toBeNull();
  await screen.findByText(SEM_ONIBUS, {}, { timeout: 6000 });
  await screen.unmount();

  const passou = { id: 1, status: 'monitorando' as const, onibus: { paradas_antes: null, ate_a_parada_m: null, ja_passou: true } };
  expect(situacao(passou)).toBe(SEM_ONIBUS);
}, 10000);
