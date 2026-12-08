/** Рисунок для главной: стопка документов с синей печатью и красной пометкой карандашом. */
const LINES = [0, 1, 2, 3, 4, 5, 6, 7, 8];

function Sheet({ x, y, r, title }: { x: number; y: number; r: number; title?: boolean }) {
  return (
    <g transform={`translate(${x} ${y}) rotate(${r})`}>
      <rect x="4" y="6" width="200" height="262" rx="2" fill="#0b1250" opacity=".22" />
      <rect width="200" height="262" rx="2" fill="#fff" />
      {title && <rect x="62" y="30" width="76" height="7" rx="2" fill="#1d2133" />}
      {title && <rect x="74" y="43" width="52" height="5" rx="2" fill="#9aa0ad" />}
      {LINES.map((i) => (
        <rect key={i} x={i % 3 === 0 ? 34 : 22} y={70 + i * 16} width={i % 3 === 2 ? 110 : i % 3 === 0 ? 144 : 156} height="4" rx="2" fill="#c9ccd4" />
      ))}
    </g>
  );
}

export function PaperStack() {
  return (
    <svg className="paper-stack" viewBox="0 0 380 320" role="img" aria-label="Стопка документов с печатью">
      <defs>
        <path id="seal-ring" d="M 0,-47 a 47,47 0 1,1 -0.1,0" />
      </defs>
      <Sheet x={150} y={34} r={7} />
      <Sheet x={110} y={30} r={-4} />
      <Sheet x={70} y={46} r={2} title />
      {/* пометка карандашом «проверить» */}
      <path d="M 96 203 C 130 196, 190 198, 232 204 C 240 213, 160 216, 100 212" fill="none" stroke="#e2492b" strokeWidth="2.4" strokeLinecap="round" transform="rotate(2 160 205)" />
      <g transform="translate(262 226) rotate(-14)" fill="none" stroke="#3446e0" opacity=".88">
        <circle r="58" strokeWidth="3.5" />
        <circle r="38" strokeWidth="1.6" />
        <text fill="#3446e0" stroke="none" fontSize="11.5" fontWeight="700" letterSpacing="2.2" fontFamily="Golos Text, sans-serif">
          <textPath href="#seal-ring">LEGAL LEGO ★ ҚАЗАҚСТАН ★ 2026 ★</textPath>
        </text>
        <text fill="#3446e0" stroke="none" fontSize="24" fontWeight="800" textAnchor="middle" y="9" fontFamily="Golos Text, sans-serif">LL</text>
      </g>
    </svg>
  );
}
