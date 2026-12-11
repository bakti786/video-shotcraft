import array
import json
import math
import random
import subprocess
import sys
import tempfile
import wave
from pathlib import Path

rate = 24000
length = 60 * rate
cues = json.loads(Path('src/gold/cues.json').read_text())
gold = Path('public/gold')
output = Path(sys.argv[1])
speech = array.array('h', [0]) * length
speaking = bytearray(length)
measurements = []
srt = []


def stamp(second):
    minutes, milliseconds = divmod(round(second * 1000), 60000)
    seconds, milliseconds = divmod(milliseconds, 1000)
    return f'00:{minutes:02}:{seconds:02},{milliseconds:03}'


with tempfile.TemporaryDirectory() as directory:
    temporary = Path(directory) / 'cue.wav'
    for i, (start, end, line) in enumerate(cues, 1):
        available = end - start - 0.10
        command = ['espeak-ng', '-v', 'id', '-p', '38', '-z', '-w', str(temporary)]
        speed = 174
        for _ in range(3):
            subprocess.run([*command, '-s', str(speed), line.replace('doré', 'dore')], check=True)
            with wave.open(str(temporary), 'rb') as handle:
                seconds = handle.getnframes() / handle.getframerate()
            if seconds <= available * 1.16:
                break
            speed = min(245, math.ceil(speed * seconds / available))
        tempo = max(1, seconds / available)
        if tempo > 1.28:
            raise ValueError(f'Cue {i} exceeds its speech slot at {speed} words per minute')
        pcm = subprocess.check_output([
            'ffmpeg', '-loglevel', 'error', '-i', str(temporary),
            '-af', f'atempo={tempo:.5f}',
            '-ar', str(rate), '-ac', '1', '-f', 's16le', 'pipe:1',
        ])
        samples = array.array('h')
        samples.frombytes(pcm)
        offset = round(start * rate)
        if offset + len(samples) > round(end * rate):
            raise ValueError(f'Cue {i} overruns its subtitle')
        speech[offset:offset + len(samples)] = samples
        speaking[offset:offset + len(samples)] = b'\x01' * len(samples)
        measurements.append(f'{i:02d} | {start:.2f}–{end:.2f} | {start + len(samples) / rate:.2f} | {tempo:.2f}×')
        srt.append(f'{i}\n{stamp(start)} --> {stamp(end)}\n{line}\n')

output.mkdir(parents=True, exist_ok=True)
(output / 'subtitles.srt').write_text('\n'.join(srt))
(output / 'voice-timing.md').write_text(
    '| Isyarat | Slot subtitle (detik) | Akhir audio (detik) | Tempo |\n'
    '| --- | --- | --- | --- |\n' + '\n'.join(f'| {row} |' for row in measurements) + '\n'
)
print('\n'.join(measurements))

rng = random.Random(1684)
pi2 = math.tau
previous = 0
duck = 1
ambient = array.array('h')
events = [
    (1.6, 190, 7, .19), (3.6, 940, 13, .085),
    (6.0, 66, 2.2, .12), (10.3, 68, 3, .10),
    (12.4, 113, 12, .21), (13.55, 160, 18, .18), (15.4, 106, 13, .17),
    (17.7, 118, 8, .14), (20.3, 280, 6, .10), (25.4, 215, 5, .09),
    (28.15, 72, 3, .20), (32.15, 273, 5, .13),
    (37.3, 680, 13, .091), (41.8, 540, 11, .095),
    (44.65, 192, 4, .17), (48.6, 1050, 15, .139),
    (50.2, 790, 14, .14), (51.2, 770, 15, .13),
    (53.95, 410, 5, .13), (57.25, 940, 9, .155),
]
for i, sample in enumerate(speech):
    t = i / rate
    raw = rng.uniform(-1, 1)
    previous = .965 * previous + .035 * raw
    if t < 12:
        bed = .115 * previous + .041 * math.sin(pi2 * (43 * t + .35 * math.sin(t)))
    elif t < 20:
        bed = .13 * previous + .031 * math.sin(pi2 * 63 * t) * (.4 + .6 * math.sin(pi2 * 3 * t) ** 2)
    elif t < 28:
        bed = .028 * raw * (.55 + .44 * math.sin(pi2 * .77 * t)) + .10 * previous
    elif t < 36:
        bed = .23 * previous + .022 * raw + .027 * math.sin(pi2 * 46 * t)
    elif t < 44:
        bed = .065 * previous + .021 * math.sin(pi2 * 84 * t)
    elif t < 51:
        bed = .14 * previous + .014 * raw
    elif t < 57:
        bed = .037 * raw * math.sin(pi2 * .81 * t) ** 2 + .022 * math.sin(pi2 * 121 * t)
    else:
        bed = .09 * previous + .025 * math.sin(pi2 * 93 * t)
    for onset, frequency, decay, level in events:
        age = t - onset
        if 0 <= age < 1.5:
            bed += level * math.exp(-decay * age) * min(age * 950, 1) * (
                .45 * math.sin(pi2 * frequency * age) + .30 * math.sin(pi2 * frequency * 2.43 * age) + .25 * raw
            )
    duck += ((.29 if speaking[i] else 1) - duck) * .0018
    edge = min(t / .11, (60 - t) / .28, 1)
    narration = math.tanh(sample / 32768 * 1.27) * .88
    mixed = narration + duck * bed * edge
    ambient.append(max(-32767, min(32767, round(mixed * 32767))))

with wave.open(str(gold / 'mix.wav'), 'wb') as handle:
    handle.setparams((1, 2, rate, length, 'NONE', 'not compressed'))
    handle.writeframes(ambient.tobytes())
