#!/usr/bin/env python3
"""Spricht alle Sprüche aus client/voices.ts und verfremdet sie je Volk und Figur.

Die Stimmen sind künstlich: «Thorsten» mit Gefühlen (Piper, Daten CC0) und eine Frauenstimme aus CSS10 (Coqui VITS, BSD-3, Daten gemeinfrei).
  pip install piper-tts sherpa-onnx numpy scipy      dazu ffmpeg mit rubberband
  Von github.com/k2-fsa/sherpa-onnx/releases nach $STIMMEN entpacken: vits-piper-de_DE-thorsten_emotional-medium, vits-coqui-de-css10
  und sherpa-onnx-whisper-base. Die Spracherkennung wählt aus mehreren Aufnahmen die deutlichste, ohne sie gibt es nur eine.
  STIMMEN=/pfad python3 tools/stimmen.py
Schreibt client/stimmen/0.ts bis 3.ts, eine Datei je Volk.
"""
import base64, difflib, io, json, os, re, subprocess, sys, wave
import numpy as np
from scipy.signal import butter, fftconvolve, sosfilt, stft, istft
SR = 22050; HIER = os.path.dirname(os.path.abspath(__file__)); ZIEL = os.path.join(HIER, '..', 'client', 'stimmen'); MODELLE = os.environ.get('STIMMEN', '/tmp/stimmen')
AMUSED, ANGRY, DISGUST, DRUNK, NEUTRAL, SLEEPY, SURPRISED, WHISPER = range(8); K = 'css10'
VOLK = [['coal', 'cannon', 'hammer', 'pipe', 'ember', 'kingF', 'forge'], ['gard', 'star', 'root', 'pump', 'stag', 'kingD', 'inn'], ['fish', 'spear', 'bear', 'mammoth', 'aurora', 'kingI', 'lamp'], ['grave', 'soul', 'bone', 'crypt', 'void', 'kingS', 'altar']]
# Stimme, Grösse in Halbtönen (Ton und Klangkörper), Tonhöhe allein, Sprechdauer, Effekte
ROLLE = {
  'coal': (DISGUST, 1.0, 0, 1.08, dict(rauh=.12)), 'cannon': (SURPRISED, 3.2, 0, 1.0, dict(rauh=.1)), 'hammer': (ANGRY, -3, 0, 1.08, dict(rauh=.3, raum=.08)), 'pipe': (SURPRISED, 1.5, 0, 1.0, dict(rauh=.15)),
  'ember': (K, -1.5, 0, 1.1, dict(hauch=.12, raum=.1)), 'kingF': (ANGRY, -5, 0, 1.12, dict(rauh=.38, tief=.4, raum=.2, lang=1.2)), 'forge': (AMUSED, -2.5, 0, 1.08, dict(rauh=.15, raum=.08)),
  'gard': (AMUSED, 4.2, 1, 1.05, {}), 'star': (K, 1.5, 0, 1.0, {}), 'root': (SLEEPY, -4.5, 0, 1.12, dict(holz=.6, tief=.25)), 'pump': (AMUSED, 5, 1, 1.0, {}), 'stag': (K, .3, 0, 1.12, dict(raum=.18, lang=1.2, chor=.2)),
  'kingD': (NEUTRAL, -4, 0, 1.12, dict(holz=.4, tief=.35, raum=.2, lang=1.3, chor=.3)), 'inn': (AMUSED, -.5, 0, 1.06, dict(raum=.08)),
  'fish': (SLEEPY, 0, 0, 1.04, dict(kalt=.08)), 'spear': (K, -.8, 0, 1.05, dict(kalt=.12)), 'bear': (DISGUST, -4, 0, 1.12, dict(rauh=.25, tief=.3, kalt=.1)), 'mammoth': (SURPRISED, 1, 0, 1.05, dict(kalt=.08)),
  'aurora': (K, -.3, 0, 1.2, dict(kalt=.3, chor=.25, lang=1.4)), 'kingI': (NEUTRAL, -3.8, 0, 1.18, dict(kalt=.32, tief=.25, chor=.22, lang=1.6)), 'lamp': (SURPRISED, 4, 0, 1.08, dict(kalt=.1)),
  'grave': (DRUNK, -1, 0, 1.05, dict(rauh=.18, gruft=.1)), 'soul': (K, -1.5, 0, 1.12, dict(hauch=.28, gruft=.16)), 'bone': (SURPRISED, 2, -1, 1.06, dict(zittern=.3, gruft=.1)), 'crypt': (ANGRY, -.5, 0, 1.06, dict(kiste=1, gruft=.18)),
  'void': (K, -2.8, 0, 1.15, dict(hauch=.18, chor=.35, sog=.35, gruft=.22, lang=1.3)), 'kingS': (NEUTRAL, -4.8, 0, 1.18, dict(hauch=.15, tief=.45, chor=.28, sog=.4, gruft=.26, lang=1.5)), 'altar': (WHISPER, 0, 0, 1.06, dict(gruft=.22, sog=.2)),
}
# Wer eine Spezialattacke hat, ruft ihren Namen
RUFE = {'hammer': 'Meteorregen!', 'ember': 'Vulkan!', 'kingF': 'Drachenfeuer!', 'root': 'Dornenwald!', 'stag': 'Sternenregen!', 'kingD': 'Geisterherde!', 'bear': 'Lawine!', 'aurora': 'Himmelslanze!', 'kingI': 'Weißer Sturm!', 'bone': 'Totenhand!', 'void': 'Seelensense!', 'kingS': 'Schwarzes Loch!'}
# Damit die Stimme Schweizer Schreibweise und Laute richtig ausspricht
AUSSPRACHE = {'Platz da!': 'Platz da! Platz da!', 'Halt still.': 'Halte still!', 'Einer reicht.': 'Nur einer reicht.', 'Heiss und fettig!': 'Heiß und fettig!', 'Hrrrm.': 'Hmmmm. Hm!', 'Psst.': 'Pssst!', 'Hüa! Äh, brr!': 'Hü! Äh, nein, brrr!', 'Er heisst Flöckchen.': 'Er heißt Flöckchen.', 'Heute beissen sie.': 'Heute beißen sie.', 'Klapper.': 'Klapper, klapper.', 'Anschreiben gibts nicht.': 'Anschreiben gibt es nicht.'}
rng = np.random.default_rng(7)

