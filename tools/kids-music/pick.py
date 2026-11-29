#!/usr/bin/env python3
"""Check generated takes for a steady beat, then encode the chosen one for the game.

Needs numpy (run with the ComfyUI venv python) and ffmpeg.
  pick.py                     -> table of every out/*.flac: real tempo, beat strength, drift over the song
  pick.py use <id> <seed>     -> pulserail-kids/music/<id>.mp3 (loudness-matched) + its beat offset in music/tracks.json
"""
import sys, json, subprocess, pathlib, re
import numpy as np

HERE = pathlib.Path(__file__).parent
OUT = HERE / 'out'
sys.path.insert(0, str(HERE)); from gen import SONGS
MUSIC_DIR = {'kids': HERE.parents[1] / 'pulserail-kids' / 'music', 'adult': HERE.parents[1] / 'pulserail' / 'music'}
BPM = {k: v['bpm'] for k, v in SONGS.items()}
SR, HOP = 22050, 256


def load(path):
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', str(path), '-ac', '1', '-ar', str(SR), '-f', 'f32le', '-'],
                         capture_output=True, check=True).stdout
    return np.frombuffer(raw, np.float32)


def onsets(x):
    n = 1024
    frames = np.lib.stride_tricks.sliding_window_view(x, n)[::HOP] * np.hanning(n)
    mag = np.log1p(np.abs(np.fft.rfft(frames, axis=1)) * 10)
    flux = np.maximum(0, np.diff(mag, axis=0))
    freqs = np.fft.rfftfreq(n, 1 / SR)
    full = flux.sum(1)
    low = flux[:, freqs < 150].sum(1)
    norm = lambda v: (v - v.mean()) / (v.std() + 1e-9)
    return norm(full), norm(low)


def comb(env, period, phase, t0=0, t1=None):
    fps = SR / HOP
    t1 = t1 if t1 is not None else len(env) / fps
    ts = np.arange(phase + np.ceil((t0 - phase) / period) * period, t1, period)
    idx = np.clip(np.round(ts * fps).astype(int), 0, len(env) - 1)
    # take the best of +-1 frame so 11 ms rounding does not hide a beat
    return np.maximum.reduce([env[np.clip(idx + d, 0, len(env) - 1)] for d in (-1, 0, 1)]).mean()


def best_phase(env, period, t0=0, t1=None):
    phases = np.arange(0, period, 0.004)
    sc = np.array([comb(env, period, p, t0, t1) for p in phases])
    return phases[sc.argmax()], sc.max(), sc.mean()


CAL = 0.056   # onset frames land this much before the real hit (measured with a 96 BPM click track)


def phases_over_time(env, period, dur, win=6, step=3):
    ts, ps = [], []
    for w in np.arange(1, dur - win, step):
        p, best, mean = best_phase(env, period, w, w + win)
        if best - mean >= 1.5:   # skip windows with no clear beat (fade-out tail, breaks)
            ts.append(w + win / 2); ps.append(p)
    return np.array(ts), np.unwrap(np.array(ps) / period * 2 * np.pi) / (2 * np.pi) * period


def analyse(path):
    sid = path.stem.split('-')[0]
    x = load(path)
    full, low = onsets(x)
    dur = len(x) / SR
    bpm0 = BPM[sid]
    # real tempo: coarse scan +-4 % around the asked BPM, then the slope of the beat phase over the song
    best, bpm = max((best_phase(full, 60 / b, 1, dur - 10)[1], b) for b in np.arange(bpm0 * 0.96, bpm0 * 1.04, 0.1))
    for _ in range(2):
        ts, ps = phases_over_time(full, 60 / bpm, dur)
        slope, icpt = np.polyfit(ts, ps, 1)
        bpm = bpm / (1 + slope)
    ts, ps = phases_over_time(full, 60 / bpm, dur)
    k = np.polyfit(ts, ps, 1)
    wobble = np.abs(ps - np.polyval(k, ts)).max() * 1000
    # as-is drift against the asked BPM (what the game would feel without stretching)
    period = 60 / bpm0
    ph, sc, mean = best_phase(full, period)
    ts0, ps0 = phases_over_time(full, period, dur, 8, 8)
    drift = (ps0 - ph) * 1000
    # downbeat: which of the 4 beats carries the most kick
    kick = [comb(low, period * 4, ph + j * period) for j in range(4)]
    down = (ph + int(np.argmax(kick)) * period + CAL) % (4 * period)
    first_sound = np.argmax(np.abs(x) > 0.02) / SR
    return dict(file=path.name, sid=sid, dur=round(dur, 1), realBpm=round(float(bpm), 2), askBpm=bpm0,
                beat=round(float(best_phase(full, 60 / bpm, 1, dur - 10)[1] - best_phase(full, 60 / bpm, 1, dur - 10)[2]), 2), wobbleMs=round(float(wobble)), driftMs=[round(d) for d in drift],
                maxDrift=round(float(np.abs(drift).max())), phase=round(float((ph + CAL) % period), 3),
                downbeat=round(float(down), 3), firstSound=round(float(first_sound), 2))


def use(sid, seed):
    src = OUT / f'{sid}-s{seed}.flac'
    a = analyse(src)
    MUSIC = MUSIC_DIR[SONGS[sid].get('game', 'kids')]
    MUSIC.mkdir(exist_ok=True)
    dst = MUSIC / f'{sid}.mp3'
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', str(src), '-af', f"atempo={a['askBpm'] / a['realBpm']:.5f},loudnorm=I=-16:TP=-1.5:LRA=11", 
                    '-ac', '2', '-b:a', '128k', str(dst)], check=True)
    # mp3 encoders add a small delay at the start; measure it by decoding and re-finding the beat
    a2 = analyse_mp3(dst, sid)
    tj = MUSIC / 'tracks.json'
    tracks = json.loads(tj.read_text()) if tj.exists() else {}
    tracks[sid] = dict(file=f'music/{sid}.mp3', off=a2['downbeat'], seed=seed, stretch=round(a['askBpm'] / a['realBpm'], 5), model='ACE-Step 1.5 turbo')
    tj.write_text(json.dumps(tracks, indent=1) + '\n')
    print(json.dumps(a), '\n-> after stretch:', json.dumps(a2), f'{dst.stat().st_size // 1024} KB')


def analyse_mp3(p, sid):
    q = OUT / f'{sid}-check.flac'
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', str(p), str(q)], check=True)
    r = analyse(q); q.unlink(); return r


if __name__ == '__main__':
    if sys.argv[1:2] == ['use']:
        use(sys.argv[2], int(sys.argv[3]))
    else:
        for f in sorted(OUT.glob('*.flac')):
            if re.match(r'\w+-s\d+\.flac', f.name):
                try:
                    a = analyse(f)
                except Exception as e:
                    print(f'{f.name:22} no clear beat ({e.__class__.__name__}: {e})'); continue
                print(f"{a['file']:22} {a['dur']:5}s real {a['realBpm']:6} (ask {a['askBpm']})  beat {a['beat']:5}  "
                      f"wobble {a['wobbleMs']:3} ms  maxDrift {a['maxDrift']:3} ms  downbeat {a['downbeat']}s  sound@{a['firstSound']}s  drift {a['driftMs']}")
