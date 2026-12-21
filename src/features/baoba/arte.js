// Arte do "Debaixo do Baobá" em SVG (texto puro): cena em papel recortado, trouxinhas de pano e fitas.
export const PANOS = ["Listrado", "Zigue-zague", "Xadrez", "Ondas", "Losango", "Folhas"];
export const FITA_COR = ["#b04a2a", "#d9952f", "#3d5a3a", "#26405e", "#7e2a35", "#f1dfb8"];

export const DEFS = `<defs>
<pattern id="bb-t0" width="14" height="14" patternUnits="userSpaceOnUse" patternTransform="rotate(90)"><rect width="14" height="14" fill="#b04a2a"/><rect width="5" height="14" fill="#d9952f"/><rect x="5" width="1.5" height="14" fill="#f6e2bd"/></pattern>
<pattern id="bb-t1" width="16" height="10" patternUnits="userSpaceOnUse"><rect width="16" height="10" fill="#f1dfb8"/><path d="M0 8 L4 2 L8 8 L12 2 L16 8" fill="none" stroke="#3d5a3a" stroke-width="2.6"/></pattern>
<pattern id="bb-t2" width="20" height="20" patternUnits="userSpaceOnUse"><rect width="20" height="20" fill="#d9952f"/><rect width="10" height="10" fill="#2b1d14"/><rect x="10" y="10" width="10" height="10" fill="#3d5a3a"/><rect x="2" y="13" width="6" height="2" fill="#f6e2bd"/><rect x="12" y="3" width="6" height="2" fill="#b04a2a"/></pattern>
<pattern id="bb-t3" width="18" height="12" patternUnits="userSpaceOnUse"><rect width="18" height="12" fill="#26405e"/><path d="M0 6 Q4.5 1 9 6 T18 6" fill="none" stroke="#9db4c9" stroke-width="2"/></pattern>
<pattern id="bb-t4" width="16" height="16" patternUnits="userSpaceOnUse"><rect width="16" height="16" fill="#7e2a35"/><path d="M8 1 L15 8 L8 15 L1 8Z" fill="none" stroke="#e8b04a" stroke-width="2"/></pattern>
<pattern id="bb-t5" width="18" height="18" patternUnits="userSpaceOnUse"><rect width="18" height="18" fill="#c98a2b"/><path d="M4 14 C4 8 9 5 13 4 C13 9 10 13 4 14Z" fill="#3d5a3a"/><path d="M4 14 L11 7" stroke="#f1dfb8" stroke-width="1"/></pattern>
<filter id="bb-ps" x="-20%" y="-20%" width="140%" height="140%"><feDropShadow dx="0" dy="3" stdDeviation="0" flood-color="#3b1d0f" flood-opacity=".28"/></filter>
<filter id="bb-ps2" x="-20%" y="-20%" width="140%" height="140%"><feDropShadow dx="0" dy="2" stdDeviation=".6" flood-color="#2b1208" flood-opacity=".35"/></filter>
<linearGradient id="bb-tronco" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#8a5a3c"/><stop offset=".45" stop-color="#6d4430"/><stop offset="1" stop-color="#4b2c1e"/></linearGradient>
</defs>`;

export const SELO = `<svg viewBox="0 0 120 120" aria-hidden="true"><circle cx="60" cy="60" r="56" fill="#3d5a3a"/><circle cx="60" cy="60" r="47" fill="#fbf1dc"/><path d="M36 94 C46 90 74 90 84 94" stroke="#7a4a2c" stroke-width="5" fill="none" stroke-linecap="round"/><path d="M60 92 C60 78 60 62 60 44" stroke="#3d5a3a" stroke-width="3.5" fill="none" stroke-linecap="round"/><path d="M60 48 C48 46 40 36 40 26 C52 26 60 36 60 48Z" fill="#4a6b3f"/><path d="M60 44 C72 40 80 30 80 20 C68 20 60 30 60 44Z" fill="#6f8f4f"/><path d="M60 68 C54 62 48 62 46 66 C48 72 54 72 60 68Z" fill="#b04a2a"/><path d="M60 68 C66 62 72 62 74 66 C72 72 66 72 60 68Z" fill="#b04a2a"/><path d="M59 69 C56 78 54 84 49 90 L53 89 L53 93 C58 86 60 78 61 70Z" fill="#d9952f"/><path d="M61 69 C65 77 68 82 73 87 L69 87 L70 91 C65 85 62 78 60 70Z" fill="#b04a2a"/><circle cx="60" cy="68" r="3" fill="#7e2a35"/></svg>`;

const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
export const doDa = (n) => (/a$/i.test(String(n || "").trim().split(/\s+/)[0]) ? "da" : "do");
export const primeiro = (n) => String(n || "").trim().split(/\s+/)[0];

