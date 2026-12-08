import React, { useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { Link2, PenLine, Search, X } from 'lucide-react';
import { chapetaPrincipal, miniatura, nombreValido } from '../../utilidades/formateo';
import { descendientes, hijosDe } from './parentesco';
import { IconoSexo } from './comun';

const codigos = (a) => [a.chapetaNueva, a.chapetaVieja, a.codigo].filter(Boolean).map((c) => c.toUpperCase());

export const FotoAnimal = ({ animal, className }) => (animal?.fotoUrl
  ? <img key={animal.fotoUrl} src={miniatura(animal.fotoUrl)} onError={(e) => { if (!e.target.dataset.original) { e.target.dataset.original = '1'; e.target.src = animal.fotoUrl; } }} alt="" loading="lazy" decoding="async" className={`${className} object-cover`} />
  : <span className={`${className} flex items-center justify-center ${animal?.sexo === 'macho' ? 'bg-blue-50' : animal?.sexo === 'hembra' ? 'bg-pink-50' : 'bg-gray-100'}`}><IconoSexo sexo={animal?.sexo} /></span>);

/**
 * Elegir el padre o la madre de `animal` viendo las fotos del rebaño.
 * Solo salen los posibles: del sexo correcto, nacidos antes y que no desciendan de él.
 * Si no está registrado, se puede guardar la chapeta escrita.
 */
const SelectorPariente = ({ titulo, rol, animal, rebano, onElegir, onCerrar }) => {
  const [busqueda, setBusqueda] = useState('');
  const sexo = rol === 'padre' ? 'macho' : 'hembra';
  const q = busqueda.trim().toUpperCase();

  const posibles = useMemo(() => {
    const suyos = descendientes(animal?.id, rebano);
    return rebano
      .filter((a) => a.sexo === sexo && a.id !== animal?.id && !suyos.has(a.id)
        && !(animal?.fechaNacimiento && a.fechaNacimiento && a.fechaNacimiento >= animal.fechaNacimiento))
      .map((a) => ({ a, hijos: hijosDe(a.id, rebano).length }))
      .sort((x, y) => y.hijos - x.hijos || chapetaPrincipal(x.a).localeCompare(chapetaPrincipal(y.a), 'es', { numeric: true }));
  }, [rebano, animal?.id, animal?.fechaNacimiento, sexo]);

  const visibles = posibles.filter(({ a }) => !q || codigos(a).some((c) => c.includes(q)) || [a.nombre, a.nombreRaza].some((t) => (t || '').toUpperCase().includes(q)));
  const exacto = q && posibles.find(({ a }) => codigos(a).includes(q));
  const imposible = q && !exacto && rebano.find((a) => codigos(a).includes(q));
  const motivo = imposible && (imposible.id === animal?.id ? 'es este mismo animal'
    : imposible.sexo !== sexo ? `es ${imposible.sexo}`
    : animal?.fechaNacimiento && imposible.fechaNacimiento >= animal.fechaNacimiento ? 'nació después' : 'es descendiente de este animal');

  return createPortal(
    <div className="fixed inset-0 bg-black/40 backdrop-blur-xs z-70 flex items-end sm:items-center justify-center sm:p-4" onClick={onCerrar}
      onKeyDown={(e) => e.key === 'Escape' && onCerrar()}>
      <div role="dialog" aria-modal="true" aria-label={titulo} onClick={(e) => e.stopPropagation()}
        className="bg-white rounded-t-2xl sm:rounded-2xl shadow-2xl w-full max-w-lg h-[85dvh] sm:h-[75vh] flex flex-col">
        <div className="flex items-center justify-between px-5 py-4 border-b border-gray-100">
          <h3 className="font-bold text-gray-800 flex items-center gap-2"><Link2 className="w-5 h-5 text-teal-600" /> {titulo}</h3>
          <button type="button" onClick={onCerrar} aria-label="Cerrar" className="p-2 -m-1 text-gray-400 hover:text-gray-600"><X className="w-5 h-5" /></button>
        </div>
        <div className="p-4 border-b border-gray-100">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
            <input autoFocus value={busqueda} onChange={(e) => setBusqueda(e.target.value)} maxLength={50}
              onKeyDown={(e) => e.key === 'Enter' && exacto && onElegir(exacto.a)}
              placeholder="Chapeta, nombre o raza" aria-label="Buscar por chapeta, nombre o raza"
              className="w-full pl-9 pr-4 py-2.5 border border-gray-200 rounded-lg text-sm focus:outline-hidden focus:ring-2 focus:ring-teal-500" />
          </div>
        </div>
        <div className="flex-1 overflow-y-auto p-4">
          {motivo && <p className="text-sm text-amber-700 bg-amber-50 border border-amber-200 rounded-xl px-4 py-3 mb-3">La chapeta {busqueda.trim()} no se puede elegir: {motivo}.</p>}
          {q && !exacto && !imposible && (
            <button type="button" onClick={() => onElegir({ id: null, codigo: busqueda.trim() })}
              className="w-full text-left mb-3 px-4 py-3 rounded-xl border-2 border-dashed border-amber-300 bg-amber-50 hover:bg-amber-100 flex items-center gap-3">
              <PenLine className="w-5 h-5 text-amber-600 shrink-0" />
              <span className="text-sm text-gray-700"><strong>Anotar «{busqueda.trim()}»</strong><br />No está registrado. Se guarda solo la chapeta.</span>
            </button>
          )}
          {!visibles.length && !q && <p className="text-center text-gray-500 text-sm py-8">No hay {sexo === 'macho' ? 'machos' : 'hembras'} que puedan ser {rol === 'padre' ? 'el padre' : 'la madre'}. Escriba la chapeta para anotarla.</p>}
          <div className="grid grid-cols-3 gap-3">
            {visibles.map(({ a, hijos }) => (
              <button key={a.id} type="button" onClick={() => onElegir(a)}
                className="text-center rounded-xl border border-gray-200 hover:border-teal-400 hover:shadow-md focus:outline-hidden focus-visible:ring-2 focus-visible:ring-teal-500 transition-shadow overflow-hidden pb-2">
                <FotoAnimal animal={a} className="w-full aspect-square" />
                <span className="block text-sm font-bold text-gray-800 truncate px-1 mt-1.5">{chapetaPrincipal(a)}</span>
                <span className="block text-xs text-gray-500 truncate px-1">{nombreValido(a.nombre) || a.nombreRaza}</span>
                {(hijos > 0 || a.estado !== 'activo') && (
                  <span className="block text-xs text-teal-700 truncate px-1">{[hijos > 0 && `${hijos} ${hijos === 1 ? 'cría' : 'crías'}`, a.estado !== 'activo' && a.estado].filter(Boolean).join(' · ')}</span>
                )}
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>,
    document.body,
  );
};

export default SelectorPariente;
