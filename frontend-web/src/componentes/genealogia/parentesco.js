/** Cuentas de parentesco sobre la lista del rebaño (cada animal trae idPadre e idMadre). */
import { chapetaPrincipal } from '../../utilidades/formateo';

export const mapaDe = (rebano) => new Map(rebano.map((a) => [a.id, a]));

/** Ids de los ancestros y a cuántas generaciones están. */
export const ancestros = (id, mapa, max = 5) => {
  const vistos = new Map();
  let nivel = [id];
  for (let g = 1; g <= max && nivel.length; g += 1) {
    nivel = nivel.flatMap((x) => [mapa.get(x)?.idPadre, mapa.get(x)?.idMadre]).filter((x) => x && !vistos.has(x));
    nivel.forEach((x) => vistos.set(x, g));
  }
  return vistos;
};

export const hijosDe = (id, rebano) => (id ? rebano.filter((a) => a.idPadre === id || a.idMadre === id) : []);

export const descendientes = (id, rebano) => {
  const vistos = new Set();
  let nivel = hijosDe(id, rebano);
  while (nivel.length) {
    nivel = nivel.filter((a) => !vistos.has(a.id));
    nivel.forEach((a) => vistos.add(a.id));
    nivel = nivel.flatMap((a) => hijosDe(a.id, rebano));
  }
  return vistos;
};

// Mismo progenitor: el mismo animal registrado o, si no lo está, el mismo código anotado
const mismo = (a, b) => (a?.id || b?.id ? a?.id === b?.id : !!a?.codigo && a.codigo.trim().toUpperCase() === (b?.codigo || '').trim().toUpperCase());

export const hermanosDe = (id, padre, madre, rebano) => rebano
  .filter((a) => a.id !== id)
  .map((a) => ({
    animal: a,
    porPadre: mismo(padre, { id: a.idPadre, codigo: a.codigoPadre }),
    porMadre: mismo(madre, { id: a.idMadre, codigo: a.codigoMadre }),
  }))
  .filter((h) => h.porPadre || h.porMadre);

/** Si el padre y la madre son parientes, lo dice en una frase; si no, null. */
export const parentescoPadres = (idPadre, idMadre, mapa) => {
  const p = mapa.get(idPadre);
  const m = mapa.get(idMadre);
  if (!p || !m) return null;
  const aP = ancestros(idPadre, mapa);
  const aM = ancestros(idMadre, mapa);
  if (aM.has(idPadre)) return aM.get(idPadre) === 1 ? 'La madre es hija del padre.' : 'La madre desciende del padre.';
  if (aP.has(idMadre)) return aP.get(idMadre) === 1 ? 'El padre es hijo de la madre.' : 'El padre desciende de la madre.';
  const porPadre = p.idPadre && p.idPadre === m.idPadre;
  const porMadre = p.idMadre && p.idMadre === m.idMadre;
  if (porPadre && porMadre) return 'El padre y la madre son hermanos.';
  if (porPadre || porMadre) return 'El padre y la madre son medio hermanos.';
  const comun = [...aP.keys()].find((x) => aM.has(x));
  return comun ? `El padre y la madre tienen un ancestro en común: ${chapetaPrincipal(mapa.get(comun)) || 'sin chapeta'}.` : null;
};
