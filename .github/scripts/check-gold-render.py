import json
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
- Visual sintetis 2.5D. Peta waktu ditempatkan per kalimat. Suara narasi adalah TTS lokal.

## Sinkronisasi narasi

{(out / 'voice-timing.md').read_text()}

## Waktu dan sumber daya

```text
{(out / 'render-time.txt').read_text()}
```
"""
(out / 'render-report.md').write_text(report)