def lade():
    from piper import PiperVoice
    import sherpa_onnx as so
    d = f'{MODELLE}/vits-piper-de_DE-thorsten_emotional-medium/de_DE-thorsten_emotional-medium'; c = f'{MODELLE}/vits-coqui-de-css10'; w = f'{MODELLE}/sherpa-onnx-whisper-base/base'
    m = {'t': PiperVoice.load(f'{d}.onnx', f'{d}.onnx.json'), 'k': so.OfflineTts(so.OfflineTtsConfig(model=so.OfflineTtsModelConfig(vits=so.OfflineTtsVitsModelConfig(model=f'{c}/model.onnx', tokens=f'{c}/tokens.txt', noise_scale=.7, noise_scale_w=.85), num_threads=2)))}
    if os.path.exists(f'{w}-encoder.onnx'): m['ohr'] = so.OfflineRecognizer.from_whisper(encoder=f'{w}-encoder.onnx', decoder=f'{w}-decoder.onnx', tokens=f'{w}-tokens.txt', language='de', task='transcribe', num_threads=2)
    return m
def sprich(m, wer, text, dauer):
    if wer == K: g = m['k'].generate(text, sid=0, speed=1 / dauer); return np.array(g.samples, np.float32), g.sample_rate
    from piper import SynthesisConfig
    buf = io.BytesIO()
    with wave.open(buf, 'wb') as w: m['t'].synthesize_wav(text, w, syn_config=SynthesisConfig(speaker_id=wer, length_scale=dauer, noise_scale=.7, noise_w_scale=.85))
    buf.seek(0)
    with wave.open(buf) as w: sr = w.getframerate(); a = np.frombuffer(w.readframes(w.getnframes()), np.int16).astype(np.float32) / 32768
    return a, sr
def verstanden(m, text, a):
    """Wie gut die Spracherkennung den Satz versteht, von 0 bis 1."""
    from scipy.signal import resample_poly
    rein = lambda s: re.sub(r'[^a-zäöüß ]', '', s.lower()).strip(); st = m['ohr'].create_stream(); st.accept_waveform(16000, np.concatenate([np.zeros(8000), resample_poly(a, 320, 441), np.zeros(12000)]).astype(np.float32)); m['ohr'].decode_stream(st)
    return difflib.SequenceMatcher(None, rein(text), rein(st.result.text)).ratio()
