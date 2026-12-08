import React from 'react';
import { Search, SlidersHorizontal, X, Check, ArrowUpDown } from 'lucide-react';
import { ORDENES, FILTROS_VACIOS } from '../utilidades/filtros-cabras';

const ESTADOS = [
  ['activo', 'Activos', 'bg-green-700 border-green-700'], ['vendido', 'Vendidos', 'bg-blue-600 border-blue-600'],
  ['muerto', 'Muertos', 'bg-gray-700 border-gray-700'], ['donado', 'Donados', 'bg-purple-600 border-purple-600'],
  ['descartado', 'Descartados', 'bg-amber-600 border-amber-600'], ['', 'Todos', 'bg-gray-800 border-gray-800'],
];

const Opcion = ({ puesto, n, texto, clase, onClick }) => (
  <button type="button" aria-pressed={puesto} onClick={onClick}
    className={`shrink-0 min-h-[40px] inline-flex items-center gap-1.5 px-3 rounded-full border text-sm font-medium whitespace-nowrap transition-colors ${
      puesto ? (clase || 'bg-green-700 border-green-600') + ' text-white' : `bg-white border-gray-200 hover:bg-gray-50 ${n ? 'text-gray-700' : 'text-gray-400'}`}`}>
    {puesto && <Check className="w-3.5 h-3.5" />}{texto}
    <span className={`text-xs tabular-nums ${puesto ? 'text-white' : 'text-gray-400'}`}>{n}</span>
  </button>
);

// En el teléfono las opciones principales van en una sola fila que se desliza
const Grupo = ({ titulo, nota, fila, children }) => (
  <div role="group" aria-label={titulo} className={fila ? 'lg:flex lg:items-start lg:gap-3' : ''}>
    <p className={`text-xs font-semibold text-gray-500 mb-1.5 ${fila ? 'lg:w-28 lg:shrink-0 lg:mb-0 lg:pt-2.5' : ''}`}>
      {titulo}{nota && <span className="font-normal text-gray-400"> ({nota})</span>}
    </p>
    <div className={fila ? 'flex gap-2 overflow-x-auto lg:flex-wrap lg:overflow-visible -mx-4 px-4 sm:-mx-6 sm:px-6 lg:mx-0 lg:px-0 pb-1 lg:pb-0' : 'flex flex-wrap gap-2'}>{children}</div>
  </div>
);

