// Muvia: avisar o ônibus que há um passageiro com deficiência visual esperando na parada.
// Fluxo: procurar paradas -> escolher a parada -> escolher a linha -> acompanhar.
import * as Haptics from 'expo-haptics';
import * as Location from 'expo-location';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { BackHandler } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { Acompanhamento } from './src/Acompanhamento';
import {
  criarPedido,
  Linha,
  linhasDaParada,
  Onibus,
  onibusNaParada,
  Parada,
  paradasPerto,
  Posicao,
} from './src/api';
import { Botao, Tela } from './src/Tela';
import { distancia, nomeDaLinha, nomeDaParada } from './src/texto';

// Parada de teste da linha 806, para demonstrar longe do local.
const DEMONSTRACAO: Posicao = { lat: -3.7733, lon: -38.4816 };
const POR_VEZ = 5; // paradas mostradas a cada "Mais paradas"
const BOAS_VINDAS = 'Peça o seu ônibus.';
const COMO_TOCAR = 'Toque para ouvir. Toque de novo para confirmar.';

// onibus: o ônibus equipado que atende a linha nesta parada, se houver.
type LinhaNaParada = Linha & { onibus?: Onibus };

type Etapa =
  | { tela: 'inicio' }
  | { tela: 'paradas'; paradas: Parada[]; mostrar: number }
  | { tela: 'linhas'; paradas: Parada[]; mostrar: number; parada: Parada; linhas: LinhaNaParada[] }
  | { tela: 'acompanhando'; idPedido: number };

async function posicaoAtual(): Promise<Posicao> {
  const { granted } = await Location.requestForegroundPermissionsAsync();
  if (!granted) throw new Error('sem-permissao');
  const limite = new Promise<never>((_, rejeitar) => setTimeout(() => rejeitar(new Error('sem-sinal')), 15000));
  const { coords } = await Promise.race([
    Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High }),
    limite,
  ]);
  return { lat: coords.latitude, lon: coords.longitude, precisao_m: coords.accuracy };
}

