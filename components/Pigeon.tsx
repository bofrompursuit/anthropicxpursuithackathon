"use client";

import { useEffect, useState } from "react";

export type Level = 0 | 1 | 2 | 3;
export const LEVELS = ["SUSPECT", "STEPPING UP", "FRESH KICKS", "BODEGA BOSS"] as const;
const FILES = ["pigeon-suspect", "pigeon-stepping-up", "pigeon-fresh-kicks", "pigeon-bodega-boss"];
const ALTS = [
  "Pigeon looking unimpressed",
  "Pigeon giving a side-eye",
  "Pigeon nodding in approval",
  "Pigeon wearing a crown, guarding its bagel",
];

/** Uses public/pigeon/*.png when present; otherwise draws the built-in SVG pigeon. */
export function Pigeon({ level }: { level: Level }) {
  const [missing, setMissing] = useState<Record<number, boolean>>({});
  const [hopKey, setHopKey] = useState(0);
  useEffect(() => setHopKey((k) => k + 1), [level]);

  return (
    <div className="pigeon-figure hop" key={hopKey}>
      {missing[level] ? (
        <PigeonSvg level={level} />
      ) : (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={`/pigeon/${FILES[level]}.png`}
          alt={ALTS[level]}
          onError={() => setMissing((m) => ({ ...m, [level]: true }))}
        />
      )}
    </div>
  );
}

function PigeonSvg({ level }: { level: Level }) {
  const lid = [9, 6, 3, 2][level]; // eyelid droop: suspicious → approving
  const brow = [-8, -14, 6, 4][level];
  return (
    <svg viewBox="0 0 400 420" role="img" aria-label={ALTS[level]}>
      {/* shadow */}
      <ellipse cx="190" cy="398" rx="120" ry="12" fill="rgba(0,0,0,.25)" />
      {/* bagel on the curb */}
      <g transform="translate(300 352)">
        <ellipse cx="0" cy="0" rx="46" ry="30" fill="#C98A3D" stroke="#2b2b2b" strokeWidth="5" />
        <ellipse cx="0" cy="-3" rx="14" ry="8" fill="#3A3F47" stroke="#2b2b2b" strokeWidth="4" />
        <path d="M28 -22 L46 -6 L40 10 L22 2 Z" fill="#3A3F47" />
        {[[-26, -10], [-12, -20], [10, -18], [-30, 8], [16, 14]].map(([x, y], i) => (
          <ellipse key={i} cx={x} cy={y} rx="3" ry="1.6" fill="#FFF3D6" />
        ))}
      </g>
      {/* legs */}
      <g stroke="#E46F7A" strokeWidth="8" strokeLinecap="round" fill="none">
        <path d="M160 330 L150 388 M150 388 l-20 6 M150 388 l14 8" />
        <path d="M205 330 L212 388 M212 388 l-18 8 M212 388 l20 4" />
      </g>
      {/* tail + body */}
      <path d="M250 300 L340 330 L300 280 Z" fill="#5b6270" stroke="#2b2b2b" strokeWidth="5" strokeLinejoin="round" />
      <ellipse cx="185" cy="270" rx="105" ry="82" fill="#8E96A3" stroke="#2b2b2b" strokeWidth="6" />
      <path d="M200 240 C260 230 300 270 290 320 C250 320 210 300 200 240 Z" fill="#6E7683" stroke="#2b2b2b" strokeWidth="5" />
      <path d="M230 270 l40 6 M232 290 l38 10" stroke="#2b2b2b" strokeWidth="5" strokeLinecap="round" />
      {/* neck sheen */}
      <path d="M110 190 C120 240 170 250 205 225 L205 185 Z" fill="#5E9C83" opacity=".75" />
      <path d="M120 205 C140 235 175 238 200 222" fill="none" stroke="#8B5FA8" strokeWidth="10" opacity=".55" />
      {/* head */}
      <circle cx="160" cy="150" r="62" fill="#8E96A3" stroke="#2b2b2b" strokeWidth="6" />
      {/* beak */}
      <path d="M100 158 L66 170 L102 176 Z" fill="#3A3F47" stroke="#2b2b2b" strokeWidth="4" strokeLinejoin="round" />
      <ellipse cx="108" cy="150" rx="9" ry="6" fill="#F2F2F2" />
      {/* eye */}
      <circle cx="140" cy="140" r="17" fill="#fff" stroke="#2b2b2b" strokeWidth="4" />
      <circle cx="136" cy="143" r="7" fill="#D2382F" />
      <circle cx="136" cy="143" r="3.5" fill="#111" />
      <path d={`M121 ${140 - 17 + lid} Q140 ${126 + lid - 8} 159 ${140 - 17 + lid} L159 120 L121 120 Z`} fill="#8E96A3" stroke="#2b2b2b" strokeWidth="4" />
      <path d={`M118 ${118 + (brow < 0 ? 6 : 0)} L162 ${118 + brow / 2}`} stroke="#2b2b2b" strokeWidth="6" strokeLinecap="round" />
      {/* knit hat */}
      <path d="M100 118 C105 62 215 55 222 115 Z" fill="#D2382F" stroke="#2b2b2b" strokeWidth="6" strokeLinejoin="round" />
      <rect x="96" y="106" width="130" height="24" rx="10" fill="#2E8B57" stroke="#2b2b2b" strokeWidth="5" />
      {[112, 132, 152, 172, 192, 210].map((x) => (
        <circle key={x} cx={x} cy="118" r="3.5" fill="#FFFDF7" />
      ))}
      <circle cx="166" cy="56" r="16" fill="#FFFDF7" stroke="#2b2b2b" strokeWidth="5" />
      {level === 3 && (
        <path d="M120 70 L135 40 L150 62 L165 32 L180 62 L195 40 L208 72 Z" fill="#F5C518" stroke="#2b2b2b" strokeWidth="5" strokeLinejoin="round" />
      )}
      {/* scarf */}
      <path d="M108 196 C140 222 200 222 222 192 L228 214 C196 246 132 244 102 218 Z" fill="#D2382F" stroke="#2b2b2b" strokeWidth="5" />
      <path d="M128 212 l6 18 M152 218 l4 18 M178 218 l2 18 M202 210 l2 18" stroke="#2E8B57" strokeWidth="8" />
      <path d="M200 214 L214 290 L188 292 L182 220 Z" fill="#D2382F" stroke="#2b2b2b" strokeWidth="5" strokeLinejoin="round" />
      <path d="M190 240 l20 -2 M192 262 l20 -2" stroke="#2E8B57" strokeWidth="8" />
      {level === 2 && (
        <g stroke="#F5C518" strokeWidth="5" strokeLinecap="round">
          <path d="M60 110 l-18 -10 M56 132 l-22 0 M62 154 l-18 10" />
        </g>
      )}
    </svg>
  );
}
