#!/usr/bin/env python3
"""Generate Pulse Rail Kids song music with ACE-Step 1.5 (turbo) on the local ComfyUI (:8188).

python3 gen.py [song-id ...|adult|kids] [--seeds N]   -> writes out/<id>-s<seed>.flac
Each song is generated at the game's exact BPM so the Boppers stay on the beat; pick.py then finds the beat
offset in the file and encodes the chosen take to pulserail-kids/music/<id>.mp3.
"""
import json, sys, time, shutil, urllib.request, pathlib

COMFY = 'http://127.0.0.1:8188'
OUT_DIR = pathlib.Path(__file__).parent / 'out'
COMFY_OUT = pathlib.Path('/Volumes/Samsung 990 PRO/Claude/studio-m5/ComfyUI/output')

# bpm/key match SONGS[] in pulserail-kids/index.html. ~60 s of song + a few seconds of tail.
SONGS = {
    'candy': dict(bpm=96, key='C major', secs=68, tags=(
        "children's music, playful, cheerful, xylophone, marimba, ukulele, glockenspiel, handclaps, "
        "bouncy bass, soft kick drum, cartoon, sunny, bright, instrumental, steady beat, loopable groove")),
    'bubble': dict(bpm=104, key='D major', secs=66, tags=(
        "kids parade march, cheerful brass band, tuba bass, trumpets, snare drum, cymbals, glockenspiel, "
        "bubbly synth, happy, bouncy, festive, instrumental, steady four on the floor beat")),
    'rainbow': dict(bpm=112, key='F major', secs=64, tags=(
        "upbeat kids electro pop, space adventure, sparkly synth arpeggios, chiptune melody, warm synth bass, "
        "punchy drums, claps, energetic, joyful, bright, instrumental, four on the floor")),
    # grown-up Pulse Rail (pulserail/play.html): ~86 s songs + ending, so 94 s takes
    'overpass': dict(game='adult', bpm=112, key='A minor', secs=94, tags=(
        "synthwave, retrowave, 80s, driving night drive, analog synth bass, gated reverb drums, shimmering arpeggios, "
        "lush pads, neon, cinematic, instrumental, steady four on the floor beat")),
    'pursuit': dict(game='adult', bpm=124, key='E minor', secs=94, tags=(
        "darksynth, electro, chase music, pulsing sawtooth bass, punchy drum machine, clap on 2 and 4, aggressive arpeggiator, "
        "tense, energetic, instrumental, steady four on the floor beat")),
    'redline': dict(game='adult', bpm=132, key='D minor', secs=92, tags=(
        "high energy cyberpunk electro, outrun, hard hitting kick drum, driving bassline, screaming synth lead, fast arpeggios, "
        "big drops, intense, instrumental, steady four on the floor beat")),
}
LYRICS = '[Intro]\n[Instrumental]\n\n[Verse]\n[Instrumental]\n\n[Chorus]\n[Instrumental]\n\n[Verse]\n[Instrumental]\n\n[Chorus]\n[Instrumental]\n\n[Outro]\n[Instrumental]'


def graph(sid, seed):
    s = SONGS[sid]
    return {
        '1': {'class_type': 'CheckpointLoaderSimple', 'inputs': {'ckpt_name': 'ace_step_1.5_turbo_aio.safetensors'}},
        '2': {'class_type': 'ModelSamplingAuraFlow', 'inputs': {'model': ['1', 0], 'shift': 3}},
        '3': {'class_type': 'TextEncodeAceStepAudio1.5', 'inputs': {
            'clip': ['1', 1], 'tags': s['tags'], 'lyrics': LYRICS, 'seed': seed, 'bpm': s['bpm'], 'duration': s['secs'],
            'timesignature': '4', 'language': 'en', 'keyscale': s['key'], 'generate_audio_codes': True,
            'cfg_scale': 2.0, 'temperature': 0.85, 'top_p': 0.9, 'top_k': 0, 'min_p': 0.0}},
        '4': {'class_type': 'ConditioningZeroOut', 'inputs': {'conditioning': ['3', 0]}},
        '5': {'class_type': 'EmptyAceStep1.5LatentAudio', 'inputs': {'seconds': s['secs'], 'batch_size': 1}},
        '6': {'class_type': 'KSampler', 'inputs': {'model': ['2', 0], 'positive': ['3', 0], 'negative': ['4', 0], 'latent_image': ['5', 0],
                                                  'seed': seed, 'control_after_generate': 'fixed', 'steps': 8, 'cfg': 1.0,
                                                  'sampler_name': 'euler', 'scheduler': 'simple', 'denoise': 1.0}},
        '7': {'class_type': 'VAEDecodeAudio', 'inputs': {'samples': ['6', 0], 'vae': ['1', 2]}},
        '8': {'class_type': 'SaveAudio', 'inputs': {'audio': ['7', 0], 'filename_prefix': f'pulserail/{sid}-s{seed}'}},
    }


def post(path, body):
    r = urllib.request.Request(COMFY + path, json.dumps(body).encode(), {'Content-Type': 'application/json'})
    return json.load(urllib.request.urlopen(r))


def run(sid, seed):
    g = graph(sid, seed)
    g['6']['inputs'].pop('control_after_generate')
    pid = post('/prompt', {'prompt': g})['prompt_id']
    t = time.time()
    while True:
        h = json.load(urllib.request.urlopen(f'{COMFY}/history/{pid}'))
        if pid in h:
            st = h[pid].get('status', {})
            if st.get('status_str') == 'error':
                raise RuntimeError(json.dumps(st)[:800])
            outs = h[pid]['outputs'].get('8', {}).get('audio', [])
            if outs:
                a = outs[0]
                src = COMFY_OUT / a.get('subfolder', '') / a['filename']
                OUT_DIR.mkdir(exist_ok=True)
                dst = OUT_DIR / f'{sid}-s{seed}.flac'
                shutil.copy(src, dst)
                print(f'{dst.name}  {time.time() - t:.0f}s', flush=True)
                return dst
        time.sleep(2)


if __name__ == '__main__':
    args = sys.argv[1:]
    n = 3
    if '--seeds' in args:
        i = args.index('--seeds'); n = int(args[i + 1]); del args[i:i + 2]
    groups = {'kids': [k for k, v in SONGS.items() if v.get('game', 'kids') == 'kids'], 'adult': [k for k, v in SONGS.items() if v.get('game') == 'adult']}
    for sid in [x for a in (args or ['kids']) for x in groups.get(a, [a])]:
        for k in range(n):
            seed = 1000 + 37 * k + len(sid)
            if (OUT_DIR / f'{sid}-s{seed}.flac').exists(): continue
            run(sid, seed)
