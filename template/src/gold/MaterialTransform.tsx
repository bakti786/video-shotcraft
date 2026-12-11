import React from 'react';
import {interpolate, random} from 'remotion';

const grains = Array.from({length: 91}, (_, index) => ({
  x: random(index * 41 + 3),
  width: random(index * 13 + 4),
  delay: random(index * 23 + 5),
  spin: random(index * 31 + 6),
}));
const clamp = {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'} as const;

export const MaterialTransform = ({kind, time}: {kind: 'grind' | 'refine' | 'cast'; time: number}) => {
  const pour = interpolate(time, [0.12, 0.68, 2, 2.4], [0, 1, 1, 0], clamp);
  const fill = interpolate(time, [0.5, 2.31], [0.07, 1], clamp);
  const cool = interpolate(time, [1.75, 2.85], [0, 1], clamp);

  return (
    <svg viewBox="0 0 1920 1080" width="1920" height="1080" style={{position: 'absolute', inset: 0}}>
      <defs>
        <radialGradient id="processBack"><stop stopColor="#32261e" /><stop offset="1" stopColor="#0d0b09" /></radialGradient>
        <linearGradient id="steelFace" x2="0.8" y2="1"><stop stopColor="#92887c" /><stop offset=".25" stopColor="#47413d" /><stop offset=".68" stopColor="#292827" /><stop offset="1" stopColor="#131414" /></linearGradient>
        <linearGradient id="stoneFace" x2="0.7" y2="1"><stop stopColor="#928069" /><stop offset=".4" stopColor="#4a4036" /><stop offset="1" stopColor="#160f0a" /></linearGradient>
        <linearGradient id="pool" x2="0.4" y2="1"><stop stopColor="#fff6bd" /><stop offset=".32" stopColor="#ffd570" /><stop offset=".65" stopColor="#bf6b11" /><stop offset="1" stopColor="#fbc367" /></linearGradient>
        <linearGradient id="barEdge" x2="0" y2="1"><stop stopColor="#ffe3a1" /><stop offset=".22" stopColor="#b77720" /><stop offset=".77" stopColor="#85541f" /><stop offset="1" stopColor="#d99739" /></linearGradient>
        <filter id="processGlow" x="-35%" y="-100%" width="170%" height="300%"><feGaussianBlur stdDeviation="28" /></filter>
        <clipPath id="vesselMask"><path d="M535 578 L1240 578 L1421 698 L688 698 Z" /></clipPath>
      </defs>
      <rect width="1920" height="1080" fill="url(#processBack)" />
      {kind === 'grind' ? <>
        <g transform="translate(0 -25)">
          {[675, 1245].map((at, i) => (
            <g key={at} transform={`translate(${at} 525)`}>
              <circle r="254" fill="url(#steelFace)" stroke="#a09382" strokeWidth="4" />
              <g transform={`rotate(${time * 40 * (i === 0 ? 1 : -1)})`}>
                {Array.from({length: 36}, (_, tooth) => <path key={tooth} transform={`rotate(${tooth * 10})`}
                  d="M -11 -252 L 12 -252 L 7 -208 L -8 -208 Z" fill="#141313" stroke="#aca095" strokeWidth="1.5" />)}
                <circle r="112" fill="#3e3833" stroke="#817467" strokeWidth="3" />
                <circle r="61" fill="url(#steelFace)" stroke="#222" strokeWidth="8" />
                <path d="M0 -30 v60" stroke="#95887b" strokeWidth="6" />
              </g>
            </g>
          ))}
          {grains.map(({x, width, delay, spin}, index) => {
            const phase = (time * (.25 + .35 * delay) + delay) % 1;
            const rawY = 110 + phase * 810;
            const rawX = 960 + (x - .5) * (phase < .51 ? 210 - phase * 197 : 113 + phase * 625);
            const size = (7 + width * 43) * (phase < .54 ? 1 : .19);
            return <path key={index}
              transform={`translate(${rawX} ${rawY}) rotate(${spin * 360 + phase * 190}) scale(${size})`}
              d="M-1 -.3 L-.5 -.9 L.6 -.7 L1 .25 L.2 1 L-.75 .6 Z" fill="url(#stoneFace)"
              stroke="#aa9279" strokeWidth=".045" opacity={Math.min(1, phase * 12, (1 - phase) * 13)} />;
          })}
        </g>
      </> : kind === 'refine' ? <>
        <path d="M490 415 L1242 415 L1440 533 L689 533 Z" fill="#777c79" stroke="#aaa99e" strokeWidth="3" />
        <path d="M524 431 L1213 431 L1372 517 L688 517 Z" fill="#2e4c4c" stroke="#142326" strokeWidth="3" />
        {[700, 848, 996, 1144].map((left, i) => {
          const drop = interpolate(time, [0, .32 + i * .09, 1.34 + i * .09], [-350, -324, 0], clamp);
          return <g key={left} transform={`translate(${left} ${drop})`}>
            <path d="M0 22 V177" stroke="#aca99c" strokeWidth="12" />
            <path d="M-53 172 L23 156 L68 197 L68 466 L-53 466 Z"
              fill={i % 2 === 1 ? 'url(#barEdge)' : 'url(#steelFace)'} stroke="#b4a384" strokeWidth="3" />
            <path d="M23 156 L68 197 L68 466" fill="none" stroke={i % 2 === 1 ? '#ebc776' : '#777977'} strokeWidth="5" />
          </g>;
        })}
        <path d="M490 415 L689 533 V764 L490 642 Z" fill="#242b2a" opacity=".98" />
        <path d="M689 533 H1440 V764 H689 Z" fill="#19312e" opacity=".91" stroke="#737e72" strokeWidth="4" />
        {grains.slice(0, 42).map(({x, delay, width}, index) => {
          const phase = (delay + time * (.1 + width * .09)) % 1;
          return <circle key={index} cx={702 + x * 702} cy={743 - phase * 196}
            r={1 + width * 4} fill={index % 3 ? '#879d87' : '#f2cf7d'}
            opacity={Math.sin(phase * Math.PI) * Math.min(.59, time * .42)} />;
        })}
      </> : <>
        <g transform="translate(0 16)">
          <path d="M477 563 L1256 563 L1480 708 L1480 779 L667 779 L477 649 Z" fill="#151311" stroke="#574735" strokeWidth="3" />
          <path d="M477 563 L1256 563 L1480 708 L667 708 Z M535 578 L688 698 L1421 698 L1240 578 Z"
            fill="url(#steelFace)" fillRule="evenodd" stroke="#8c7962" strokeWidth="2" />
          <path d="M535 578 L1240 578 L1421 698 L688 698 Z" fill="#1a110b" />
          <ellipse cx="995" cy="642" rx={335 * fill} ry="110" fill="#d7832c" filter="url(#processGlow)" opacity={.50 - .27 * cool} />
          <g clipPath="url(#vesselMask)">
            <ellipse cx="992" cy="642" rx={425 * fill} ry={76 * fill} fill="url(#pool)" opacity={1 - cool} />
            {[0, 1, 2, 3].map((ring) => {
              const phase = (time * 1.3 + ring / 4) % 1;
              return <ellipse key={ring} cx="991" cy="636" rx={phase * 360 * fill} ry={phase * 74 * fill}
                fill="none" stroke="#fff0a7" strokeWidth="2" opacity={pour * (1 - phase) * .55} />;
            })}
            <path d="M566 591 L1227 591 L1392 686 L703 686 L566 591 M703 686 H1392 V712 H706 Z"
              fill="url(#barEdge)" opacity={cool} />
            <path d="M566 591 L1227 591 L1392 686 L703 686 Z" fill="url(#pool)" opacity={cool} />
          </g>
          <path d="M949 -80 C 920 170 991 372 973 505 Q 968 595 992 635" stroke="#f78220"
            fill="none" strokeWidth="48" filter="url(#processGlow)" opacity={pour * .83} />
          <path d={`M949 -80 C ${916 + Math.sin(time * 15) * 13} 170 991 372 973 505 Q 968 595 992 635`}
            stroke="url(#pool)" fill="none" strokeWidth={13 + pour * 12} opacity={pour} />
        </g>
      </>}
      <rect width="1920" height="1080" fill="url(#processBack)" opacity=".10" />
    </svg>
  );
};
