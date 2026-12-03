/**
 * Filtros de Mis Cabras. Todo se hace en el navegador con el rebaño ya cargado.
 * Dentro de un grupo se suman (Seca o Preñada); entre grupos se exigen todos.
 */
import { ESTADOS_PRODUCTIVOS, nombreValido, chapetaPrincipal } from './formateo';

export const SIN = 'sin'; // el dato no está puesto

export const edadEnMeses = (fecha, ref = new Date()) => {
  if (!fecha) return null;
  const [a, m, d] = String(fecha).slice(0, 10).split('-').map(Number);
  return Math.max(0, (ref.getFullYear() - a) * 12 + ref.getMonth() + 1 - m - (ref.getDate() < d ? 1 : 0));
};

const tramo = (valor, tramos) => (valor == null ? SIN : tramos.find(([, , tope]) => valor < tope)[0]);
const EDADES = [['e1', 'Menos de 6 meses', 6], ['e2', '6 a 12 meses', 12], ['e3', '1 a 2 años', 24], ['e4', '2 a 5 años', 60], ['e5', '5 años o más', Infinity]];
const PESOS = [['p1', 'Menos de 10 kg', 10], ['p2', '10 a 20 kg', 20], ['p3', '20 a 30 kg', 30], ['p4', '30 a 40 kg', 40], ['p5', '40 a 50 kg', 50], ['p6', '50 kg o más', Infinity]];
const PROPOSITOS = ['Leche', 'Carne', 'Doble propósito', 'Reproducción', 'Cría'];

const fijas = (lista, sin) => () => [...lista.map(([v, texto]) => ({ v, texto })), { v: SIN, texto: sin }];
// Opciones que salen de los datos: solo las razas, corrales y colores que hay
const deDatos = (valor, texto, sin) => (animales) => {
  const m = new Map();
  animales.forEach((a) => { const v = valor(a); if (v !== SIN && !m.has(v)) m.set(v, texto(a)); });
  return [...m].map(([v, t]) => ({ v, texto: t })).sort((x, y) => x.texto.localeCompare(y.texto, 'es', { numeric: true }))
    .concat(animales.some((a) => valor(a) === SIN) ? [{ v: SIN, texto: sin }] : []);
};
const raza = (a) => (a.idRaza ? String(a.idRaza) : SIN);
const corral = (a) => (a.idCorral ? String(a.idCorral) : SIN);
const color = (a) => a.colorPelaje || SIN;

/** principal: siempre a la vista. Los demás salen con el botón Filtros. */
export const GRUPOS = [
  { id: 'etapa', titulo: 'Tipo de estado', nota: 'solo hembras', principal: true,
    valor: (a) => (a.sexo === 'hembra' ? a.estadoProductivo || SIN : null),
    opciones: fijas(Object.entries(ESTADOS_PRODUCTIVOS).map(([v, e]) => [v, e.texto]), 'Sin definir') },
  { id: 'proposito', titulo: 'Propósito', principal: true, valor: (a) => a.proposito || SIN, opciones: fijas(PROPOSITOS.map((p) => [p, p]), 'Sin definir') },
  { id: 'sexo', titulo: 'Sexo', valor: (a) => a.sexo, opciones: () => [{ v: 'hembra', texto: 'Hembras' }, { v: 'macho', texto: 'Machos' }] },
  { id: 'raza', titulo: 'Raza', valor: raza, opciones: deDatos(raza, (a) => a.nombreRaza || '—', 'Sin raza') },
  { id: 'corral', titulo: 'Corral', valor: corral, opciones: deDatos(corral, (a) => a.nombreCorral || '—', 'Sin corral') },
  { id: 'edad', titulo: 'Edad', valor: (a) => tramo(edadEnMeses(a.fechaNacimiento), EDADES), opciones: fijas(EDADES, 'Sin fecha de nacimiento') },
  { id: 'peso', titulo: 'Último peso', valor: (a) => tramo(a.pesoActual, PESOS), opciones: fijas(PESOS, 'Sin pesar') },
  { id: 'color', titulo: 'Color', valor: color, opciones: deDatos(color, color, 'Sin color') },
  { id: 'foto', titulo: 'Fotos', valor: (a) => (a.fotos?.length || a.fotoUrl ? 'con' : SIN), opciones: () => [{ v: 'con', texto: 'Con foto' }, { v: SIN, texto: 'Sin foto' }] },
];

