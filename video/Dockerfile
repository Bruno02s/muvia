# Ambiente da skill "animate" (plugin cth9191/animate): Node, Chromium e ffmpeg.
FROM node:24-alpine
RUN apk add --no-cache chromium ffmpeg font-dejavu font-liberation font-noto python3 \
 && PLAYWRIGHT_SKIP_BROWSER_DOWNLOAD=1 npm i -g --no-audit --no-fund playwright@1
# Fonte manuscrita livre (OFL) para as etiquetas do papel recortado.
RUN mkdir -p /usr/share/fonts/comicneue && cd /usr/share/fonts/comicneue \
 && for f in Regular Bold; do wget -q "https://github.com/google/fonts/raw/main/ofl/comicneue/ComicNeue-$f.ttf"; done \
 && fc-cache -f
# O Playwright não tem navegador próprio para Alpine: usa o Chromium do sistema.
COPY chromium.cjs /usr/local/lib/chromium.cjs
ENV NODE_OPTIONS="--require /usr/local/lib/chromium.cjs" HOME=/tmp
WORKDIR /app/video