export function trouxa(pano) {
  const f = `url(#bb-t${pano})`;
  return `<g class="bag">
    <path class="ear earL" style="transform-origin:46px 30px" d="M44 32 C36 22 30 12 22 4 C32 8 40 14 47 24Z" fill="${f}"/>
    <path class="ear earR" style="transform-origin:54px 30px" d="M56 32 C64 22 70 12 78 4 C68 8 60 14 53 24Z" fill="${f}"/>
    <path d="M42 34 C24 40 12 56 14 76 C16 96 34 104 50 104 C66 104 84 96 86 76 C88 56 76 40 58 34 C54 33 46 33 42 34Z" fill="${f}"/>
    <path d="M60 40 C76 48 82 62 80 78 C78 92 66 100 52 102 C68 92 74 76 70 60 C68 52 64 46 60 40Z" fill="#1e0d05" opacity=".22"/>
    <path d="M30 52 C26 60 24 70 26 78" stroke="#fff4dc" stroke-width="3" fill="none" stroke-linecap="round" opacity=".35"/>
    <path d="M40 66 C46 70 54 70 60 66 M36 84 C44 88 56 88 64 84" stroke="#1e0d05" stroke-width="1.4" fill="none" opacity=".22"/>
    <g class="knot" style="transform-origin:50px 32px"><rect x="38" y="28" width="24" height="9" rx="4.5" fill="#3b1d0f"/><path d="M50 34 C46 42 44 46 40 50 M50 34 C54 42 57 46 61 49" stroke="#3b1d0f" stroke-width="2.6" fill="none" stroke-linecap="round"/></g>
  </g>`;
}
export const trouxaSvg = (pano) => `<svg viewBox="0 0 100 110" aria-hidden="true">${trouxa(pano)}</svg>`;

export function fita(cor, x, y, s = 1) {
  return `<g transform="translate(${x} ${y}) scale(${s})">
    <path class="tail" d="M-1 2 C-6 14 -3 24 -8 36 L-3 34 L-2 38 C2 26 -1 14 3 3Z" fill="${cor}" stroke="#2b1208" stroke-opacity=".25" stroke-width=".6"/>
    <path class="tail" style="animation-delay:-1.2s" d="M1 2 C6 12 5 22 10 31 L5 30 L5 34 C1 24 1 12 -1 3Z" fill="${cor}" stroke="#2b1208" stroke-opacity=".25" stroke-width=".6"/>
    <path d="M1 2 C6 12 5 22 10 31 L5 30 L5 34 C1 24 1 12 -1 3Z" fill="#000" opacity=".12" pointer-events="none"/>
    <path d="M-7 -4 C-3 -1 3 -1 7 -4 C7 1 3 3 0 3 C-3 3 -7 1 -7 -4Z" fill="${cor}" stroke="#2b1208" stroke-opacity=".3" stroke-width=".6"/>
    <circle r="2.6" fill="${cor}" stroke="#2b1208" stroke-opacity=".35" stroke-width=".6"/>
  </g>`;
}

const quad = (p0, c, p1, t) => { const u = 1 - t; return [u * u * p0[0] + 2 * u * t * c[0] + t * t * p1[0], u * u * p0[1] + 2 * u * t * c[1] + t * t * p1[1]]; };
function galho(p0, c, p1, w0, w1) {
  const N = 18, L = [], R = [];
  for (let i = 0; i <= N; i++) {
    const t = i / N, p = quad(p0, c, p1, t), q = quad(p0, c, p1, Math.min(1, t + 0.01)), r = quad(p0, c, p1, Math.max(0, t - 0.01));
    let dx = q[0] - r[0], dy = q[1] - r[1]; const l = Math.hypot(dx, dy) || 1; dx /= l; dy /= l;
    const w = (w0 + (w1 - w0) * Math.pow(t, 0.8)) / 2;
    L.push([p[0] - dy * w, p[1] + dx * w]); R.push([p[0] + dy * w, p[1] - dx * w]);
  }
  const f = (a) => a.map((p) => p.map((v) => v.toFixed(1)).join(" ")).join(" L");
  const e = quad(p0, c, p1, 1);
  return `M${f(L)} Q${e[0].toFixed(1)} ${(e[1] - w1).toFixed(1)} ${R[N][0].toFixed(1)} ${R[N][1].toFixed(1)} L${f(R.reverse())}Z`;
}
const G = [
  [[176, 300], [120, 262], [52, 236], 26, 6], [[184, 292], [148, 214], [104, 160], 24, 6], [[196, 288], [190, 196], [166, 118], 24, 6],
  [[208, 288], [224, 196], [248, 120], 24, 6], [[218, 292], [264, 214], [304, 162], 24, 6], [[226, 300], [286, 262], [352, 238], 26, 6]
];
const SUB = [[0, .62, [24, 196], 7, 3], [1, .6, [66, 140], 8, 3], [2, .62, [128, 86], 8, 3], [2, .75, [198, 82], 6, 2.5], [3, .62, [290, 86], 8, 3], [4, .6, [344, 132], 8, 3], [5, .62, [380, 204], 7, 3], [3, .8, [226, 82], 5, 2], [1, .82, [120, 118], 5, 2]];
const GALHOS = (() => {
  const all = G.map((g) => ({ p0: g[0], c: g[1], p1: g[2], w0: g[3], w1: g[4] }));
  SUB.forEach(([gi, t, p1, w0, w1]) => { const g = G[gi], p0 = quad(g[0], g[1], g[2], t); all.push({ p0, c: [(p0[0] + p1[0]) / 2, Math.min(p0[1], p1[1]) - 6], p1, w0, w1 }); });
  return all;
})();
// mais lugares nos galhos para quando a casa inteira pendurar o seu presente
const SLOTS = (() => { const s = []; [.9, .66, .46, .78, .56, .36].forEach((t) => GALHOS.forEach((g, i) => { if (i >= 6 && t < .6) return; s.push(quad(g.p0, g.c, g.p1, t)); })); return s; })();
const FSLOTS = (() => { const s = []; [.78, .56, .34, .68, .46].forEach((t) => G.forEach((g) => s.push(quad(g[0], g[1], g[2], t)))); return s; })();

