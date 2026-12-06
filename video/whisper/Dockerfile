# Transcrição local (faster-whisper) para conferir as falas geradas. O ctranslate2 não tem pacote
# para Alpine (musl), por isso esta imagem é slim.
FROM python:3.12-slim
RUN pip install --no-cache-dir faster-whisper==1.*
ENV HF_HOME=/cache HOME=/tmp
