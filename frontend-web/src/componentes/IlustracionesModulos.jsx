import React, { useId } from 'react';

/*
 * Escenas del inicio, una por módulo. Van a 480×160 y se recortan por los lados
 * según el ancho (en el teléfono se ve solo el centro), así que lo que identifica
 * al módulo está siempre entre x=130 y x=350.
 *
 * El movimiento (clases esc-*) está en index.css: corre unos segundos al abrir
 * el inicio y vuelve al pasar el cursor por la tarjeta.
 */

const BLANCA = { pelo: '#fffaf2', sombra: '#e8dccb', oreja: '#f0d9c8', cuerno: '#b9a68c' };
const CAFE = { pelo: '#a9683f', sombra: '#87502e', oreja: '#7a4628', cuerno: '#d8c6a8' };
const CANELA = { pelo: '#e3b27c', sombra: '#c8925a', oreja: '#c8925a', cuerno: '#a58d6c' };
const GRIS = { pelo: '#6b625f', sombra: '#4d4644', oreja: '#4d4644', cuerno: '#cfc3b2' };

const CabezaCabra = ({ c, cria, macho, chapeta, mancha }) => (
  <g>
    {!cria && (
      <g fill="none" stroke={c.cuerno} strokeLinecap="round">
        <path d={macho ? 'M47 -104 C48 -126 32 -136 16 -126' : 'M47 -104 C46 -117 38 -123 29 -123'} strokeWidth={macho ? 7 : 5} />
      </g>
    )}
    <path d="M33 -97 C34 -109 49 -112 57 -105 C63 -99 71 -93 76 -87 C80 -81 76 -75 69 -75 C58 -75 46 -77 40 -83 C35 -87 33 -92 33 -97Z" fill={c.pelo} />
    {mancha && <path d="M49 -109 C56 -108 63 -99 76 -87 C78 -84 78 -81 76 -79 C66 -86 56 -94 49 -109Z" fill={mancha} />}
    {!cria && <path d="M52 -77 C52 -70 54 -65 58 -60 C62 -66 63 -71 62 -76Z" fill={c.sombra} />}
    <circle cx="72.5" cy="-83.5" r="1.5" fill="#5b3a2e" />
    <path d="M63 -78.5 C67 -77.5 71 -78 74 -79.5" stroke="#5b3a2e" strokeWidth="1.5" fill="none" strokeLinecap="round" />
    <ellipse cx="59" cy="-84" rx="4" ry="2.6" fill="#f7a59b" opacity="0.6" />
    <circle cx="55" cy="-95" r="3.6" fill="#2f2320" />
    <circle cx="56.2" cy="-96.3" r="1.2" fill="#fff" />
    <g className="esc-oreja" style={{ transformOrigin: '43px -98px' }}>
      <path d="M45 -100 C35 -103 23 -96 18 -84 C27 -80 40 -84 46 -92Z" fill={c.oreja} />
      {chapeta && <g><rect x="20" y="-90" width="13" height="12" rx="2.5" fill="#facc15" /><path d="M23 -86 h7 M23 -82.5 h5" stroke="#854d0e" strokeWidth="1.5" /></g>}
    </g>
  </g>
);

