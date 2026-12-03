"""Rebuild the short CC0 arena cues. Requires ffmpeg with libmp3lame; no Python packages.

Usage: python scripts/prepare-club-audio.py --ffmpeg /path/to/ffmpeg
Source recording credits and edit details live beside the shipped MP3 files.
"""
import argparse
import json
import re
import subprocess
import tempfile
from pathlib import Path
from urllib.request import urlopen


SOURCES = {
    'horn.mp3': 'https://cdn.freesound.org/previews/702/702099_15203576-hq.mp3',
    'hammond-m100-c.mp3': 'https://cdn.freesound.org/previews/244/244711_4024435-hq.mp3',
    'guitar-rock24.mp3': 'https://cdn.freesound.org/previews/633/633807_4294742-hq.mp3',
    'crowd-kyles-629884.mp3': 'https://cdn.freesound.org/previews/629/629884_612689-hq.mp3',
}
# source, start seconds, output duration, placement seconds, relative level; optional pitch in semitones.
# The organ source is a real, clean Hammond M100 C5 note. The melody and supporting notes below
# form our own short rink call; every voice comes from that recording, with no brass or horn layer.
CUES = {
    'horn-v3.mp3': [('horn.mp3', .4, 3.8, 0, 1)],
    'organ-v3.mp3': [
        ('hammond-m100-c.mp3', .04, duration, at, level, pitch)
        for pitch, at, duration, level in [
            (-12, 0, .24, .8), (-8, .25, .24, .8), (-5, .5, .46, .82),
            (-3, 1, .24, .8), (-5, 1.25, .24, .8), (-8, 1.5, .46, .8),
            (0, 2, .62, .75), (-5, 2.75, .24, .75), (0, 3, 1.1, .72),
            (-24, 0, .46, .26), (-24, 1, .46, .22), (-24, 2, .62, .25),
            (-24, 3, 1.1, .28), (-20, 3, 1.1, .18), (-17, 3, 1.1, .18),
        ]
    ],
    'rock-v2.mp3': [('guitar-rock24.mp3', 18, 4.5, 0, 1)],
    'chant-v2.mp3': [('crowd-kyles-629884.mp3', 1, 5.5, 0, 1)],
}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--ffmpeg', default='ffmpeg')
    parser.add_argument('--sources', type=Path, help='Reuse downloaded HQ previews from this directory')
    parser.add_argument('--only', nargs='+', choices=list(CUES), help='Rebuild only these finished cues')
    args = parser.parse_args()
    output = Path(__file__).resolve().parents[1] / 'public' / 'audio' / 'club'
    output.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(prefix='asa-club-audio-') as temporary:
        source_dir = args.sources or Path(temporary)
        source_dir.mkdir(parents=True, exist_ok=True)
        selected = {name: layers for name, layers in CUES.items() if not args.only or name in args.only}
        needed = {layer[0] for layers in selected.values() for layer in layers}
        for name in needed:
            url = SOURCES[name]
            source = source_dir / name
            if not source.exists():
                with urlopen(url, timeout=30) as response:
                    source.write_bytes(response.read())
        for name, layers in selected.items():
            command = [args.ffmpeg, '-hide_banner', '-loglevel', 'error', '-y']
            filters = []
            for index, layer in enumerate(layers):
                source, start, duration, placement, level, *pitch = layer
                ratio = 2 ** (pitch[0] / 12) if pitch else 1
                command += ['-ss', str(start), '-t', str(duration * ratio), '-i', str(source_dir / source)]
                tuning = f'aresample=44100,asetrate={round(44100*ratio)},aresample=44100,' if pitch else ''
                release = min(.12, duration * .2) if pitch else .35
                filters.append(f'[{index}:a]asetpts=PTS-STARTPTS,{tuning}volume={level},'
                               f'afade=t=in:d=0.015,afade=t=out:st={duration-release}:d={release},'
                               f'adelay={round(placement*1000)}:all=1[a{index}]')
            inputs = ''.join(f'[a{i}]' for i in range(len(layers)))
            room = 'aecho=0.85:0.9:80|140:0.12|0.06,' if name == 'organ-v3.mp3' else ''
            mix = f'{inputs}amix=inputs={len(layers)}:normalize=0,{room}highpass=f=60,lowpass=f=16000,'
            norm = 'loudnorm=I=-18:TP=-2:LRA=9'
            # A single dynamic pass can overshoot the target by several LU on a short, loud horn.
            # Use measured linear normalisation for the new cues; keep existing rock/crowd bytes stable.
            if name in ('horn-v3.mp3', 'organ-v3.mp3'):
                analysis = subprocess.run(command + ['-filter_complex',
                    ';'.join(filters + [mix + norm + ':print_format=json[out]']),
                    '-map', '[out]', '-loglevel', 'info', '-f', 'null', '-'],
                    check=True, capture_output=True, text=True)
                measured = json.loads(re.findall(r'\{[^{}]+\}', analysis.stderr)[-1])
                # Apply the measured correction directly; the dynamic loudnorm offset is unreliable
                # on sub-five-second cues. Preserve the recording's dynamics and leave peak headroom.
                gain_db = min(-18 - float(measured['input_i']), -2 - float(measured['input_tp']))
                norm = f'volume={gain_db:.4f}dB'
            filters.append(mix + norm + '[out]')
            command += ['-filter_complex', ';'.join(filters), '-map', '[out]', '-map_metadata', '-1',
                        '-ar', '44100', '-ac', '2', '-c:a', 'libmp3lame', '-b:a', '128k',
                        '-metadata', 'copyright=CC0 1.0; see CREDITS.txt', str(output / name)]
            subprocess.run(command, check=True)
            print(f'{name}: {(output/name).stat().st_size:,} bytes')


if __name__ == '__main__':
    main()