def beste(m, wer, text, ruf):
    """Nimmt den Satz mehrmals auf und behält die deutlichste Aufnahme."""
    top = None
    for _ in range(9 if 'ohr' in m else 1):
        a = spiele(m, wer, text, ruf); q = verstanden(m, AUSSPRACHE.get(text, text), a) if 'ohr' in m else 1
        if not top or q > top[0]: top = (q, a)
        if q > .93: break
    return top
def ff(a, sr, filt):
    r = subprocess.run(['ffmpeg', '-v', 'error', '-f', 'f32le', '-ar', str(sr), '-ac', '1', '-i', '-', '-af', filt, '-f', 'f32le', '-ar', str(SR), '-ac', '1', '-'], input=a.astype('<f4').tobytes(), capture_output=True); assert r.returncode == 0, r.stderr; return np.frombuffer(r.stdout, '<f4').copy()
def kürze(a, db=-42):
    e = np.convolve(np.abs(a), np.ones(220) / 220, 'same'); on = np.where(e > e.max() * 10 ** (db / 20))[0]; return a[max(0, on[0] - 300): on[-1] + 700] if len(on) else a
def band(a, lo, hi, n=2): return sosfilt(butter(n, [lo, hi], 'band', fs=SR, output='sos'), a)
def hall(a, sek, hell, start=0.012):
    n = int(sek * SR); t = np.arange(n) / SR; ir = rng.normal(size=n) * np.exp(-t * 6.9 / sek); ir = sosfilt(butter(1, hell, 'low', fs=SR, output='sos'), ir); ir[:int(start * SR)] = 0; ir /= np.sqrt((ir ** 2).sum()); return fftconvolve(a, ir)
def lege(a, b, k): n = max(len(a), len(b)); o = np.zeros(n); o[:len(a)] += a; o[:len(b)] += b * k; return o
def hauch(a):                                                        # Flüstern: Klangfarbe behalten, Stimmton durch Rauschen ersetzen
    f, t, Z = stft(a, SR, nperseg=512, noverlap=384); M = np.abs(Z); G = np.apply_along_axis(lambda c: np.convolve(c, np.ones(9) / 9, 'same'), 0, M); _, y = istft(G * np.exp(2j * np.pi * rng.random(Z.shape)), SR, nperseg=512, noverlap=384); y = sosfilt(butter(1, 700, 'high', fs=SR, output='sos'), y); return y[:len(a)] * np.sqrt((a ** 2).mean() / max(1e-9, (y ** 2).mean()))
def spiele(m, wer, text, ruf=False):
    who, size, ton, dauer, fx = ROLLE[wer]; a, sr = sprich(m, who, AUSSPRACHE.get(text, text), dauer * (1.12 if ruf else 1)); q = 2 ** (size / 12)
    # Grösse: Band langsamer oder schneller abspielen, Tempo danach wieder ausgleichen (nur zu zwei Dritteln, Riesen sprechen langsamer)
    a = ff(a, sr, f'aresample={SR},asetrate={int(SR * q)},aresample={SR},rubberband=tempo={q ** -.66:.4f}:pitch={2 ** (ton / 12):.4f}'); a = kürze(a); a = a / (np.sqrt((a ** 2).mean()) + 1e-9) * .12
    if ruf: fx = {**fx, 'raum' if wer in VOLK[0] + VOLK[1] else 'kalt' if wer in VOLK[2] else 'gruft': .5, 'lang': max(1.4, fx.get('lang', 1))}
    t = np.arange(len(a)) / SR; o = a.copy()
    if 'hauch' in fx: o = o * (1 - fx['hauch'] * .7) + hauch(a) * fx['hauch'] * 1.3
    if 'zittern' in fx: o = o * (1 - fx['zittern'] * .5 * (1 + np.sign(np.sin(2 * np.pi * 23 * t))) * .8)
    if 'rauh' in fx: k = fx['rauh']; g = o * (1 + .7 * k * np.sin(2 * np.pi * (33 + 5 * np.sin(9 * t)) * t)); o = np.tanh(g * (4 + 16 * k)) / (4 + 16 * k) * (2.2 + 5 * k) * .5 + o * .5
    if 'holz' in fx: o = o + fx['holz'] * (band(o, 180, 420) * .9 + band(o, 700, 1000) * .4)
    if 'kiste' in fx: o = band(o, 260, 2300) * 1.9
    if 'tief' in fx: low = ff(a, SR, 'rubberband=pitch=0.5:tempo=1'); o = lege(o, sosfilt(butter(2, 1400, 'low', fs=SR, output='sos'), low), fx['tief'] * 1.3)
    if 'chor' in fx:
        for d, p in ((.021, .985), (.034, 1.017)): v = ff(a, SR, f'rubberband=pitch={p}:tempo=1'); o = lege(o, np.concatenate([np.zeros(int(d * SR)), v]), fx['chor'] * .6)
    trocken = o; lang = fx.get('lang', .6)
    for name, sek, hell in (('raum', .5, 3800), ('kalt', 1.0, 9000), ('gruft', .9, 2200)):
        if name in fx: o = lege(o, hall(trocken, sek * lang, hell), fx[name])
    if 'sog' in fx: r = hall(trocken[::-1], .55, 3000)[::-1]; vor = int(.32 * SR); r = r[max(0, len(r) - len(trocken) - vor):]; o = np.concatenate([np.zeros(vor), o]); o = lege(o, r, fx['sog'] * .6)
    o = sosfilt(butter(2, 70, 'high', fs=SR, output='sos'), o); o = kürze(o, -38); n = min(len(o), int((2.9 if ruf else 2.7) * SR)); o = o[:n]; f = int(.12 * SR); o[-f:] *= np.linspace(1, 0, f) ** 1.5; o[:80] *= np.linspace(0, 1, 80)
    laut = .115 * (1.35 if ruf else 1.2 if wer.startswith('king') else 1); kern = o[np.abs(o) > np.abs(o).max() * .08]; o = o / np.sqrt((kern ** 2).mean()) * laut; return np.tanh(o * 1.15) / 1.15 * .95