/* Cabra de perfil mirando a la derecha; (x, y) es el suelo bajo el cuerpo */
const Cabra = ({ x, y, e = 1, izquierda, c = BLANCA, cria, macho, ubre, chapeta, mancha, pasta }) => (
  <g transform={`translate(${x} ${y}) scale(${izquierda ? -e : e} ${e})`}>
    <ellipse cx="0" cy="1" rx="48" ry="5" fill="#000" opacity="0.13" />
    <g fill={c.sombra}>
      <path d="M-25 -40 h8 l-1 40 h-7Z M15 -40 h8 l-1 40 h-7Z" />
    </g>
    <path className="esc-cola" style={{ transformOrigin: '-37px -58px' }} d="M-40 -54 C-50 -60 -53 -70 -48 -76 C-44 -70 -36 -67 -32 -62Z" fill={c.sombra} />
    {ubre && <g><path d="M-26 -34 C-28 -18 -8 -18 -8 -33Z" fill="#f6b7ae" /><path d="M-20 -22 v6 M-14 -22 v6" stroke="#ea9a90" strokeWidth="4" strokeLinecap="round" /></g>}
    <path d="M-41 -50 C-42 -65 -29 -68 -12 -65 C4 -63 18 -66 28 -67 C41 -66 43 -50 37 -40 C32 -31 18 -29 0 -29 C-16 -28 -22 -30 -26 -24 L-28 0 h-8 L-38 -26 C-41 -36 -41 -42 -41 -50Z" fill={c.pelo} />
    <path d="M26 -42 h9 l-1 42 h-7Z" fill={c.pelo} />
    <path d="M-36.3 -5 h8.3 v5 h-8Z M26.5 -5 h8 v5 h-7.5Z M-24.6 -5 h7 v5 h-7Z M15.4 -5 h7 v5 h-7Z" fill="#4a3730" />
    {mancha && <path d="M-34 -62 C-20 -69 -6 -66 -4 -58 C-4 -48 -18 -42 -28 -45 C-38 -48 -40 -56 -34 -62Z" fill={mancha} />}
    <g className={pasta ? 'esc-pasta' : 'esc-cabeza'} style={{ transformOrigin: '28px -60px' }}>
      <path d="M10 -64 C22 -70 31 -84 35 -98 L55 -84 C50 -72 47 -56 38 -42 C28 -46 16 -54 10 -64Z" fill={c.pelo} />
      <g transform={cria ? 'translate(-9 17) scale(1.2)' : undefined}>
        <CabezaCabra c={c} cria={cria} macho={macho} chapeta={chapeta} mancha={mancha} />
      </g>
    </g>
  </g>
);

const Nube = ({ x, y, e = 1 }) => (
  <g className="esc-nube"><path transform={`translate(${x} ${y}) scale(${e})`} d="M0 0 a9 9 0 0 1 3 -17 a14 14 0 0 1 26 -3 a11 11 0 0 1 14 20Z" fill="#fff" opacity="0.85" /></g>
);
const Sol = ({ x, y, r = 14 }) => (
  <g><circle className="esc-latido" style={{ transformOrigin: `${x}px ${y}px` }} cx={x} cy={y} r={r * 1.6} fill="#fde68a" opacity="0.6" /><circle cx={x} cy={y} r={r} fill="#fbbf24" /></g>
);
const Pasto = ({ puntos, color = '#4d9a3a' }) => (
  <path d={puntos.map(([x, y]) => `M${x} ${y} l-3 -8 M${x + 3} ${y} v-11 M${x + 6} ${y} l3 -8`).join(' ')} stroke={color} strokeWidth="2" strokeLinecap="round" fill="none" />
);
const Cerca = ({ x, y, n, paso = 30, alto = 34, color = '#a8693a' }) => (
  <g fill={color}>
    <path d={`M${x - 6} ${y - alto + 8} h${paso * (n - 1) + 18} v5 h-${paso * (n - 1) + 18}Z M${x - 6} ${y - alto + 20} h${paso * (n - 1) + 18} v5 h-${paso * (n - 1) + 18}Z`} opacity="0.85" />
    {Array.from({ length: n }, (_, i) => <path key={i} d={`M${x + i * paso} ${y} v-${alto} l3.5 -5 l3.5 5 v${alto}Z`} />)}
  </g>
);
const Corazon = ({ x, y, e = 1, color = '#f43f5e', className }) => (
  <g transform={`translate(${x} ${y}) scale(${e})`}>
    <path className={className} d="M0 8 C-14 -2 -10 -12 -4 -11 C-1 -11 0 -8 0 -7 C0 -8 1 -11 4 -11 C10 -12 14 -2 0 8Z" fill={color} />
  </g>
);

const Fondo = ({ id, arriba, abajo }) => (
  <>
    <defs><linearGradient id={id} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={arriba} /><stop offset="1" stopColor={abajo} /></linearGradient></defs>
    <rect width="480" height="160" fill={`url(#${id})`} />
  </>
);