const FiltrosCabras = ({ filtros, setFiltros, resultado, abierto, setAbierto }) => {
  const { grupos, estados } = resultado;
  const alternar = (id, v) => setFiltros((p) => ({ ...p, [id]: p[id].includes(v) ? p[id].filter((x) => x !== v) : [...p[id], v] }));
  const opciones = (g) => g.opciones.map((o) => <Opcion key={o.v} {...o} onClick={() => alternar(g.id, o.v)} />);
  const puestos = grupos.flatMap((g) => g.opciones.filter((o) => o.puesto).map((o) => ({ g, o })));
  const ocultos = puestos.filter(({ g }) => !g.principal).length;
  // "Sin definir" solo no dice de qué grupo es
  const etiqueta = ({ g, o }) => (o.texto === 'Sin definir' ? `${g.titulo}: sin definir` : o.texto);

  return (
    <div className="mt-4 space-y-3">
      <div className="flex gap-2">
        <div className="relative flex-1 min-w-0">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 w-4 h-4" />
          <input type="text" inputMode="search" enterKeyHint="search" autoComplete="off" aria-label="Buscar cabras" value={filtros.busqueda}
            onChange={(e) => setFiltros((p) => ({ ...p, busqueda: e.target.value }))}
            placeholder="Chapeta, nombre, raza, corral..."
            className="w-full min-h-[44px] pl-10 pr-10 border border-gray-200 rounded-lg text-sm focus:outline-hidden focus:ring-2 focus:ring-green-400 focus:border-green-400 bg-gray-50" />
          {filtros.busqueda && (
            <button type="button" aria-label="Borrar búsqueda" onClick={() => setFiltros((p) => ({ ...p, busqueda: '' }))}
              className="absolute right-0 top-0 h-full w-11 flex items-center justify-center text-gray-400 hover:text-gray-600"><X className="w-4 h-4" /></button>
          )}
        </div>
        <button type="button" onClick={() => setAbierto((v) => !v)} aria-expanded={abierto}
          className={`shrink-0 min-h-[44px] inline-flex items-center gap-2 px-3 sm:px-4 rounded-lg border text-sm font-medium transition-colors ${abierto || ocultos ? 'border-green-400 bg-green-50 text-green-700' : 'border-gray-200 text-gray-600 hover:bg-gray-50'}`}>
          <SlidersHorizontal className="w-4 h-4" /> Filtros
          {ocultos > 0 && <span className="min-w-[20px] h-5 px-1.5 rounded-full bg-green-700 text-white text-xs flex items-center justify-center">{ocultos}</span>}
        </button>
      </div>

      <Grupo titulo="Estado" fila>
        {ESTADOS.map(([v, texto, clase]) => (
          <Opcion key={v || 'todos'} puesto={filtros.estado === v} n={estados[v] || 0} texto={texto} clase={clase} onClick={() => setFiltros((p) => ({ ...p, estado: v }))} />
        ))}
      </Grupo>
      {grupos.filter((g) => g.principal).map((g) => <Grupo key={g.id} titulo={g.titulo} nota={g.nota} fila>{opciones(g)}</Grupo>)}

      {abierto && (
        <div className="pt-4 border-t border-gray-100 grid gap-4 lg:grid-cols-2">
          {grupos.filter((g) => !g.principal).map((g) => <Grupo key={g.id} titulo={g.titulo}>{opciones(g)}</Grupo>)}
          <button type="button" onClick={() => { setAbierto(false); window.scrollTo({ top: 0, behavior: 'smooth' }); }}
            className="lg:hidden min-h-[44px] rounded-lg bg-green-700 hover:bg-green-800 text-white text-sm font-semibold">
            Ver {resultado.lista.length} {resultado.lista.length === 1 ? 'animal' : 'animales'}
          </button>
        </div>
      )}

      <div className="pt-3 border-t border-gray-100 flex flex-wrap items-center gap-2">
        <label className="max-w-full inline-flex items-center gap-2 text-sm text-gray-500">
          <ArrowUpDown className="w-4 h-4 shrink-0" /> Ordenar
          <select value={filtros.orden} onChange={(e) => setFiltros((p) => ({ ...p, orden: e.target.value }))}
            className="min-w-0 min-h-[40px] border border-gray-200 rounded-lg px-2 text-sm text-gray-700 bg-white focus:outline-hidden focus:ring-2 focus:ring-green-400">
            {ORDENES.map(([v, t]) => <option key={v} value={v}>{t}</option>)}
          </select>
        </label>
        {puestos.map((x) => (
          <button key={x.g.id + x.o.v} type="button" onClick={() => alternar(x.g.id, x.o.v)} aria-label={`Quitar ${etiqueta(x)}`}
            className="min-h-[36px] inline-flex items-center gap-1.5 px-3 rounded-full bg-green-50 text-green-800 text-sm hover:bg-green-100">
            {etiqueta(x)} <X className="w-3.5 h-3.5" />
          </button>
        ))}
        {(puestos.length > 0 || filtros.busqueda) && (
          <button type="button" onClick={() => setFiltros((p) => ({ ...FILTROS_VACIOS, estado: p.estado, orden: p.orden }))}
            className="min-h-[36px] px-2 text-sm font-semibold text-gray-600 underline underline-offset-2 hover:text-gray-800">Limpiar filtros</button>
        )}
      </div>
    </div>
  );
};

export default FiltrosCabras;
