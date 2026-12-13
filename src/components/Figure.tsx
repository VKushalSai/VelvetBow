// Little drawings for each item (fruit, flowers, jars…), coloured per item.
export type FigureKind =
  | "fruit" | "grapes" | "pineapple" | "flower" | "stem" | "box" | "bar"
  | "packet" | "jar" | "bottle" | "candle" | "soap" | "book" | "sticks";

export const FIGURE_KINDS: FigureKind[] = ["fruit", "grapes", "pineapple", "flower", "stem", "box", "bar", "packet", "jar", "bottle", "candle", "soap", "book", "sticks"];

export function Figure({ kind, color, size = 48 }: { kind: string; color: string; size?: number }) {
  const c = color;
  return (
    <svg viewBox="0 0 64 64" width={size} height={size} aria-hidden="true" style={{ display: "block", flexShrink: 0 }}>
      {kind === "fruit" && (<>
        <circle cx="32" cy="36" r="20" fill={c} />
        <ellipse cx="25" cy="29" rx="5" ry="3.5" fill="#fff" opacity=".35" />
        <path d="M32 17C32 12 33 9 35 7" stroke="#6B4A2B" strokeWidth="2.5" fill="none" strokeLinecap="round" />
        <path d="M34 13C40 8 46 10 47 12C42 16 37 15 34 13Z" fill="#5E8C4A" />
      </>)}
      {kind === "grapes" && (<>
        {[[24,22,7],[38,22,7],[31,33,7],[18,34,6],[44,34,6],[25,45,6.5],[38,45,6.5],[31,55,6]].map(([x,y,r],i)=>(<circle key={i} cx={x} cy={y} r={r} fill={c} />))}
        <path d="M31 15C30 10 32 7 35 5" stroke="#6B4A2B" strokeWidth="2.5" fill="none" strokeLinecap="round" />
      </>)}
      {kind === "pineapple" && (<>
        <path d="M32 24L24 4L32 14L32 2L36 14L44 5L37 24Z" fill="#5E8C4A" />
        <ellipse cx="32" cy="42" rx="15" ry="19" fill={c} />
        <path d="M20 34L44 52M20 46L40 30M24 56L44 40M18 40L30 30" stroke="#A9741E" strokeWidth="1.5" fill="none" />
      </>)}
      {kind === "flower" && (<>
        <path d="M32 36L32 62" stroke="#5E8C4A" strokeWidth="3" />
        <path d="M32 50C24 46 20 48 18 52C24 54 28 53 32 50Z" fill="#5E8C4A" />
        {[[32,12],[21,21],[43,21],[25,33],[39,33]].map(([x,y],i)=>(<circle key={i} cx={x} cy={y} r="9" fill={c} />))}
        <circle cx="32" cy="23" r="6" fill="#F4C64E" />
      </>)}
      {kind === "stem" && (<>
        <path d="M32 30L32 62" stroke="#5E8C4A" strokeWidth="3" />
        <path d="M32 28L18 8L30 20ZM32 28L46 8L34 20ZM32 28L32 2L28 18ZM32 28L36 18L32 2ZM32 28L14 26L28 24ZM32 28L50 26L36 24Z" fill={c} />
        <circle cx="32" cy="26" r="3" fill="#F4C64E" />
      </>)}
      {kind === "box" && (<>
        <rect x="8" y="22" width="48" height="34" rx="3" fill={c} />
        <rect x="29" y="22" width="6" height="34" fill="#F4E2C2" /><rect x="8" y="36" width="48" height="6" fill="#F4E2C2" />
        <path d="M32 22C24 12 18 16 22 22ZM32 22C40 12 46 16 42 22Z" fill="#F4E2C2" />
      </>)}
      {kind === "bar" && (<g transform="rotate(-12 32 32)">
        <rect x="18" y="6" width="28" height="54" rx="3" fill={c} /><rect x="18" y="22" width="28" height="12" fill="#F4C64E" />
      </g>)}
      {kind === "packet" && (<>
        <path d="M12 10L52 10L50 58L14 58Z" fill={c} />
        <path d="M12 10L52 10L52 15L12 15Z" fill="#fff" opacity=".5" />
        <ellipse cx="32" cy="36" rx="11" ry="8" fill="#fff" opacity=".85" />
      </>)}
      {kind === "jar" && (<>
        <rect x="16" y="6" width="32" height="10" rx="2" fill="#C9A24A" />
        <rect x="13" y="15" width="38" height="44" rx="6" fill="#E9EEF0" opacity=".9" />
        {[[24,44,5],[35,47,5],[41,38,5],[29,35,5],[22,53,4],[38,54,4]].map(([x,y,r],i)=>(<circle key={i} cx={x} cy={y} r={r} fill={c} />))}
        <rect x="13" y="24" width="38" height="7" fill="#D6C2A0" />
      </>)}
      {kind === "bottle" && (<>
        <rect x="25" y="2" width="14" height="10" rx="2" fill="#2E2E2E" />
        <path d="M25 12L39 12L39 18C48 22 49 26 49 32L49 58C49 61 47 62 44 62L20 62C17 62 15 61 15 58L15 32C15 26 16 22 25 18Z" fill={c} />
        <rect x="15" y="36" width="34" height="14" fill="#fff" opacity=".7" />
      </>)}
      {kind === "candle" && (<>
        <path d="M32 6C36 12 36 16 32 18C28 16 28 12 32 6Z" fill="#F4A93B" />
        <path d="M32 18L32 24" stroke="#2E2E2E" strokeWidth="2" />
        <rect x="14" y="24" width="36" height="34" rx="6" fill={c} />
        <ellipse cx="32" cy="25" rx="18" ry="4" fill="#fff" opacity=".5" />
      </>)}
      {kind === "soap" && (<>
        <rect x="8" y="24" width="48" height="28" rx="8" fill={c} /><rect x="8" y="34" width="48" height="8" fill="#C9A882" />
        <circle cx="48" cy="18" r="4" fill="#fff" stroke="#C9B4D3" /><circle cx="54" cy="10" r="3" fill="#fff" stroke="#C9B4D3" />
      </>)}
      {kind === "book" && (<>
        <rect x="14" y="6" width="38" height="52" rx="3" fill={c} /><rect x="14" y="6" width="6" height="52" fill="#2E0E3B" opacity=".3" />
        <rect x="26" y="18" width="20" height="10" rx="2" fill="#fff" opacity=".8" />
      </>)}
      {kind === "sticks" && (<>
        {[18,29,40].map((x)=>(<rect key={x} x={x} y="4" width="6" height="56" rx="3" fill={c} />))}
        <rect x="14" y="30" width="36" height="14" rx="2" fill="#C9A882" />
      </>)}
    </svg>
  );
}