export default function App() {
  const [etapa, setEtapa] = useState<Etapa>({ tela: 'inicio' });
  const [aviso, setAviso] = useState(BOAS_VINDAS);
  const [ocupado, setOcupado] = useState(false);

  function ir(nova: Etapa, texto: string) {
    setEtapa(nova);
    setAviso(texto);
  }
  const inicio = (texto = BOAS_VINDAS) => ir({ tela: 'inicio' }, texto || BOAS_VINDAS);

  function erro(texto: string) {
    setAviso(texto);
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
  }

  // Botão voltar do Android: volta um passo. Durante o acompanhamento não sai sem cancelar.
  useEffect(() => {
    const escuta = BackHandler.addEventListener('hardwareBackPress', () => {
      if (etapa.tela === 'inicio') return false;
      if (etapa.tela === 'paradas') inicio();
      if (etapa.tela === 'linhas') escolherParadas(etapa.paradas, etapa.mostrar);
      if (etapa.tela === 'acompanhando') setAviso('Para sair, cancele o pedido.');
      return true;
    });
    return () => escuta.remove();
  });

  function escolherParadas(paradas: Parada[], mostrar = POR_VEZ, atencao = '') {
    const vistas = paradas.slice(0, mostrar);
    const quantas = vistas.length === 1 ? '1 parada' : `${vistas.length} paradas`;
    ir({ tela: 'paradas', paradas, mostrar }, `${quantas}, da mais perto para a mais longe.${atencao}`);
  }

  async function abrirParada(paradas: Parada[], mostrar: number, parada: Parada) {
    setOcupado(true);
    try {
      const [todas, equipados] = await Promise.all([
        linhasDaParada(parada.id_parada),
        onibusNaParada(parada.id_parada),
      ]);
      // As linhas que dá para pedir vêm primeiro; o resto, em ordem de número.
      const linhas = todas
        .map((l) => {
          const daLinha = equipados.filter((o) => o.numero === l.numero);
          return { ...l, onibus: daLinha.find((o) => o.conectado) ?? daLinha[0] };
        })
        .sort((a, b) => Number(!a.onibus) - Number(!b.onibus) || a.numero.localeCompare(b.numero, 'pt', { numeric: true }));
      const quantas = linhas.length === 1 ? '1 linha passa aqui' : `${linhas.length} linhas passam aqui`;
      ir(
        { tela: 'linhas', paradas, mostrar, parada, linhas },
        `Parada ${nomeDaParada(parada.nome)}. ${quantas}.`,
      );
    } catch {
      erro('Sem conexão. Tente de novo.');
    }
    setOcupado(false);
  }

  function escolherLinha(parada: Parada, linha: LinhaNaParada) {
    if (linha.onibus) pedir(parada, linha.onibus);
    else erro(`O aviso ao motorista ainda não está disponível na linha ${linha.numero}. Nenhum pedido foi feito.`);
  }

  async function procurar(origem: () => Promise<Posicao>) {
    setOcupado(true);
    setAviso('Procurando.');
    let posicao: Posicao;
    try {
      posicao = await origem();
    } catch (e) {
      setOcupado(false);
      erro(
        e instanceof Error && e.message === 'sem-permissao'
          ? 'Libere a localização nos ajustes do celular.'
          : 'Sem localização. Ative o GPS.',
      );
      return;
    }
    try {
      const paradas = await paradasPerto(posicao);
      const imprecisa = (posicao.precisao_m ?? 0) > 100 ? ' Localização imprecisa.' : '';
      if (paradas.length) escolherParadas(paradas, POR_VEZ, imprecisa);
      else erro(`Nenhuma parada a até 1 quilômetro.${imprecisa}`);
    } catch {
      erro('Sem conexão. Tente de novo.');
    }
    setOcupado(false);
  }

  async function pedir(parada: Parada, onibus: Onibus) {
    setOcupado(true);
    setAviso('Enviando.');
    try {
      const pedido = await criarPedido(onibus.id_onibus, parada.id_parada);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      setEtapa({ tela: 'acompanhando', idPedido: pedido.id });
    } catch {
      erro('Pedido não enviado. Tente de novo.');
    }
    setOcupado(false);
  }

  function telaAtual() {
    if (etapa.tela === 'acompanhando') {
      return <Acompanhamento idPedido={etapa.idPedido} aoSair={inicio} />;
    }
    if (etapa.tela === 'paradas') {
      const { paradas, mostrar } = etapa;
      return (
        <Tela titulo="Escolha a parada" aviso={aviso}>
          {paradas.slice(0, mostrar).map((p) => (
            <Botao
              key={p.id_parada}
              rotulo={`${nomeDaParada(p.nome)}, ${distancia(p.distancia_m)}`}
              desativado={ocupado}
              aoTocar={() => abrirParada(paradas, mostrar, p)}
            />
          ))}
          {paradas.length > mostrar && (
            <Botao rotulo="Mais paradas" secundario aoTocar={() => escolherParadas(paradas, mostrar + POR_VEZ)} />
          )}
          <Botao rotulo="Voltar" secundario aoTocar={() => inicio()} />
        </Tela>
      );
    }
    if (etapa.tela === 'linhas') {
      const { parada, paradas, mostrar, linhas } = etapa;
      return (
        <Tela titulo="Escolha a linha" aviso={aviso}>
          {linhas.map((l) => (
            <Botao
              key={l.numero}
              rotulo={`Linha ${l.numero}, ${nomeDaLinha(l.nome)}`}
              desativado={ocupado}
              aoTocar={() => escolherLinha(parada, l)}
            />
          ))}
          <Botao rotulo="Voltar" secundario desativado={ocupado} aoTocar={() => escolherParadas(paradas, mostrar)} />
        </Tela>
      );
    }
    return (
      <Tela titulo="Muvia" aviso={aviso} instrucao={COMO_TOCAR} marca>
        <Botao rotulo="Procurar paradas perto de mim" desativado={ocupado} aoTocar={() => procurar(posicaoAtual)} />
        <Botao
          rotulo="Local de demonstração"
          secundario
          desativado={ocupado}
          aoTocar={() => procurar(async () => DEMONSTRACAO)}
        />
      </Tela>
    );
  }

  return (
    <SafeAreaProvider>
      <StatusBar style="light" />
      {telaAtual()}
    </SafeAreaProvider>
  );
}
