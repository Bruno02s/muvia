"""Transcreve falas em português (faster-whisper "small", local).

Uso:
  ouvir.py <arquivos.wav...>              mostra o texto de cada fala
  ouvir.py --confere <fala.wav> <texto>   sai com 0 se a fala diz o texto (sem contar pontuação e acentos)
"""
import difflib
import sys
import unicodedata
import wave

import numpy as np
from faster_whisper import WhisperModel

modelo = WhisperModel("small", device="cpu", compute_type="int8")


def ler(arq):
    """WAV 16 bits -> float32 mono a 16 kHz (o que o Whisper espera)."""
    with wave.open(arq) as w:
        taxa, canais = w.getframerate(), w.getnchannels()
        a = np.frombuffer(w.readframes(w.getnframes()), dtype=np.int16).astype(np.float32) / 32768
    a = a.reshape(-1, canais).mean(axis=1)
    return np.interp(np.arange(0, len(a), taxa / 16000), np.arange(len(a)), a).astype(np.float32)


def norm(s):
    return " ".join("".join(c for c in unicodedata.normalize("NFD", s.lower()) if c.isalnum() or c == " ").split())


def confere(arq, esperado):
    partes, info = modelo.transcribe(ler(arq), language="pt", vad_filter=False)
    ouvido = " ".join(p.text.strip() for p in partes)
    nota = difflib.SequenceMatcher(None, norm(ouvido), norm(esperado)).ratio()
    # fala longa demais = a voz leu algo a mais ou fez pausas estranhas
    ok = nota >= 0.8 and info.duration <= 1.5 + len(esperado.split()) * 0.6
    print(f"{'OK ' if ok else 'RUIM'} {nota:.2f} {info.duration:.1f}s: {ouvido}", flush=True)
    return ok


if __name__ == "__main__":
    if sys.argv[1] == "--confere":
        sys.exit(0 if confere(sys.argv[2], sys.argv[3]) else 1)
    for arq in sys.argv[1:]:
        partes, info = modelo.transcribe(ler(arq), language="pt", vad_filter=False)
        texto = " ".join(p.text.strip() for p in partes)
        print(f"== {arq.rsplit('/', 1)[-1]} ({info.duration:.1f} s): {texto}", flush=True)
