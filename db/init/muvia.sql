-- Dados do próprio Muvia. Fica fora do schema gtfs para sobreviver a uma reimportação do feed.
-- Rodado por scripts/dados.sh; pode rodar de novo sem apagar nada.
SET client_min_messages = warning;
CREATE SCHEMA IF NOT EXISTS muvia;

-- Em que linha e trajeto cada ônibus está. trajeto é o shape_id do GTFS (-I ida, -V volta).
CREATE TABLE IF NOT EXISTS muvia.onibus (
  id       text PRIMARY KEY,
  route_id text NOT NULL,
  trajeto  text NOT NULL
);

INSERT INTO muvia.onibus (id, route_id, trajeto) VALUES ('BUS-023', '0806', 'shape0806-I')
ON CONFLICT (id) DO NOTHING;

-- Pedidos dos passageiros. Guarda o nome da parada para não depender do feed importado.
CREATE TABLE IF NOT EXISTS muvia.solicitacoes (
  id            int GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  id_usuario    text NOT NULL,
  id_onibus     text NOT NULL REFERENCES muvia.onibus,
  id_parada     text NOT NULL,
  ordem_parada  int  NOT NULL,
  parada        text NOT NULL,
  status        text NOT NULL DEFAULT 'registrada'
                CHECK (status IN ('registrada', 'monitorando', 'alerta_acionado', 'concluida')),
  criada_em     timestamptz NOT NULL DEFAULT now(),
  atualizada_em timestamptz NOT NULL DEFAULT now()
);

-- Quando o alerta saiu (a placa confirma logo em seguida e o status já vira concluida).
ALTER TABLE muvia.solicitacoes ADD COLUMN IF NOT EXISTS alerta_em timestamptz;

-- Em que ônibus cada placa está (uma placa por ônibus). Cadastrar com scripts/placa.sh.
CREATE TABLE IF NOT EXISTS muvia.placas (
  id_placa  text PRIMARY KEY,
  id_onibus text NOT NULL UNIQUE REFERENCES muvia.onibus
);

-- O passageiro pode desistir antes do alerta.
ALTER TABLE muvia.solicitacoes DROP CONSTRAINT IF EXISTS solicitacoes_status_check;
ALTER TABLE muvia.solicitacoes ADD CONSTRAINT solicitacoes_status_check
  CHECK (status IN ('registrada', 'monitorando', 'alerta_acionado', 'concluida', 'cancelada'));

-- Pedido esquecido: o Node-RED encerra o que passou do tempo sem alerta (ver "expira pedidos" no fluxo).
ALTER TABLE muvia.solicitacoes DROP CONSTRAINT IF EXISTS solicitacoes_status_check;
ALTER TABLE muvia.solicitacoes ADD CONSTRAINT solicitacoes_status_check
  CHECK (status IN ('registrada', 'monitorando', 'alerta_acionado', 'concluida', 'cancelada', 'expirada'));
