// Acompanha o pedido até o alerta tocar no ônibus.
import * as Haptics from 'expo-haptics';
import { useKeepAwake } from 'expo-keep-awake';
import { useEffect, useRef, useState } from 'react';
import { Vibration } from 'react-native';

import { cancelarPedido, lerPedido } from './api';
import { Botao, falar, Tela, useLeitorDeTela } from './Tela';
import { Momento, momento, mudou, situacao } from './texto';

type Props = { idPedido: number; aoSair: (aviso: string) => void };

export function Acompanhamento({ idPedido, aoSair }: Props) {
  // Se a tela apagar, o app para de consultar e o passageiro deixa de ser avisado.
  useKeepAwake();
  const leitor = useLeitorDeTela();
  // Nada é anunciado só por entrar na tela: o primeiro aviso já traz a situação do ônibus.
  const [aviso, setAviso] = useState('');
  const [encerrado, setEncerrado] = useState<'concluida' | 'cancelada' | 'expirada' | null>(null);
  const [cancelando, setCancelando] = useState(false);
  const falhas = useRef(0);

  useEffect(() => {
    if (encerrado) return;
    let ativo = true;
    let espera: ReturnType<typeof setTimeout>;
    let anterior: Momento | null = null;
    let semOnibus = 0;
    async function consultar() {
      try {
        const pedido = await lerPedido(idPedido);
        if (!ativo) return;
        falhas.current = 0;
        const agora = momento(pedido);
        // Logo após o pedido o servidor ainda não tem a posição: só diz que não há ônibus na
        // terceira consulta seguida sem ele.
        semOnibus = agora.fase === 'sem-onibus' ? semOnibus + 1 : 0;
        if ((semOnibus === 0 || semOnibus >= 3) && mudou(anterior, agora)) {
          setAviso(situacao(pedido, anterior?.fase !== 'chegando'));
          anterior = agora;
          if (pedido.status === 'concluida') Vibration.vibrate([0, 600, 200, 600, 200, 600]);
          else Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
        }
        if (pedido.status === 'concluida' || pedido.status === 'cancelada' || pedido.status === 'expirada') {
          setEncerrado(pedido.status);
          return;
        }
      } catch {
        if (!ativo) return;
        falhas.current += 1;
        if (falhas.current === 3) {
          anterior = null;
          setAviso('Sem conexão. Continuo tentando.');
          Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
        }
      }
      espera = setTimeout(consultar, 2000);
    }
    consultar();
    return () => {
      ativo = false;
      clearTimeout(espera);
    };
  }, [idPedido, encerrado]);

  async function cancelar() {
    setCancelando(true);
    try {
      await cancelarPedido(idPedido);
      aoSair('Pedido cancelado.');
    } catch {
      setCancelando(false);
      setAviso('Não cancelado. Tente de novo.');
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
    }
  }

  return (
    <Tela
      titulo={encerrado === 'concluida' ? 'Prepare-se para embarcar' : encerrado ? 'Pedido encerrado' : 'Acompanhando'}
      aviso={aviso}
    >
      {encerrado ? (
        <Botao rotulo="Novo pedido" aoTocar={() => aoSair('')} />
      ) : (
        <>
          {/* Com leitor de tela, basta passar o dedo no aviso para ouvir de novo. */}
          {leitor === false && <Botao rotulo="Repetir" direto aoTocar={() => falar(aviso || 'Aguarde.')} />}
          <Botao rotulo="Cancelar pedido" secundario desativado={cancelando} aoTocar={cancelar} />
        </>
      )}
    </Tela>
  );
}
