// Moldura de todas as telas, pensada para quem não enxerga.
//
// Navegação por toque falado: o primeiro toque diz o que está sob o dedo, o toque seguinte no
// mesmo botão confirma. Sem pressa e sem comando de voz. Com o TalkBack ligado é ele quem faz
// isso (toque para ouvir, toque duplo para ativar), e o app não repete o mecanismo.
import * as Haptics from 'expo-haptics';
import * as Speech from 'expo-speech';
import { ComponentRef, createContext, ReactNode, useContext, useEffect, useId, useRef, useState } from 'react';
import {
  AccessibilityInfo,
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { CORES } from './cores';

export function useLeitorDeTela(): boolean | null {
  const [ligado, setLigado] = useState<boolean | null>(null);
  useEffect(() => {
    AccessibilityInfo.isScreenReaderEnabled().then(setLigado);
    const escuta = AccessibilityInfo.addEventListener('screenReaderChanged', setLigado);
    return () => escuta.remove();
  }, []);
  return ligado;
}

export function falar(texto: string) {
  Speech.stop();
  Speech.speak(texto, { language: 'pt-BR' });
}

const Toque = createContext<{
  leitor: boolean | null;
  selecionado: string | null;
  selecionar: (id: string | null) => void;
}>({ leitor: null, selecionado: null, selecionar: () => {} });

type PropsTela = {
  titulo: string;
  aviso: string;
  // Falada ao abrir a tela, só quando o app é quem fala (sem leitor de tela).
  instrucao?: string;
  // Tela inicial: o logo no lugar do título escrito (o leitor de tela continua ouvindo o título).
  marca?: boolean;
  children: ReactNode;
};

export function Tela({ titulo, aviso, instrucao, marca, children }: PropsTela) {
  const leitor = useLeitorDeTela();
  const [selecionado, selecionar] = useState<string | null>(null);
  const refTitulo = useRef<ComponentRef<typeof Text> | ComponentRef<typeof View> | null>(null);
  const tituloFalado = useRef('');

  // Tela nova: nada fica selecionado e o foco do leitor de tela vai para o título.
  useEffect(() => {
    selecionar(null);
    const espera = setTimeout(() => {
      if (refTitulo.current) AccessibilityInfo.sendAccessibilityEvent(refTitulo.current, 'focus');
    }, 300);
    return () => clearTimeout(espera);
  }, [titulo]);

  // Sem leitor de tela, o próprio app fala. Com ele ligado, ficamos quietos para não haver duas vozes.
  useEffect(() => {
    if (leitor !== false) return;
    const novo = tituloFalado.current !== titulo;
    tituloFalado.current = titulo;
    const tudo = [titulo, aviso, instrucao].filter(Boolean).map((frase) => frase!.replace(/\.$/, ''));
    falar(novo ? `${tudo.join('. ')}.` : aviso);
  }, [leitor, titulo, aviso, instrucao]);

  // Tocar num texto também o lê em voz alta.
  const lerAoTocar = (texto: string) => (leitor === true ? undefined : () => falar(texto));

  return (
    <Toque.Provider value={{ leitor, selecionado, selecionar }}>
      <SafeAreaView style={estilos.fundo}>
        <ScrollView contentContainerStyle={estilos.conteudo}>
          {marca ? (
            <Pressable
              ref={(no) => {
                refTitulo.current = no;
              }}
              accessible
              accessibilityRole="header"
              accessibilityLabel={titulo}
              style={estilos.faixa}
              onPress={lerAoTocar(titulo)}
            >
              <Image source={require('../assets/logo.png')} style={estilos.logo} resizeMode="contain" />
            </Pressable>
          ) : (
            <Text
              ref={(no) => {
                refTitulo.current = no;
              }}
              accessible
              accessibilityRole="header"
              style={estilos.titulo}
              numberOfLines={1}
              adjustsFontSizeToFit
              onPress={lerAoTocar(titulo)}
            >
              {titulo}
            </Text>
          )}
          {/* O TalkBack lê sozinho quando este texto muda. */}
          <Text
            accessibilityLiveRegion="polite"
            style={[estilos.aviso, marca && estilos.avisoDaMarca]}
            numberOfLines={4}
            adjustsFontSizeToFit
            onPress={lerAoTocar(aviso)}
          >
            {aviso}
          </Text>
          <View style={estilos.botoes}>{children}</View>
        </ScrollView>
      </SafeAreaView>
    </Toque.Provider>
  );
}

type PropsBotao = {
  rotulo: string;
  aoTocar: () => void;
  secundario?: boolean;
  desativado?: boolean;
  // Ação inofensiva (só fala): age já no primeiro toque.
  direto?: boolean;
};

export function Botao({ rotulo, aoTocar, secundario, desativado, direto }: PropsBotao) {
  const { leitor, selecionado, selecionar } = useContext(Toque);
  const id = useId();
  const marcado = leitor !== true && selecionado === id;
  // Mesma altura em todas as telas, qualquer que seja o texto: assim o dedo decora onde fica cada
  // posição. Calculada para caberem uns sete botões; texto longo diminui a fonte.
  const { height } = useWindowDimensions();
  const altura = Math.max(72, Math.floor((height - 290) / 7) - 12);

  function tocar() {
    // Com leitor de tela, chegar aqui já é a confirmação (toque duplo).
    if (leitor === true || direto) {
      if (!desativado) aoTocar();
      return;
    }
    if (!marcado) {
      selecionar(id);
      Haptics.selectionAsync();
      falar(desativado ? `${rotulo}. Aguarde.` : rotulo);
      return;
    }
    if (desativado) {
      falar('Aguarde.');
      return;
    }
    selecionar(null);
    Speech.stop();
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    aoTocar();
  }

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={rotulo}
      accessibilityState={{ disabled: !!desativado, selected: marcado }}
      disabled={leitor === true && desativado}
      onPress={tocar}
      style={({ pressed }) => [
        estilos.botao,
        { height: altura },
        secundario && estilos.botaoSecundario,
        marcado && (secundario ? estilos.marcadoSecundario : estilos.marcado),
        (pressed || desativado) && estilos.apagado,
      ]}
    >
      <Text
        style={[
          estilos.textoBotao,
          // Selecionado, o botão inverte as cores (e o texto acompanha).
          marcado !== !!secundario && estilos.textoClaro,
          marcado && !secundario && estilos.textoAmarelo,
        ]}
        numberOfLines={3}
        adjustsFontSizeToFit
        minimumFontScale={0.5}
      >
        {rotulo}
      </Text>
    </Pressable>
  );
}

