import React, { useMemo, useState } from 'react';
import { AlertTriangle, PenLine, Plus, X } from 'lucide-react';
import { chapetaPrincipal, nombreValido } from '../../utilidades/formateo';
import { hermanosDe, hijosDe, mapaDe, parentescoPadres } from './parentesco';
import SelectorPariente, { FotoAnimal } from './SelectorPariente';

const ARO = { macho: 'ring-blue-400', hembra: 'ring-pink-400' };

// Círculo con la foto, o el hueco para llenar
const Retrato = ({ rol, animal, codigo, grande, onClick, onQuitar }) => {
  const medida = grande ? 'w-20 h-20' : 'w-12 h-12';
  const conocido = animal || codigo;
  const texto = animal ? chapetaPrincipal(animal) : codigo;
  const Caja = onClick ? 'button' : 'div';
  return (
    <div className="flex flex-col items-center min-w-0 w-full relative">
      <Caja {...(onClick ? { type: 'button', onClick, 'aria-label': `${rol}: ${texto || 'elegir'}` } : {})}
        className={`${medida} rounded-full shrink-0 flex items-center justify-center overflow-hidden transition-transform ${onClick ? 'hover:scale-105 active:scale-95 focus:outline-hidden focus-visible:outline-2 focus-visible:outline-teal-600' : ''} ${
          animal ? `ring-4 ${ARO[animal.sexo] || 'ring-teal-400'} bg-white`
            : codigo ? 'border-2 border-dashed border-amber-400 bg-amber-50 text-amber-600'
              : `border-2 border-dashed ${onClick ? 'border-teal-400 bg-teal-50 text-teal-600' : 'border-gray-300 text-gray-400'}`}`}>
        {animal ? <FotoAnimal key={animal.id} animal={animal} className="w-full h-full animate-aparecer" />
          : codigo ? <PenLine className="w-6 h-6" />
            : onClick ? <Plus className="w-7 h-7" /> : <span className="text-sm">?</span>}
      </Caja>
      {onQuitar && conocido && (
        <button type="button" onClick={onQuitar} aria-label={`Quitar ${rol.toLowerCase()}`} title={`Quitar ${rol.toLowerCase()}`}
          className="absolute -top-1 left-1/2 ml-6 w-8 h-8 rounded-full bg-white border border-gray-300 text-gray-500 hover:text-red-600 shadow-sm flex items-center justify-center">
          <X className="w-4 h-4" />
        </button>
      )}
      <span className={`mt-2 text-gray-500 leading-tight ${grande ? 'text-xs' : 'text-[11px]'}`}>{rol}</span>
      {conocido && <span className={`font-bold text-gray-800 truncate max-w-full ${grande ? 'text-base' : 'text-xs'}`}>{texto}</span>}
      {grande && conocido && <span className="text-xs text-gray-500 truncate max-w-full">{animal ? nombreValido(animal.nombre) || animal.nombreRaza : 'No registrado'}</span>}
      {grande && !conocido && onClick && <span className="text-sm font-semibold text-teal-700">Elegir</span>}
    </div>
  );
};

// Líneas entre filas: x1 y x2 (porcentaje) se juntan en x
const Union = ({ pares }) => (
  <svg viewBox="0 0 100 20" preserveAspectRatio="none" className="w-full h-6 col-span-4" aria-hidden="true">
    {pares.flatMap(({ desde, hasta }) => desde.map(({ x, viva }) => (
      <path key={`${x}-${hasta}`} d={`M${x} 0 V10 H${hasta} V20`} fill="none" vectorEffect="non-scaling-stroke"
        className={viva ? 'stroke-teal-500' : 'stroke-gray-300'} strokeWidth={viva ? 2.5 : 1.5} strokeDasharray={viva ? undefined : '4 4'} />
    )))}
  </svg>
);

const Grupo = ({ titulo, animales, nota, onAbrir }) => animales.length > 0 && (
  <div>
    <p className="text-sm font-semibold text-gray-700 mb-2">{titulo} ({animales.length})</p>
    <div className="flex gap-3 overflow-x-auto pb-2">
      {animales.map((a) => {
        const Caja = onAbrir ? 'button' : 'div';
        return (
          <Caja key={a.id} {...(onAbrir ? { type: 'button', onClick: () => onAbrir(a) } : {})} className="w-16 shrink-0 text-center">
            <FotoAnimal animal={a} className="w-12 h-12 rounded-full mx-auto border border-gray-200" />
            <span className="block text-xs font-bold text-gray-800 truncate mt-1">{chapetaPrincipal(a)}</span>
            {nota && <span className="block text-[11px] text-gray-500 leading-tight">{nota(a)}</span>}
          </Caja>
        );
      })}
    </div>
  </div>
);

