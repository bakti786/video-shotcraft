import array
import json
import math
import wave
import subprocess
import sys
from fractions import Fraction
from pathlib import Path

out = Path(sys.argv[1])
file = out / 'from-mine-to-gold.mp4'
probe = subprocess.check_output([
    'ffprobe', '-v', 'error', '-show_streams', '-show_format', '-of', 'json', str(file),
])
(out / 'ffprobe.json').write_bytes(probe)
data = json.loads(probe)
video = next(stream for stream in data['streams'] if stream['codec_type'] == 'video')
audio = next(stream for stream in data['streams'] if stream['codec_type'] == 'audio')
assert video['codec_name'] == 'h264', video
assert (video['width'], video['height']) == (1920, 1080), video
assert Fraction(video['avg_frame_rate']) == 30 and int(video['nb_frames']) == 1800, video
assert abs(float(video['duration']) - 60) <= 0.034, video
assert audio['codec_name'] == 'aac' and abs(float(audio['duration']) - 60) <= 0.125, audio
assert abs(float(data['format']['duration']) - 60) <= 0.125, data['format']
assert abs(float(video['start_time']) - float(audio['start_time'])) <= 0.034, data['streams']


def envelope(pcm):
    # Ten-millisecond RMS windows let us detect mux shifts across the complete mix.
    return [math.sqrt(sum(sample * sample for sample in pcm[i:i + 240]) / 240)
            for i in range(0, len(pcm) - 239, 240)]


source = array.array('h')
with wave.open('public/gold/mix.wav', 'rb') as handle:
    source.frombytes(handle.readframes(handle.getnframes()))
rendered = array.array('h')
rendered.frombytes(subprocess.check_output([
    'ffmpeg', '-v', 'error', '-i', str(file), '-map', '0:a:0', '-ar', '24000', '-ac', '1',
    '-f', 's16le', 'pipe:1',
]))
reference_env, rendered_env = envelope(source), envelope(rendered)
comparison_count = min(len(reference_env), len(rendered_env)) - 20


def correlation(offset):
    pairs = zip(reference_env[10:10 + comparison_count],
                rendered_env[10 + offset:10 + offset + comparison_count], strict=True)
    numerator = reference_total = rendered_total = 0
    for reference, actual in pairs:
        numerator += reference * actual
        reference_total += reference * reference
        rendered_total += actual * actual
    return numerator / math.sqrt(reference_total * rendered_total)


offset = max(range(-10, 11), key=correlation)
match = correlation(offset)
# AAC packaging can shift the decoded mix by slightly more than one video frame.
assert abs(offset * 10) <= 50 and match >= 0.95, (offset, match)
print(f'Mix envelope correlation {match:.4f}, offset {offset * 10} ms')

thumb = json.loads(subprocess.check_output([
    'ffprobe', '-v', 'error', '-show_entries', 'stream=codec_name,width,height', '-of', 'json',
    str(out / 'thumbnail.jpg'),
]))['streams'][0]
assert thumb == {'codec_name': 'mjpeg', 'width': 1920, 'height': 1080}, thumb
print(f"H.264 1920 × 1080, 30 fps, 1800 frame, video {video['duration']} s, "
      f"AAC {audio['duration']} s, kontainer {data['format']['duration']} s")
report = f"""# Laporan render

- GitHub Actions run {sys.argv[2]}.
- H.264 1920 × 1080, 30 fps, 1800 frame, video {video['duration']} detik.
- AAC {audio['sample_rate']} Hz, {audio['channels']} kanal, {audio['duration']} detik.
- Durasi kontainer {data['format']['duration']} detik. Toleransi mux dan padding audio maksimum 125 ms.
- Thumbnail JPEG 1920 × 1080. Subtitle SRT berasal dari cue yang sama dengan subtitle dalam video.
- Status sandbox Chrome diwajibkan aktif sebelum Remotion dapat terhubung. Bukti proses renderer disimpan dalam artifact QA.
- Korelasi amplop mix sumber dengan audio MP4 {match:.4f}, pergeseran {offset * 10} ms dengan toleransi maksimum 50 ms. Peta waktu ditempatkan per kalimat.
- Suara narasi adalah TTS lokal dan ambience dibuat secara prosedural.

## Sinkronisasi narasi

{(out / 'voice-timing.md').read_text()}

## Waktu dan sumber daya

```text
{(out / 'render-time.txt').read_text()}
```
"""
(out / 'render-report.md').write_text(report)