export const ORDENES = [
  ['chapeta', 'Chapeta'], ['recientes', 'Últimas registradas'], ['pesoMas', 'Más pesadas'], ['pesoMenos', 'Menos pesadas'], ['jovenes', 'Más jóvenes'], ['viejas', 'Más viejas'],
];

export const FILTROS_VACIOS = { busqueda: '', estado: 'activo', orden: 'chapeta', ...Object.fromEntries(GRUPOS.map((g) => [g.id, []])) };

const limpio = (t) => String(t ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
const pegado = (t) => limpio(t).replace(/[\s.\-_/]/g, ''); // "66 U" = "66u" = "66-U"

const chapetas = (a) => [a.chapetaNueva, a.chapetaVieja, a.codigo].filter(Boolean).map(pegado);

/** 0 = no coincide; más alto = mejor. Busca en chapetas, nombre, raza, corral, propósito, tipo de estado y color. */
const coincidencia = (a, q) => {
  const ch = chapetas(a); const p = pegado(q);
  if (p && ch.some((c) => c === p || c.replace(/^0+/, '') === p.replace(/^0+/, ''))) return 4;
  if (p && ch.some((c) => c.replace(/^0+/, '').startsWith(p.replace(/^0+/, '') || p))) return 3;
  if (p && ch.some((c) => c.includes(p))) return 2;
  const textos = [nombreValido(a.nombre), a.nombreRaza, a.nombreCorral, a.proposito, a.sexo, a.sexo === 'hembra' && ESTADOS_PRODUCTIVOS[a.estadoProductivo]?.texto, a.colorPelaje]
    .filter(Boolean).map(limpio);
  const palabras = limpio(q).split(/\s+/);
  const enTexto = (w) => textos.some((t) => t.split(/\s+/).some((x) => (/^\d+$/.test(w) ? x === w : x.startsWith(w))));
  return palabras.every((w) => enTexto(w)) ? 1 : 0;
};

const comparar = {
  chapeta: (a, b) => String(chapetaPrincipal(a)).localeCompare(String(chapetaPrincipal(b)), 'es', { numeric: true }),
  recientes: (a, b) => b.id - a.id,
  // Las que no tienen el dato van al final
  pesoMas: (a, b) => (b.pesoActual ?? -1) - (a.pesoActual ?? -1),
  pesoMenos: (a, b) => (a.pesoActual ?? 1e9) - (b.pesoActual ?? 1e9),
  jovenes: (a, b) => (b.fechaNacimiento || '0').localeCompare(a.fechaNacimiento || '0'),
  viejas: (a, b) => (a.fechaNacimiento || '9').localeCompare(b.fechaNacimiento || '9'),
};

/**
 * Devuelve { lista, estados, grupos, otrosEstados }.
 * El número de cada opción es cuántas cabras saldrían al tocarla, con lo demás que ya está puesto.
 */
export const filtrar = (animales, f) => {
  const q = f.busqueda.trim();
  const puntos = new Map();
  const base = q ? animales.filter((a) => { const n = coincidencia(a, q); puntos.set(a.id, n); return n > 0; }) : animales;
  const cumpleGrupo = (g, a) => !f[g.id].length || f[g.id].includes(g.valor(a));
  const cumpleEstado = (a) => !f.estado || a.estado === f.estado;

  const estados = { '': 0 }; const conteos = Object.fromEntries(GRUPOS.map((g) => [g.id, {}]));
  const lista = [];
  base.forEach((a) => {
    const fallan = GRUPOS.filter((g) => !cumpleGrupo(g, a));
    if (!fallan.length) { estados[a.estado] = (estados[a.estado] || 0) + 1; estados[''] += 1; }
    if (!cumpleEstado(a)) return;
    if (!fallan.length) lista.push(a);
    GRUPOS.forEach((g) => {
      if (fallan.length === 0 || (fallan.length === 1 && fallan[0] === g)) { const v = g.valor(a); conteos[g.id][v] = (conteos[g.id][v] || 0) + 1; }
    });
  });
  lista.sort((a, b) => (puntos.get(b.id) || 0) - (puntos.get(a.id) || 0) || comparar[f.orden](a, b) || comparar.chapeta(a, b));

  return {
    lista, estados, otrosEstados: estados[''] - lista.length,
    grupos: GRUPOS.map((g) => ({ ...g, opciones: g.opciones(animales).map((o) => ({ ...o, n: conteos[g.id][o.v] || 0, puesto: f[g.id].includes(o.v) })) })),
  };
};