/**
 * Árbol de una cabra: abuelos, padres, hermanos y crías, con sus fotos.
 * Es la misma información del módulo Genealogía.
 *
 *   animal      { id?, sexo, chapetaNueva, nombre, fechaNacimiento, fotoUrl }
 *   padre/madre { id, codigo }: animal registrado, o solo el código anotado
 *   onCambiar   (rol, { id, codigo }) al elegir o quitar; sin él, solo se mira
 *   onAbrir     (animal) al tocar a un pariente
 */
const ArbolFamiliar = ({ animal, padre, madre, rebano, onCambiar, onAbrir }) => {
  const [eligiendo, setEligiendo] = useState(null); // 'padre' | 'madre'
  const mapa = useMemo(() => mapaDe(rebano), [rebano]);
  const p = mapa.get(padre?.id);
  const m = mapa.get(madre?.id);
  const hermanos = hermanosDe(animal.id, padre, madre, rebano);
  const hijos = hijosDe(animal.id, rebano);
  const aviso = parentescoPadres(padre?.id, madre?.id, mapa);

  const abuelo = (hijo, rol) => {
    const a = mapa.get(rol === 'padre' ? hijo?.idPadre : hijo?.idMadre);
    const codigo = rol === 'padre' ? hijo?.codigoPadre : hijo?.codigoMadre;
    return { rol: rol === 'padre' ? 'Abuelo' : 'Abuela', animal: a, codigo, viva: !!(a || codigo) };
  };
  const abuelos = [abuelo(p, 'padre'), abuelo(p, 'madre'), abuelo(m, 'padre'), abuelo(m, 'madre')];
  const hayAbuelos = abuelos.some((a) => a.viva);
  const tocar = (rol, a) => (onCambiar ? () => setEligiendo(rol) : a && onAbrir ? () => onAbrir(a) : undefined);

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-4 justify-items-center max-w-md mx-auto pt-2">
        {hayAbuelos && (
          <>
            {abuelos.map((a, i) => <Retrato key={i} rol={a.rol} animal={a.animal} codigo={a.codigo} onClick={a.animal && onAbrir ? () => onAbrir(a.animal) : undefined} />)}
            <Union pares={[{ hasta: 25, desde: [{ x: 12.5, viva: abuelos[0].viva }, { x: 37.5, viva: abuelos[1].viva }] },
              { hasta: 75, desde: [{ x: 62.5, viva: abuelos[2].viva }, { x: 87.5, viva: abuelos[3].viva }] }]} />
          </>
        )}
        {[['padre', 'Padre', p, padre], ['madre', 'Madre', m, madre]].map(([rol, titulo, a, dato]) => (
          <div key={rol} className="col-span-2 w-full">
            <Retrato grande rol={titulo} animal={a} codigo={dato?.codigo} onClick={tocar(rol, a)}
              onQuitar={onCambiar && (() => onCambiar(rol, { id: null, codigo: '' }))} />
          </div>
        ))}
        <Union pares={[{ hasta: 50, desde: [{ x: 25, viva: !!(p || padre?.codigo) }, { x: 75, viva: !!(m || madre?.codigo) }] }]} />
        <div className="col-span-4 w-full">
          <Retrato grande rol="Esta cabra" animal={{ ...animal, nombreRaza: animal.nombreRaza || ' ' }} />
        </div>
      </div>

      {aviso && (
        <p className="text-sm text-amber-800 bg-amber-50 border border-amber-200 rounded-xl px-4 py-3 flex gap-2" role="status">
          <AlertTriangle className="w-5 h-5 shrink-0 text-amber-600" /> <span>{aviso} Esta cabra tiene consanguinidad.</span>
        </p>
      )}
      <Grupo titulo="Hermanos" animales={hermanos.map((h) => h.animal)} onAbrir={onAbrir}
        nota={(a) => { const h = hermanos.find((x) => x.animal === a); return h.porPadre && h.porMadre ? '' : h.porPadre ? 'por el padre' : 'por la madre'; }} />
      <Grupo titulo="Crías" animales={hijos} onAbrir={onAbrir} />

      {eligiendo && (
        <SelectorPariente rol={eligiendo} titulo={eligiendo === 'padre' ? 'Elegir el padre' : 'Elegir la madre'} animal={animal} rebano={rebano}
          onElegir={(a) => { onCambiar(eligiendo, { id: a.id, codigo: a.id ? chapetaPrincipal(a) : a.codigo }); setEligiendo(null); }}
          onCerrar={() => setEligiendo(null)} />
      )}
    </div>
  );
};

export default ArbolFamiliar;
