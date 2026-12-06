// SÓ PARA DESENVOLVIMENTO. O Expo Go não confia na CA do Muvia, então o celular fala HTTP com
// este proxy, e ele fala HTTPS (conferindo o certificado) com o Node-RED. O token continua sendo
// exigido pelo Node-RED, mas passa sem criptografia entre o celular e o PC: use só em rede sua.
import fs from 'node:fs';
import http from 'node:http';
import https from 'node:https';

const alvo = new URL(process.env.API_ALVO);
const ca = fs.readFileSync('/certs/muvia-ca.crt');

// Só o que o app usa; o editor do Node-RED não passa por aqui.
const permitido = (metodo, caminho) =>
  (metodo === 'GET' && /^\/(paradas|linhas|onibus|solicitacoes\/\d+)$/.test(caminho)) ||
  (metodo === 'POST' && caminho === '/solicitacoes') ||
  (metodo === 'DELETE' && /^\/solicitacoes\/\d+$/.test(caminho));

http
  .createServer((req, res) => {
    const url = new URL(req.url, 'http://proxy');
    if (!permitido(req.method, url.pathname)) {
      res.writeHead(404).end();
      return;
    }
    const headers = {};
    for (const h of ['authorization', 'content-type', 'content-length']) {
      if (req.headers[h]) headers[h] = req.headers[h];
    }
    const envio = https.request(
      { hostname: alvo.hostname, port: alvo.port, path: url.pathname + url.search, method: req.method, headers, ca },
      (resposta) => {
        res.writeHead(resposta.statusCode, { 'content-type': resposta.headers['content-type'] ?? 'application/json' });
        resposta.pipe(res);
      },
    );
    envio.setTimeout(8000, () => envio.destroy(new Error('tempo esgotado')));
    envio.on('error', (erro) => {
      console.error(`${req.method} ${url.pathname}: ${erro.message}`);
      if (!res.headersSent) res.writeHead(502, { 'content-type': 'application/json' });
      res.end(JSON.stringify({ erro: 'Node-RED indisponível' }));
    });
    req.pipe(envio);
  })
  .listen(8091, () => console.log(`proxy na porta 8091 -> ${alvo.origin}`));
