"""Gera uma fala com o Gemini TTS. Uso: voz.py <voz> <arquivo.wav> <texto>. Chave em GEMINI_LIVE_API_KEY."""
import base64, json, os, subprocess, sys, time, urllib.error, urllib.request

MODELO = os.environ.get("MODELO_VOZ", "gemini-3.8-flash-tts")
# Só o texto: orientações de estilo no pedido às vezes eram lidas em voz alta.
ESTILO = os.environ.get("NOTAS", "")

voz, saida, texto = sys.argv[1], sys.argv[2], sys.argv[3]
corpo = {
    "contents": [{"parts": [{"text": ESTILO + texto}]}],
    "generationConfig": {
        "responseModalities": ["AUDIO"],
        "speechConfig": {"voiceConfig": {"prebuiltVoiceConfig": {"voiceName": voz}}},
    },
}
pedido = urllib.request.Request(
    f"https://generativelanguage.googleapis.com/v1beta/models/{MODELO}:generateContent",
    data=json.dumps(corpo).encode(),
    headers={"Content-Type": "application/json", "x-goog-api-key": os.environ["GEMINI_LIVE_API_KEY"]},
)
# Limite por minuto (429) ou modelo sobrecarregado (500/503): espera e tenta de novo.
for tentativa in range(12):
    try:
        with urllib.request.urlopen(pedido, timeout=180) as r:
            resposta = json.load(r)
        break
    except (urllib.error.HTTPError, urllib.error.URLError, TimeoutError) as e:
        codigo = getattr(e, "code", 0)
        if codigo not in (0, 429, 500, 503) or tentativa == 11:
            corpo = e.read().decode(errors="replace")[:300] if hasattr(e, "read") else str(e)
            sys.exit(f"{voz}: erro {codigo}: {corpo}")
        print(f"{voz}: erro {codigo}, nova tentativa em 60 s", file=sys.stderr, flush=True)
        time.sleep(60)
parte = resposta["candidates"][0]["content"]["parts"][0]["inlineData"]
audio = base64.b64decode(parte["data"])
# Os modelos 3.x mandam WAV; os 2.5 mandam PCM cru (16 bits, mono, 24 kHz).
cru = [] if audio[:4] == b"RIFF" else ["-f", "s16le", "-ar", "24000", "-ac", "1"]
subprocess.run(["ffmpeg", "-v", "error", "-y", *cru, "-i", "-", "-ar", "48000", saida], input=audio, check=True)
dur = subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", saida],
                     capture_output=True, text=True).stdout.strip()
print(f"{voz}: {saida} ({float(dur):.1f} s)")
