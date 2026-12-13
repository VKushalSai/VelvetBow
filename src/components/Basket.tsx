"use client";
import { Figure } from "./Figure";

export type Piece = { uid: number; kind: string; color: string; big: boolean; leaving: boolean; fresh: boolean };

// A drawn wicker basket. Pieces drop in on add and tumble out on remove.
// Drawn at 300×270 and scaled to fit, so it works on small phones.
export function Basket({ pieces, scale = 1, label }: { pieces: Piece[]; scale?: number; label: string }) {
  let x = 34, row = 0;
  const placed = pieces.map((p) => {
    const size = p.big ? 64 : 48, w = size - 8;
    if (x + w > 270) { row++; x = 34 + (row % 2) * 18; }
    const left = x, top = 182 - size - row * 34;
    x += w;
    return { ...p, size, left, top, tilt: ((p.uid * 37) % 23) - 11 };
  });

  return (
    <div role="img" aria-label={label} style={{ width: 300 * scale, height: 270 * scale }} className="relative mx-auto">
      <div style={{ width: 300, height: 270, transform: `scale(${scale})`, transformOrigin: "top left" }} className="absolute left-0 top-0">
        <svg viewBox="0 0 300 270" width="300" height="270" aria-hidden="true" className="absolute inset-0">
          <path d="M34 150C40 40 260 40 266 150" fill="none" stroke="#A8743F" strokeWidth="11" strokeLinecap="round" />
          <path d="M34 150C40 40 260 40 266 150" fill="none" stroke="#C99A62" strokeWidth="4" strokeDasharray="10 8" strokeLinecap="round" />
          <ellipse cx="150" cy="150" rx="134" ry="20" fill="#6E4524" />
        </svg>
        {placed.map((p) => (
          <div key={p.uid} style={{ position: "absolute", left: p.left, top: p.top, transform: `rotate(${p.tilt}deg)`, transition: "left .35s, top .35s", zIndex: p.leaving ? 3 : 1 }}>
            <div className={p.leaving ? "anim-fall" : p.fresh ? "anim-drop" : ""}>
              <Figure kind={p.kind} color={p.color} size={p.size} />
            </div>
          </div>
        ))}
        <svg viewBox="0 0 300 270" width="300" height="270" aria-hidden="true" className="pointer-events-none absolute inset-0" style={{ zIndex: 2 }}>
          <path d="M16 150L46 262C48 266 52 268 56 268L244 268C248 268 252 266 254 262L284 150C250 168 50 168 16 150Z" fill="#C48A4E" />
          <path d="M24 176C90 192 210 192 276 176M31 202C95 216 205 216 269 202M38 228C100 240 200 240 262 228M44 252C104 262 196 262 256 252" stroke="#9C6634" strokeWidth="5" fill="none" />
          <path d="M70 160L84 266M112 166L118 268M150 168L150 268M188 166L182 268M230 160L216 266" stroke="#A8743F" strokeWidth="3" fill="none" opacity=".7" />
          <path d="M16 150C50 170 250 170 284 150" stroke="#8A5A2C" strokeWidth="9" fill="none" strokeLinecap="round" />
          <path d="M118 158C130 150 140 150 150 160C160 150 170 150 182 158C170 168 160 166 150 162C140 166 130 168 118 158Z" fill="#4E1A63" />
          <circle cx="150" cy="160" r="5" fill="#3A1149" />
        </svg>
      </div>
    </div>
  );
}