const FUNDO = (() => {
  const leaves = GALHOS.map((g, i) => {
    const [x, y] = g.p1, r = i < 6 ? 1 : .75;
    return `<g transform="translate(${x} ${y}) scale(${r})"><path d="M-26 2 C-18 -10 -4 -12 4 -6 C14 -14 28 -8 30 2 C22 8 8 8 0 4 C-8 10 -20 10 -26 2Z" fill="#4a6b3f"/><path d="M-16 -2 C-10 -10 0 -10 6 -4 C0 0 -8 2 -16 -2Z" fill="#6f8f4f"/></g>`;
  }).join("");
  return `<circle cx="290" cy="210" r="86" fill="#f7c867" filter="url(#bb-ps)"/>
  <circle cx="290" cy="210" r="74" fill="none" stroke="#fbe0a0" stroke-width="2" stroke-dasharray="2 8" opacity=".7"/>
  <g filter="url(#bb-ps)"><path d="M0 430 C60 404 120 418 170 408 C230 396 300 384 400 400 L400 560 L0 560Z" fill="#d07a4b"/><path d="M0 452 C80 436 140 448 210 440 C280 432 340 438 400 430 L400 560 L0 560Z" fill="#b25a35"/></g>
  <g filter="url(#bb-ps)">${GALHOS.map((g) => `<path d="${galho(g.p0, g.c, g.p1, g.w0, g.w1)}" fill="#5c3826"/>`).join("")}</g>
  <g filter="url(#bb-ps)">${leaves}</g>
  <path filter="url(#bb-ps)" d="M128 504 C140 470 142 420 150 380 C158 340 166 316 176 296 C186 286 214 286 226 296 C236 316 244 340 252 380 C260 420 262 470 274 504 Z" fill="url(#bb-tronco)"/>
  <path d="M190 300 C184 360 178 430 170 500 M206 300 C208 360 210 430 214 500 M222 304 C232 360 238 430 248 500" stroke="#3e2418" stroke-width="2.2" fill="none" opacity=".45"/>
  <path d="M160 360 C166 356 172 362 178 358 M232 420 C238 414 244 422 250 418 M150 450 C156 446 162 452 168 448" stroke="#a87652" stroke-width="2" fill="none" stroke-linecap="round"/>
  <path d="M0 492 C90 480 150 498 220 490 C300 482 350 494 400 486 L400 560 L0 560Z" fill="#7a3a22" filter="url(#bb-ps)"/>
  <g stroke="#5a2a17" stroke-width="2" stroke-linecap="round">${[30, 62, 96, 300, 334, 368].map((x) => `<path d="M${x} 498 l-4 -12 M${x + 4} 498 l1 -14 M${x + 8} 498 l5 -11"/>`).join("")}</g>`;
})();

// cena completa: presentes = [{id,nome,pano,fita,meu}]
export function cena(presentes, novoId) {
  let s = FUNDO;
  presentes.forEach((p, i) => { const [x, y] = FSLOTS[i % FSLOTS.length]; s += `<g class="f" data-f="${i}">${fita(FITA_COR[p.fita] || FITA_COR[0], x, y, .9)}</g>`; });
  presentes.forEach((p, i) => {
    const [x, y] = SLOTS[i % SLOTS.length], len = 10 + ((i * 7) % 4) * 7, sc = .4;
    s += `<g class="b${p.id === novoId ? " novo" : ""}" data-b="${i}"><g class="sw" style="transform-origin:${x}px ${y}px;animation-delay:${-((i * 1.3) % 6)}s">
      <line x1="${x}" y1="${y}" x2="${x}" y2="${y + len + 8}" stroke="#2b1208" stroke-width="1.3"/>
      <g transform="translate(${x - 50 * sc} ${y + len}) scale(${sc})" filter="url(#bb-ps2)">${trouxa(p.pano)}</g>
      ${p.meu ? `<g transform="translate(${x} ${y + len + 46})"><rect x="-36" y="0" width="72" height="19" rx="4" fill="#fffaf0" filter="url(#bb-ps2)"/><text y="13.5" text-anchor="middle" font-family="DM Sans, system-ui, sans-serif" font-weight="800" font-size="12" fill="#7e2a35">seu presente</text></g>` : ""}
    </g></g>`;
  });
  return s;
}
export { esc };
export const SELO_SVG = SELO;
