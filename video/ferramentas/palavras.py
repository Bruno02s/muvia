"""Acerta o tempo de cada palavra do voice.json ouvindo o voice.wav em português (faster-whisper).

O tools/voice.mjs da skill reconhece em inglês; aqui o reconhecimento é em português e o
alinhamento ignora acentos. Uso (na imagem muvia-whisper):
  python -I ferramentas/palavras.py pieces/muvia/voice/voice.wav pieces/muvia/voice.json
"""
import json
import sys
import unicodedata

sys.path.insert(0, __import__("os").path.dirname(__file__))
from ouvir import ler, modelo  # noqa: E402  (mesmo modelo e leitura de WAV do ouvir.py)


def norm(s):
    s = unicodedata.normalize("NFD", s.lower())
    return "".join(c for c in s if c.isalnum())


wav, arq = sys.argv[1], sys.argv[2]
voz = json.load(open(arq))
partes, _ = modelo.transcribe(ler(wav), language="pt", word_timestamps=True, vad_filter=False, beam_size=5)
ouvidas = [{"w": p.word.strip(), "t0": p.start, "t1": p.end} for s in partes for p in s.words]

certas = total = 0
for L in voz["lines"]:
    ws = L["words"]
    total += len(ws)
    H = [h for h in ouvidas if L["t0"] - 0.15 <= (h["t0"] + h["t1"]) / 2 <= L["t1"] + 0.15]
    a, b = [norm(w["w"]) for w in ws], [norm(h["w"]) for h in H]
    n, m = len(a), len(b)
    D = [[i if j == 0 else j if i == 0 else 0 for j in range(m + 1)] for i in range(n + 1)]
    for i in range(1, n + 1):
        for j in range(1, m + 1):
            D[i][j] = min(D[i - 1][j] + 1, D[i][j - 1] + 1, D[i - 1][j - 1] + (a[i - 1] != b[j - 1]))
    achou = [False] * n
    i, j = n, m
    while i > 0 and j > 0:
        if D[i][j] == D[i - 1][j - 1] + (a[i - 1] != b[j - 1]):
            if a[i - 1] == b[j - 1]:
                ws[i - 1].update(t0=round(H[j - 1]["t0"], 3), t1=round(H[j - 1]["t1"], 3))
                ws[i - 1].pop("est", None)
                achou[i - 1] = True
                certas += 1
            i, j = i - 1, j - 1
        elif D[i][j] == D[i - 1][j] + 1:
            i -= 1
        else:
            j -= 1
    # as não reconhecidas: repartidas entre as vizinhas reconhecidas
    i = 0
    while i < n:
        if achou[i]:
            i += 1
            continue
        j = i
        while j < n and not achou[j]:
            j += 1
        s = ws[i - 1]["t1"] if i > 0 else L["t0"]
        e = ws[j]["t0"] if j < n else L["t1"]
        for q in range(j - i):
            ws[i + q].update(t0=round(s + (e - s) * q / (j - i), 3), t1=round(s + (e - s) * (q + 1) / (j - i), 3), est=True)
        i = j

json.dump(voz, open(arq, "w"), ensure_ascii=False, indent=1)
print(f"palavras: {certas}/{total} ouvidas, o resto repartido")
