// Faz o chromium.launch() das ferramentas usar o Chromium instalado na imagem.
const { chromium } = require('/usr/local/lib/node_modules/playwright');
const original = chromium.launch.bind(chromium);
chromium.launch = (o = {}) =>
  original({ ...o, executablePath: '/usr/bin/chromium', args: ['--no-sandbox', ...(o.args ?? [])] });