const ESCENAS = {
  // El rebaño: varias cabras distintas, cada una con su chapeta
  animales: (id) => (
    <>
      <Fondo id={id} arriba="#a7e3f5" abajo="#e6f8ea" />
      <Sol x={322} y={30} /><Nube x={60} y={48} /><Nube x={390} y={54} e={0.8} />
      <path d="M0 108 C80 74 150 80 230 100 C310 74 400 78 480 104 V160 H0Z" fill="#a5d977" />
      <Cerca x={8} y={122} n={16} color="#b98254" />
      <path d="M0 122 C120 112 340 112 480 122 V160 H0Z" fill="#74bf4f" />
      <Cabra x={58} y={134} e={0.72} c={GRIS} chapeta />
      <Cabra x={430} y={134} e={0.72} c={CANELA} izquierda chapeta />
      <Cabra x={328} y={142} e={0.82} c={CAFE} izquierda chapeta />
      <Cabra x={174} y={148} e={1} c={BLANCA} chapeta />
      <Pasto puntos={[[20, 152], [128, 154], [250, 153], [368, 154], [450, 148]]} />
    </>
  ),
  // El establo y sus divisiones, con las cabras detrás de la cerca
  corrales: (id) => (
    <>
      <Fondo id={id} arriba="#cfeefc" abajo="#f4fbdc" />
      <Nube x={46} y={40} /><Nube x={400} y={46} e={0.9} />
      <path d="M0 104 C120 78 360 78 480 104 V160 H0Z" fill="#b4dc74" />
      <path d="M186 112 V56 L240 20 L294 56 V112Z" fill="#d9483b" />
      <path d="M174 62 L240 14 L306 62 L298 70 L240 28 L182 70Z" fill="#8f2a22" />
      <path d="M216 112 V72 H264 V112Z" fill="#7a241d" /><path d="M216 72 L264 112 M264 72 L216 112 M216 72 H264 V112 H216Z" stroke="#fff3e6" strokeWidth="4" fill="none" />
      <circle cx="240" cy="50" r="8" fill="#fff3e6" />
      <path d="M0 112 H480 V160 H0Z" fill="#8cc63f" />
      <Cabra x={52} y={140} e={0.74} c={CANELA} />
      <Cabra x={154} y={142} e={0.8} c={BLANCA} />
      <Cabra x={326} y={142} e={0.8} c={CAFE} izquierda />
      <Cabra x={428} y={140} e={0.74} c={GRIS} izquierda />
      <Cerca x={4} y={156} n={17} paso={29.3} alto={36} color="#9a5b2c" />
      <g><path d="M237 158 v-28 h6 v28Z" fill="#6f3f1c" /><rect x="207" y="108" width="66" height="25" rx="4" fill="#f5d9a8" stroke="#9a5b2c" strokeWidth="3" /><text x="240" y="125" textAnchor="middle" fontSize="13" fontWeight="800" fill="#6f3f1c" fontFamily="inherit">CORRAL</text></g>
    </>
  ),
  // Papá y mamá arriba, la cría abajo, unidos por las ramas
  genealogia: (id) => {
    const Retrato = ({ x, y, r, n, aro, fondo, ...p }) => (
      <g transform={`translate(${x} ${y})`}>
        <clipPath id={`${id}-${n}`}><circle r={r - 2} /></clipPath>
        <circle r={r + 3} fill={aro} /><circle r={r - 1} fill={fondo} />
        <g clipPath={`url(#${id}-${n})`}><g transform={`scale(${(p.izquierda ? -1 : 1) * r / 40} ${r / 40}) translate(-44 ${p.cria ? 84 : 93})`}>
          <path d="M-6 -50 C18 -62 31 -84 35 -98 L55 -84 C50 -72 54 -50 44 -20 H-6Z" fill={p.c.pelo} />
          <CabezaCabra {...p} />
        </g></g>
      </g>
    );
    return (
      <>
        <Fondo id={id} arriba="#b8f0ea" abajo="#e9fbf4" />
        <path d="M0 136 C130 118 350 118 480 136 V160 H0Z" fill="#7cc46a" />
        <path d="M184 158 C212 146 214 110 206 70 H274 C266 110 268 146 296 158Z" fill="#8a5a34" />
        <g fill="#2f9e6d"><circle cx="120" cy="52" r="38" /><circle cx="360" cy="52" r="38" /><circle cx="240" cy="22" r="46" /></g>
        <g fill="#49b985"><circle cx="172" cy="34" r="42" /><circle cx="308" cy="34" r="42" /><circle cx="84" cy="76" r="22" /><circle cx="396" cy="76" r="22" /><circle cx="240" cy="52" r="36" /></g>
        <path className="esc-linea" d="M180 60 H300 M240 60 V106" stroke="#fff" strokeWidth="5" strokeDasharray="8 6" strokeLinecap="round" fill="none" />
        <Retrato n="p" x={172} y={56} r={34} aro="#4f7ff0" fondo="#dbe7ff" c={CAFE} macho />
        <Retrato n="m" x={308} y={56} r={34} aro="#ec5a93" fondo="#f9a8c9" c={BLANCA} izquierda />
        <Retrato n="h" x={240} y={117} r={29} aro="#fbbf24" fondo="#fff6d6" c={CANELA} cria />
      </>
    );
  },
  // La cabra y su vacuna
  salud: (id) => (
    <>
      <Fondo id={id} arriba="#bfe0ff" abajo="#eaf5ff" />
      <g fill="#fff" opacity="0.55"><path d="M50 30 h12 v-12 h12 v12 h12 v12 h-12 v12 h-12 v-12 h-12Z M412 66 h9 v-9 h9 v9 h9 v9 h-9 v9 h-9 v-9 h-9Z M118 70 h7 v-7 h7 v7 h7 v7 h-7 v7 h-7 v-7 h-7Z" /></g>
      <path d="M0 128 H480 V160 H0Z" fill="#8cc6f2" /><path d="M0 128 H480 V133 H0Z" fill="#6db0e6" />
      <g transform="translate(66 146)"><rect x="-30" y="-40" width="60" height="40" rx="7" fill="#ef4444" /><path d="M-12 -40 v-8 h24 v8" stroke="#b91c1c" strokeWidth="5" fill="none" /><path d="M-5 -33 h10 v8 h8 v10 h-8 v8 h-10 v-8 h-8 v-10 h8Z" fill="#fff" /></g>
      <Cabra x={254} y={148} e={1.08} c={BLANCA} mancha="#dcae80" chapeta />
      <g className="esc-jeringa"><g transform="translate(206 84) rotate(38)">
        <path d="M0 0 H-22" stroke="#64748b" strokeWidth="2.5" /><rect x="-76" y="-11" width="54" height="22" rx="4" fill="#fff" stroke="#2563eb" strokeWidth="3" /><rect x="-58" y="-8" width="34" height="16" rx="2" fill="#38bdf8" />
        <path d="M-46 -11 v7 M-36 -11 v7 M-56 -11 v7" stroke="#2563eb" strokeWidth="2" /><path d="M-76 0 h-18 M-96 -11 v22" stroke="#2563eb" strokeWidth="5" strokeLinecap="round" />
      </g></g>
      <g transform="translate(390 100)"><path d="M0 -38 C12 -28 22 -26 32 -26 C34 4 22 24 0 36 C-22 24 -34 4 -32 -26 C-22 -26 -12 -28 0 -38Z" fill="#2563eb" /><path d="M-14 0 l10 11 l19 -22" stroke="#fff" strokeWidth="7" fill="none" strokeLinecap="round" strokeLinejoin="round" /></g>
    </>
  ),
  // La madre con su cría
  reproduccion: (id) => (
    <>
      <Fondo id={id} arriba="#ffc2d6" abajo="#fff0ea" />
      <circle cx="240" cy="92" r="66" fill="#fff" opacity="0.5" />
      <path d="M0 122 C120 106 360 106 480 122 V160 H0Z" fill="#f2cf7c" />
      <path d="M24 140 l16 -5 M70 150 l18 4 M120 138 l14 -6 M356 142 l18 4 M400 134 l16 -6 M440 150 l18 -3 M236 154 l18 -3" stroke="#d6a848" strokeWidth="3" strokeLinecap="round" />
      <Cabra x={184} y={146} e={1.04} c={CAFE} ubre />
      <Cabra x={302} y={150} e={0.62} c={CANELA} cria izquierda />
      <Corazon x={276} y={44} e={1.5} className="esc-corazon" /><Corazon x={306} y={60} e={0.9} color="#fb7185" className="esc-corazon esc-tarde" /><Corazon x={252} y={22} e={0.7} color="#fda4af" className="esc-corazon" />
      <g transform="translate(402 68)"><rect x="-30" y="-26" width="60" height="56" rx="8" fill="#fff" /><path d="M-30 -12 v-6 a8 8 0 0 1 8 -8 h44 a8 8 0 0 1 8 8 v6Z" fill="#db2777" /><path d="M-16 -31 v10 M16 -31 v10" stroke="#831843" strokeWidth="4" strokeLinecap="round" /><g fill="#fbcfe8"><circle cx="-17" cy="0" r="4" /><circle cx="0" cy="0" r="4" /><circle cx="17" cy="0" r="4" /><circle cx="-17" cy="16" r="4" /></g><Corazon x={8} y={18} e={0.9} color="#db2777" /></g>
      <Corazon x={62} y={54} e={1.1} color="#fda4af" />
    </>
  ),
  // Sombra, agua y comida
  bienestar: (id) => (
    <>
      <Fondo id={id} arriba="#b5ecd0" abajo="#f1fbe7" />
      <Sol x={60} y={34} /><Nube x={392} y={42} />
      <path d="M0 116 C120 98 360 98 480 116 V160 H0Z" fill="#7fc95c" />
      <path d="M124 146 V46 h8 V146Z M348 146 V46 h8 V146Z" fill="#9a6336" />
      <path d="M96 54 L132 14 H348 L384 54Z" fill="#178a54" /><path d="M96 54 H384 V61 H96Z" fill="#0f6b40" /><path d="M170 14 L152 54 M222 14 L216 54 M274 14 L280 54 M318 14 L336 54" stroke="#0f6b40" strokeWidth="2.5" opacity="0.6" />
      <Cabra x={204} y={146} e={0.82} c={BLANCA} mancha="#a9683f" />
      <g><path d="M262 124 h74 l-8 24 h-58Z" fill="#a8693a" /><path d="M262 124 h74 v6 h-74Z" fill="#7d4a24" /><path d="M266 124 l4 -13 l5 10 l5 -16 l6 15 l6 -18 l6 17 l6 -15 l5 13 l6 -14 l5 12 l5 -9 l4 15Z" fill="#3fa54a" /></g>
      <g transform="translate(420 146)"><path d="M-34 -22 h68 l-7 22 h-54Z" fill="#64748b" /><ellipse cx="0" cy="-22" rx="34" ry="6" fill="#4cc3f7" /><path className="esc-latido" d="M-14 -23 h16" stroke="#fff" strokeWidth="2.5" strokeLinecap="round" /></g>
      <g transform="translate(300 78)"><g className="esc-latido"><circle r="21" fill="#fff" /><circle r="17" fill="#16a34a" /><path d="M-8 0 l6 7 l11 -13" stroke="#fff" strokeWidth="5" fill="none" strokeLinecap="round" strokeLinejoin="round" /></g></g>
      <Corazon x={92} y={96} e={1.1} color="#fb7185" className="esc-corazon" />
      <Pasto puntos={[[28, 150], [78, 144], [370, 154], [464, 142]]} color="#3f8f34" />
    </>
  ),
  // El ordeño
  produccion: (id) => (
    <>
      <Fondo id={id} arriba="#ffe3a3" abajo="#fff6dc" />
      <path d="M40 0 V124 M100 0 V124 M160 0 V124 M220 0 V124 M280 0 V124 M340 0 V124 M400 0 V124 M460 0 V124" stroke="#f1c978" strokeWidth="3" />
      <path d="M0 122 H480 V160 H0Z" fill="#dba35a" /><path d="M0 122 H480 V127 H0Z" fill="#b97f3a" />
      <Cabra x={222} y={136} e={1.05} c={BLANCA} mancha="#8a5230" ubre />
      <g className="esc-gota"><path d="M202 117 v7" stroke="#fff" strokeWidth="3.5" strokeLinecap="round" /></g>
      <g transform="translate(203 157) scale(0.95)"><path d="M-24 -26 h48 l-6 26 h-36Z" fill="#94a3b8" /><path d="M-24 -26 h14 l-4 26 h-4Z" fill="#cbd5e1" /><ellipse cx="0" cy="-26" rx="24" ry="5.5" fill="#fff" stroke="#94a3b8" strokeWidth="2.5" /></g>
      <g transform="translate(326 152)"><path d="M-15 0 a5 5 0 0 1 -5 -5 V-42 C-20 -54 -10 -56 -10 -64 V-72 H10 V-64 C10 -56 20 -54 20 -42 V-5 a5 5 0 0 1 -5 5Z" fill="#fff" stroke="#e2b25c" strokeWidth="3" /><path d="M-12 -80 H12 V-69 H-12Z" fill="#2f80ed" /><rect x="-20" y="-38" width="40" height="22" fill="#2f80ed" /><path d="M0 -35 C7 -27 6 -20 0 -20 C-6 -20 -7 -27 0 -35Z" fill="#fff" /></g>
      <g transform="translate(86 150)"><path d="M-26 0 V-46 C-26 -58 -14 -58 -14 -70 H14 C14 -58 26 -58 26 -46 V0Z" fill="#a3b1c2" /><path d="M-26 0 V-46 C-26 -58 -14 -58 -14 -70 H-6 C-6 -58 -14 -56 -14 -46 V0Z" fill="#d5dde7" /><rect x="-18" y="-79" width="36" height="10" rx="4" fill="#74859a" /><path d="M-26 -38 h52 M-26 -10 h52" stroke="#74859a" strokeWidth="3" /></g>
      <g transform="translate(414 150)"><path d="M-30 0 l5 -52 h38 l5 52Z" fill="#fff" opacity="0.9" stroke="#e2b25c" strokeWidth="3" /><path d="M-27 -30 h42 l3 30 h-48Z" fill="#fffdf8" /><path d="M14 -44 C36 -44 34 -12 17 -12" stroke="#e2b25c" strokeWidth="5" fill="none" /><path d="M-22 -14 h10 M-22 -26 h10 M-22 -38 h10" stroke="#e2903c" strokeWidth="2.5" /></g>
    </>
  ),
  // La báscula
  peso: (id) => (
    <>
      <Fondo id={id} arriba="#d3c4ff" abajo="#f4efff" />
      <path d="M0 126 H480 V160 H0Z" fill="#b7a2ee" /><path d="M0 126 H480 V131 H0Z" fill="#9a80df" />
      <path d="M36 96 L72 80 L104 86 L134 58" stroke="#8b5cf6" strokeWidth="5" fill="none" strokeLinecap="round" strokeLinejoin="round" /><g fill="#6d28d9"><circle cx="36" cy="96" r="5.5" /><circle cx="72" cy="80" r="5.5" /><circle cx="104" cy="86" r="5.5" /></g>
      <path d="M326 138 V70 h9 V138Z" fill="#5b5470" />
      <path d="M130 138 H342 l8 14 H122Z" fill="#5b5470" /><rect x="134" y="131" width="204" height="9" rx="4" fill="#d9d5e6" />
      <Cabra x={198} y={132} e={0.98} c={CANELA} />
      <g transform="translate(330 46)"><circle r="37" fill="#4c1d95" /><circle r="31" fill="#fff" /><path d="M0 -27 v6 M-19 -19 l4 4 M19 -19 l-4 4 M-27 0 h6 M27 0 h-6" stroke="#7c3aed" strokeWidth="3" strokeLinecap="round" /><g className="esc-aguja"><path d="M0 2 L0 -19" stroke="#e11d48" strokeWidth="4" strokeLinecap="round" /></g><circle r="4.5" fill="#4c1d95" /><text y="22" textAnchor="middle" fontSize="13" fontWeight="800" fill="#4c1d95" fontFamily="inherit">42 kg</text></g>
      <Cabra x={414} y={150} e={0.5} c={BLANCA} cria izquierda />
    </>
  ),
  // Las medidas del cuerpo y la calificación
  clasificacion: (id) => (
    <>
      <Fondo id={id} arriba="#fda4af" abajo="#ffdadd" />
      <path d="M0 130 H480 V160 H0Z" fill="#ee9aa4" /><path d="M0 130 H480 V135 H0Z" fill="#dc7885" />
      <path d="M126 22 h18 V148 h-18Z" fill="#fcd34d" stroke="#b45309" strokeWidth="2" /><path d="M126 36 h9 M126 50 h13 M126 64 h9 M126 78 h13 M126 92 h9 M126 106 h13 M126 120 h9 M126 134 h13" stroke="#92400e" strokeWidth="2.5" />
      <Cabra x={222} y={148} e={1.08} c={BLANCA} mancha="#e0b184" ubre />
      <g className="esc-linea" stroke="#be123c" strokeWidth="2.6" strokeDasharray="6 5" fill="none"><path d="M146 77 H262 M178 77 V148 M262 77 V148" /></g>
      <g fill="#fff" stroke="#be123c" strokeWidth="3.5"><circle cx="178" cy="78" r="5.5" /><circle cx="262" cy="78" r="5.5" /><circle cx="203" cy="122" r="5.5" /><circle cx="255" cy="134" r="5.5" /></g>
      <g transform="translate(330 104)"><path d="M-12 14 L-18 50 L0 38 L18 50 L12 14Z" fill="#9f1239" /><g className="esc-latido"><circle r="27" fill="#e11d48" /><circle r="20" fill="#fff" /><path d="M0 -14 L4.2 -5 L14 -4 L6.6 2.6 L8.8 12 L0 7 L-8.8 12 L-6.6 2.6 L-14 -4 L-4.2 -5Z" fill="#fbbf24" /></g></g>
      <g transform="translate(418 76)"><rect x="-32" y="-42" width="64" height="88" rx="7" fill="#fff" /><rect x="-13" y="-49" width="26" height="13" rx="4" fill="#9f1239" />{[-22, -4, 14, 32].map((v, i) => <g key={v}><rect x="-23" y={v} width="46" height="7" rx="3.5" fill="#ffe4e6" /><rect x="-23" y={v} width={[38, 28, 42, 33][i]} height="7" rx="3.5" fill="#fb7185" /></g>)}</g>
      <g transform="translate(66 78)"><rect x="-34" y="-20" width="60" height="42" rx="8" fill="#4c3b44" /><path d="M-18 -20 l5 -9 h18 l5 9Z" fill="#4c3b44" /><circle cx="-4" cy="1" r="14" fill="#fff" /><circle cx="-4" cy="1" r="9" fill="#60a5fa" /></g>
    </>
  ),
  // Las cuentas del rebaño
  reportes: (id) => (
    <>
      <Fondo id={id} arriba="#c3d0ff" abajo="#eef2ff" />
      <path d="M0 132 H480 V160 H0Z" fill="#9fb1f3" />
      <rect x="196" y="14" width="150" height="112" rx="10" fill="#fff" stroke="#4338ca" strokeWidth="5" /><path d="M236 128 L222 154 M306 128 L320 154" stroke="#4338ca" strokeWidth="6" strokeLinecap="round" />
      <path d="M212 108 H330" stroke="#c7d2fe" strokeWidth="3" />
      {[[218, 34, '#34d399'], [242, 52, '#60a5fa'], [266, 42, '#fbbf24'], [290, 66, '#f472b6'], [314, 78, '#6366f1']].map(([x, h, c], i) => <rect key={x} className="esc-barra" style={{ animationDelay: `${i * 0.12}s`, transformOrigin: `${x}px 106px` }} x={x} y={106 - h} width="15" height={h} rx="3" fill={c} />)}
      <Cabra x={152} y={150} e={0.84} c={BLANCA} mancha="#a9683f" />
      <g transform="translate(408 74)"><circle r="25" fill="none" stroke="#fff" strokeWidth="17" /><circle r="25" fill="none" stroke="#34d399" strokeWidth="13" strokeDasharray="70 157" /><circle r="25" fill="none" stroke="#fbbf24" strokeWidth="13" strokeDasharray="48 157" strokeDashoffset="-70" /><circle r="25" fill="none" stroke="#6366f1" strokeWidth="13" strokeDasharray="39 157" strokeDashoffset="-118" /></g>
    </>
  ),
};

const IlustracionModulo = ({ modulo, className = '' }) => {
  const id = `esc${useId().replace(/:/g, '')}`;
  return (
    <svg viewBox="0 0 480 160" preserveAspectRatio="xMidYMid slice" aria-hidden="true" focusable="false" className={`escena block ${className}`}>
      {ESCENAS[modulo](id)}
    </svg>
  );
};

export default IlustracionModulo;
