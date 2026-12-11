import React from 'react';
import {AbsoluteFill, Audio, Img, OffthreadVideo, interpolate, random, Sequence, staticFile, useCurrentFrame} from 'remotion';
import cues from './cues.json';
import {MaterialTransform} from './MaterialTransform';

const cuts = [0, 4, 12, 20, 28, 36, 44, 51, 57, 60];
const images = ['ore', 'mine', 'crusher', 'recovery', 'furnace', 'refinery', 'casting', 'jewelry', 'reveal'];
const palettes = ['#d4a04f', '#b7a08b', '#b69877', '#f9cf67', '#ff7423', '#b8d9df', '#ffcb58', '#e6c183', '#f2c66d'];
const clamp = {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'} as const;

const seed = (i: number, offset: number) => random(i * 17 + offset * 501);
const dots = Array.from({length: 68}, (_, i) => ({
  x: seed(i, 1), y: seed(i, 2), rate: seed(i, 3), size: seed(i, 4), glint: seed(i, 5),
}));

function Grain({part, elapsed}: {part: number; elapsed: number}) {
  const color = palettes[part];
  return (
    <svg width="1920" height="1080" style={{position: 'absolute', inset: 0}} viewBox="0 0 1920 1080">
      {dots.map(({x, y, rate, size, glint}, i) => {
        const phase = (x + elapsed * (0.09 + rate * 0.2)) % 1;
        let left = (x + elapsed * (rate - 0.38) * 0.05 + 1) % 1 * 1920;
        let top = (y - elapsed * (0.01 + rate * 0.03) + 1) % 1 * 1080;
        let radius = 0.6 + size * 2.7;
        let opacity = (0.09 + glint * 0.37) * Math.sin(phase * Math.PI);
        if (part === 2) {
          left = 940 + (x - 0.5) * (390 + phase * 270);
          top = 225 + phase * 670;
          radius = (4 + size * 22) * (1 - phase * 0.8);
          opacity *= 1.4;
        }
        if (part === 3) {
          const angle = x * Math.PI * 2 + elapsed * (0.36 + rate * 0.25);
          left = 980 + Math.cos(angle) * (170 + y * 490);
          top = 590 + Math.sin(angle) * (85 + y * 250);
          radius = 1 + size * 4;
          opacity *= 1.6;
        }
        if (part === 4 || part === 6 || part === 7) {
          left = 960 + (x - 0.5) * phase * (part === 7 ? 600 : 1050);
          top = 675 - phase * (90 + y * 560);
          radius = (0.5 + size * 4) * (1 - phase);
          opacity *= 1.7;
        }
        return part === 2 ? (
          <path key={i} d={`M ${left} ${top - radius} l ${radius} ${radius * 0.8} l ${-radius * 0.4} ${radius} l ${-radius * 1.3} ${-radius * 0.3} z`}
            fill={color} stroke="#261713" opacity={opacity} />
        ) : <circle key={i} cx={left} cy={top} r={radius} fill={color} opacity={opacity} />;
      })}
    </svg>
  );
}

function ProcessMotion({part, elapsed}: {part: number; elapsed: number}) {
  const glow = (1 + Math.sin(elapsed * 9)) / 2;
  const flow = Math.max(0, Math.sin(Math.min(1, elapsed / 4) * Math.PI));
  return (
    <svg width="1920" height="1080" style={{position: 'absolute', inset: 0, mixBlendMode: 'screen'}} viewBox="0 0 1920 1080">
      <defs>
        <linearGradient id="heat"><stop stopColor="#722003" stopOpacity="0" /><stop offset=".48" stopColor="#fb7c29" /><stop offset=".7" stopColor="#fff5be" /><stop offset="1" stopColor="#e27317" stopOpacity="0" /></linearGradient>
        <radialGradient id="hot"><stop stopColor="#ffad46" stopOpacity=".62" /><stop offset="1" stopColor="#ed5525" stopOpacity="0" /></radialGradient>
      </defs>
      {part === 3 && Array.from({length: 6}, (_, i) => {
        const wave = (elapsed * .45 + i / 6) % 1;
        return <ellipse key={i} cx={987} cy={592} rx={120 + wave * 530} ry={49 + wave * 245}
          fill="none" stroke="#d4a657" strokeWidth={2.5} opacity={Math.sin(wave * Math.PI) * .17} />;
      })}
      {(part === 4 || part === 6) && <>
        <ellipse cx={985} cy={682} rx={320} ry={182} fill="url(#hot)" opacity={0.34 + 0.28 * glow} />
        {part === 6 && elapsed < 4.2 && (
          <path d={`M 943 249 C ${935 + glow * 9} 423 976 518 1023 655`} fill="none"
            stroke="url(#heat)" strokeWidth={12 + glow * 7} opacity={flow * .63} />
        )}
      </>}
      {part === 5 && <rect x={-460 + elapsed * 313} y={355} width={220} height={480} fill="url(#heat)" opacity=".09" />}
    </svg>
  );
}

const archival = {
  1: {from: 0, frames: 128, file: 'grasberg.mp4', label: 'ARSIP SATELIT · GRASBERG, PAPUA'},
  2: {from: 32, frames: 90, file: 'quartz-stamp.mp4', label: 'ARSIP · MESIN PENUMBUK KUARSA'},
} as const;

function Shot({part, includeArchive}: {part: number; includeArchive: boolean}) {
  const frame = useCurrentFrame();
  const elapsed = frame / 30;
  const duration = cuts[part + 1] - cuts[part];
  const progress = frame / (duration * 30);
  const direction = part % 2 ? -1 : 1;
  const insert = elapsed > duration * 0.54 && part > 0 && part < 8;
  const cutProgress = insert ? (progress - 0.54) / 0.46 : progress;
  const zoom = (insert ? 1.35 : 1.09) + cutProgress * (insert ? .12 : .11);
  const clip = includeArchive ? archival[part as keyof typeof archival] : undefined;
  const showArchive = clip && frame >= clip.from && frame < clip.from + clip.frames;
  const transitionTime = elapsed - (part === 2 ? 4.08 : part === 5 ? 4.0 : 0.08);
  const diagram = transitionTime >= 0 && (
    part === 2 || (part === 5 && transitionTime < 2.9) || (part === 6 && transitionTime < 3.02)
  );
  const reveal = part === 0 ? interpolate(elapsed, [1.54, 2.43], [0, 100], clamp) : 0;
  return (
    <AbsoluteFill style={{overflow: 'hidden'}}>
      <AbsoluteFill style={{
        transform: `translate(${direction * (insert ? 4.2 : -2.5 + cutProgress * 3.5)}%, ${insert ? -4.5 + cutProgress * 2 : 0}%) scale(${zoom})`,
        filter: insert ? 'contrast(1.12) saturate(.94)' : 'contrast(1.08) saturate(.91)',
      }}>
        <Img src={staticFile(`gold/${images[part]}.jpg`)} style={{width: '100%', height: '100%', objectFit: 'cover'}} />
        {part === 6 && elapsed >= 4.6 && <span style={{
          position: 'absolute', left: '39%', top: '41%', transform: 'rotate(-9deg) skewX(-25deg) scaleY(.76)',
          color: '#3c250d', opacity: .73, fontSize: 34, fontWeight: 900, letterSpacing: 4,
          textShadow: '1px 2px #e2a442',
        }}>999.9</span>}
      </AbsoluteFill>
      {part === 0 && reveal > 0 && <Img src={staticFile('gold/reveal.jpg')} style={{
        position: 'absolute', width: '100%', height: '100%', objectFit: 'cover',
        clipPath: `inset(0 ${100 - reveal}% 0 0)`, transform: `scale(${1.08 + progress * .10})`,
      }} />}
      <Grain part={part} elapsed={elapsed} />
      <ProcessMotion part={part} elapsed={elapsed} />
      {clip && <Sequence from={clip.from} durationInFrames={clip.frames}>
        <OffthreadVideo src={staticFile(`gold/${clip.file}`)} muted style={{
          width: '100%', height: '100%', objectFit: 'contain', backgroundColor: '#080706',
        }} />
      </Sequence>}
      {showArchive && <div style={{
        position: 'absolute', top: 65, left: 72, color: '#ffefda',
        background: '#12100fdd', padding: '9px 13px', fontSize: 20, letterSpacing: 2.5,
      }}>{clip.label}</div>}
      {diagram && <MaterialTransform kind={part === 2 ? 'grind' : part === 5 ? 'refine' : 'cast'} time={transitionTime} />}
      <AbsoluteFill style={{
        background: 'radial-gradient(ellipse at 53% 47%,transparent 38%,#070605 100%),linear-gradient(0deg,#080706 0%,transparent 25%)',
        opacity: .71,
      }} />
      <AbsoluteFill style={{
        backgroundColor: part === 4 || part === 6 ? '#ffad45' : '#d7bd93',
        mixBlendMode: 'screen', opacity: interpolate(frame, [0, 7, 14], [part === 0 ? 0 : .24, .06, 0], clamp),
      }} />
    </AbsoluteFill>
  );
}

export function FromMineToGold({poster = false, includeArchive = false}: {poster?: boolean; includeArchive?: boolean}) {
  const frame = useCurrentFrame();
  const second = frame / 30;
  const caption = cues.find(([from, to]) => second >= Number(from) && second < Number(to))?.[2];
  return (
    <AbsoluteFill style={{backgroundColor: '#100c09', color: '#f6ebd8', fontFamily: 'Arial, sans-serif'}}>
      {cuts.slice(0, -1).map((from, part) => <Sequence key={from} from={from * 30} durationInFrames={(cuts[part + 1] - from) * 30}>
        <Shot part={part} includeArchive={includeArchive} />
      </Sequence>)}
      {!poster && <Audio src={staticFile('gold/mix.wav')} />}
      {!poster && second < 3.85 && <span style={{
        position: 'absolute', left: 74, top: 68, fontSize: 21, letterSpacing: 4, textShadow: '0 2px 10px #000',
      }}>VISUAL ILUSTRATIF</span>}
      {poster ? <div style={{
        position: 'absolute', left: 104, top: 112, fontWeight: 800, fontSize: 119, lineHeight: .96,
        letterSpacing: -4, color: '#fff2d0', textShadow: '0 3px 24px #000',
      }}>DARI BATUAN<br />JADI EMAS</div> : second >= 57.4 && <div style={{
        position: 'absolute', top: 98, left: 0, right: 0, textAlign: 'center',
        fontFamily: 'Georgia, serif', fontSize: 67, letterSpacing: 1.2, textShadow: '0 2px 18px #000',
        opacity: interpolate(second, [57.4, 58.25], [0, 1], clamp),
      }}>Layak Punya</div>}
      {!poster && caption && <div style={{
        position: 'absolute', left: 225, right: 225, bottom: 64, textAlign: 'center',
        fontSize: 43, fontWeight: 600, lineHeight: 1.18, textShadow: '0 2px 5px #000,0 2px 16px #000',
      }}>{caption}</div>}
    </AbsoluteFill>
  );
}