// Alto contraste e letras grandes para baixa visão. Título, aviso e botões têm altura fixa, para
// nada mudar de lugar quando o texto muda. A borda existe sempre (marcar só troca as cores).
// Na tela inicial, faixa + aviso somam o mesmo que título + aviso nas outras (os botões não saem
// do lugar): 16 de margem + 44 + 16 + 120 = 212 = faixa 118 (colada no topo) + 16 + aviso 62 + 16.
const estilos = StyleSheet.create({
  fundo: { flex: 1, backgroundColor: CORES.preto },
  conteudo: { padding: 16, gap: 16 },
  faixa: {
    height: 118,
    marginTop: -16,
    marginHorizontal: -16,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: CORES.amarelo,
    borderBottomLeftRadius: 32,
    borderBottomRightRadius: 32,
  },
  logo: { width: '80%', height: 82 },
  titulo: {
    color: CORES.branco,
    fontSize: 30,
    lineHeight: 40,
    fontWeight: '800',
    height: 44,
    paddingLeft: 12,
    borderLeftWidth: 6,
    borderLeftColor: CORES.amarelo,
  },
  aviso: { color: CORES.branco, fontSize: 22, lineHeight: 30, height: 120 },
  avisoDaMarca: { height: 62, textAlign: 'center' },
  botoes: { gap: 12 },
  botao: {
    justifyContent: 'center',
    paddingHorizontal: 14,
    paddingVertical: 4,
    borderRadius: 22,
    borderWidth: 4,
    borderColor: CORES.amarelo,
    backgroundColor: CORES.amarelo,
  },
  botaoSecundario: { backgroundColor: CORES.preto, borderColor: CORES.branco },
  marcado: { backgroundColor: CORES.preto },
  marcadoSecundario: { backgroundColor: CORES.amarelo },
  apagado: { opacity: 0.5 },
  textoBotao: { flexShrink: 1, color: CORES.preto, fontSize: 22, fontWeight: '800', textAlign: 'center' },
  textoClaro: { color: CORES.branco },
  textoAmarelo: { color: CORES.amarelo },
});
