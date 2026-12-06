// Fotografa as telas reais do app (versão web em video/app-web) para o vídeo.
// A API é simulada com dados reais da parada 3331 (Av. Washington Soares, 1550).
// Uso (na imagem muvia-video): node ferramentas/telas.mjs <pasta de saída>
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { chromium } = require('/usr/local/lib/node_modules/playwright');
const SAIDA = process.argv[2];
const RAIZ = path.resolve('app-web');
fs.mkdirSync(SAIDA, { recursive: true });

// Servidor estático da versão web.
const tipos = { '.html': 'text/html', '.js': 'text/javascript', '.png': 'image/png', '.ico': 'image/x-icon', '.json': 'application/json', '.ttf': 'font/ttf' };
const servidor = http.createServer((req, res) => {
  let arq = path.join(RAIZ, decodeURIComponent(req.url.split('?')[0]));
  if (!arq.startsWith(RAIZ) || !fs.existsSync(arq) || fs.statSync(arq).isDirectory()) arq = path.join(RAIZ, 'index.html');
  res.writeHead(200, { 'Content-Type': tipos[path.extname(arq)] ?? 'application/octet-stream' });
  fs.createReadStream(arq).pipe(res);
}).listen(8000);

const paradas = [
  ['3331', 'AVENIDA WASHINGTON SOARES, 1550', 17],
  ['4188', 'AVENIDA WASHINGTON SOARES, SN', 57],
  ['4192', 'RUA DES FLORIANO BENEVIDES, SN', 124],
  ['3246', 'RUA DOR CARLOS R PAMPLONA, 100', 173],
  ['3244', 'AVENIDA WASHINGTON SOARES, SN', 194],
  ['3333', 'RUA DOR MAXIMIANO DA FONSECA, 1395', 234],
].map(([id_parada, nome, distancia_m]) => ({ id_parada, nome, distancia_m, linhas: ['806'] }));
const linhas = [
  ['41', 'Parangaba/Oliveira Paiva/Papicu'], ['53', 'Messejana/Washington Soares/Papicu'],
  ['627', 'Lagoa Redonda/Papicu'], ['806', 'Édson Queiroz/Papicu/D.Y.Q.'], ['816', 'Édson Queiroz/Centro/TSF'],
].map(([numero, nome]) => ({ numero, nome }));
const onibus = [{ id_onibus: 'BUS-023', numero: '806', linha: 'Édson Queiroz/Papicu/D.Y.Q.', conectado: true }];

// Estado do pedido, trocado entre as fotos.
let pedido = { id: 7, status: 'monitorando', onibus: null };
const navegador = await chromium.launch();
const pagina = await navegador.newPage({ viewport: { width: 412, height: 915 }, deviceScaleFactor: 3 });
await pagina.route('http://api.muvia/**', (rota) => {
  const url = new URL(rota.request().url());
  let corpo;
  if (url.pathname === '/paradas') corpo = paradas;
  else if (url.pathname === '/linhas') corpo = linhas;
  else if (url.pathname === '/onibus') corpo = onibus;
  else corpo = pedido;
  rota.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(corpo) });
});
await pagina.goto('http://localhost:8000');

const foto = async (nome) => {
  await pagina.waitForTimeout(700);
  // No Android, adjustsFontSizeToFit encolhe o título para caber numa linha; a versão web não faz
  // isso e corta com "…". Aqui o título encolhe como no Android.
  await pagina.evaluate(() => {
    for (const el of document.querySelectorAll('[role="heading"]')) {
      let tam = parseFloat(getComputedStyle(el).fontSize);
      while (el.scrollWidth > el.clientWidth && tam > 12) el.style.fontSize = `${(tam -= 0.5)}px`;
    }
  });
  await pagina.screenshot({ path: path.join(SAIDA, `${nome}.png`) });
  console.log(nome);
};
// Na versão web o app age como se o leitor de tela estivesse ligado: um toque já confirma.
const tocar = (texto) => pagina.getByText(texto).first().click();
const esperarTexto = (texto) => pagina.getByText(texto).first().waitFor({ timeout: 15000 });

await esperarTexto('Procurar paradas perto de mim');
await foto('1-inicio');
await tocar('Local de demonstração');
await esperarTexto('Escolha a parada');
await foto('2-paradas');
await tocar(/Washington Soares, 1550/);
await esperarTexto('Escolha a linha');
await foto('3-linhas');
await tocar(/^Linha 806/);
await esperarTexto('Acompanhando');

const distancias = [['4-a-1200', 1210], ['4-b-500', 480], ['4-c-200', 190], ['4-d-100', 95]];
for (const [nome, m] of distancias) {
  pedido = { id: 7, status: 'monitorando', onibus: { ate_a_parada_m: m, paradas_antes: 0, ja_passou: false } };
  await esperarTexto(nome === '4-a-1200' ? 'Ônibus a 1,2 quilômetro.' : `Ônibus a menos de ${nome.split('-')[2]} metros.`);
  await foto(nome);
}
pedido = { id: 7, status: 'concluida', onibus: null };
await esperarTexto('Prepare-se para embarcar');
await foto('5-embarcar');

await navegador.close();
servidor.close();
