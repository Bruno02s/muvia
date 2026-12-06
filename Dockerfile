FROM debian:bookworm-slim

RUN apt-get update \
    && apt-get install -y --no-install-recommends ca-certificates curl git python3 python3-serial \
    && rm -rf /var/lib/apt/lists/*

# Arduino CLI (versão fixável: --build-arg ARDUINO_CLI_VERSION=1.x.y)
ARG ARDUINO_CLI_VERSION=
RUN curl -fsSL https://raw.githubusercontent.com/arduino/arduino-cli/master/install.sh \
    | BINDIR=/usr/local/bin sh -s ${ARDUINO_CLI_VERSION}

# Dados (cores, bibliotecas) ficam em /data; o volume herda estas permissões
RUN mkdir -p /data /home/arduino && chmod 777 /data /home/arduino
ENV HOME=/home/arduino \
    ARDUINO_DIRECTORIES_DATA=/data \
    ARDUINO_DIRECTORIES_USER=/data/user \
    ARDUINO_DIRECTORIES_DOWNLOADS=/data/staging

WORKDIR /app
ENTRYPOINT ["arduino-cli"]