def main(nur_wav=None):
    quelle = open(os.path.join(HIER, '..', 'client', 'voices.ts'), encoding='utf8').read(); zeilen = {k: re.findall(r"'((?:[^'\\]|\\.)*)'", v) for k, v in re.findall(r'\b(\w+): \[([^\]]*)\]', quelle)}; m = lade(); os.makedirs(ZIEL, exist_ok=True); alles, güte = [], []
    for r, leute in enumerate(VOLK):
        ton, plan, pos = [], {}, 0.05; ton.append(np.zeros(int(.05 * SR)))
        for w in leute:
            stücke = [(f'{w}{i}', s, False) for i, s in enumerate(zeilen[w])] + ([(f'ult-{w}', RUFE[w], True)] if w in RUFE else [])
            for name, s, ruf in stücke:
                q, a = beste(m, w, s, ruf); güte.append((round(q, 2), name, s)); plan[name] = [round(pos, 3), round(len(a) / SR, 3)]; ton += [a, np.zeros(int(.12 * SR))]; pos += (len(a) + int(.12 * SR)) / SR; alles.append((name, AUSSPRACHE.get(s, s), a))
        x = np.concatenate(ton); mp3 = subprocess.run(['ffmpeg', '-v', 'error', '-f', 'f32le', '-ar', str(SR), '-ac', '1', '-i', '-', '-c:a', 'libmp3lame', '-b:a', '48k', '-map_metadata', '-1', '-f', 'mp3', '-'], input=x.astype('<f4').tobytes(), capture_output=True).stdout
        open(os.path.join(ZIEL, f'{r}.ts'), 'w').write('// Erzeugt mit tools/stimmen.py, nicht von Hand ändern. Künstliche Stimmen, Grundlage CC0.\nexport const plan: Record<string, [start: number, dauer: number]> = ' + json.dumps(plan) + ';\nexport const ton = \'' + base64.b64encode(mp3).decode() + '\';\n'); print(r, len(plan), 'Stücke', round(pos, 1), 's', len(mp3) // 1024, 'KB')
    güte.sort(); print('verstanden im Schnitt', round(sum(q for q, *_ in güte) / len(güte), 2), 'am schwächsten:', güte[:14])
    if nur_wav:
        os.makedirs(nur_wav, exist_ok=True)
        for name, s, a in alles:
            with wave.open(f'{nur_wav}/{name}.wav', 'wb') as w: w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR); w.writeframes((np.clip(a, -1, 1) * 32767).astype('<i2').tobytes())
        json.dump({n: s for n, s, _ in alles}, open(f'{nur_wav}/texte.json', 'w'), ensure_ascii=False)
if __name__ == '__main__': main(sys.argv[1] if len(sys.argv) > 1 else None)
