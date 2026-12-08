import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  GitBranch, ChevronLeft, RefreshCw, TrendingUp, Scale, Loader2, Plus, X, Pencil, PenLine,
} from 'lucide-react';
import { animalesAPI } from '../../servicios/caprino-api';
import ArbolHorizontal from './ArbolHorizontal';
import SelectorPariente, { FotoAnimal } from './SelectorPariente';
import { mapaDe } from './parentesco';
import { edadTexto } from './comun';
import { chapetaPrincipal, nombreValido } from '../../utilidades/formateo';

// Nombre del ancestro según su posición respecto al animal principal
const NOMBRE_NIVEL = { 1: ['Padre', 'Madre'], 2: ['Abuelo', 'Abuela'], 3: ['Bisabuelo', 'Bisabuela'] };
const etiqueta = (nivel, rol) => (NOMBRE_NIVEL[nivel] || ['Ancestro', 'Ancestra'])[rol === 'madre' ? 1 : 0];
const ESTILO = {
  principal: 'border-teal-400 bg-teal-50',
  padre: 'border-blue-300 bg-blue-50/70',
  madre: 'border-pink-300 bg-pink-50/70',
};
const ANCHO = ['w-56', 'w-52', 'w-44', 'w-40'];

const edadMeses = (f) => (f ? (Date.now() - new Date(f).getTime()) / (1000 * 60 * 60 * 24 * 30.44) : null);

const VistaArbol = ({ arbol, allAnimals, cargando, onVolver, onComparar, onRankear, onActualizar, animalBase }) => {
  const [modal, setModal] = useState(null);       // { hijo, rol, ruta }
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState(null);
  const navigate = useNavigate();

  const porId = useMemo(() => mapaDe(allAnimals), [allAnimals]);

  // Se guarda por la ficha de la cabra: las mismas revisiones del formulario
  const guardar = async (hijo, rol, elegido) => {
    setGuardando(true);
    setError(null);
    try {
      await animalesAPI.update(hijo.id, rol === 'padre'
        ? { idPadre: elegido.id, codigoPadre: elegido.codigo || '' }
        : { idMadre: elegido.id, codigoMadre: elegido.codigo || '' });
      await onActualizar();
    } catch (e) {
      setError(e.message || 'No se pudo guardar el vínculo.');
    } finally {
      setGuardando(false);
    }
  };

  const vincular = (elegido) => {
    const { hijo, rol } = modal;
    setModal(null);
    guardar(hijo, rol, elegido);
  };

  const renderNodo = (n, { nivel, rol, hijo }) => {
    const principal = nivel === 0;
    const compacto = nivel >= 3;
    return (
      <div className={`${ANCHO[Math.min(nivel, 3)]} border-2 ${ESTILO[principal ? 'principal' : rol]} rounded-xl shadow-sm hover:shadow-md transition-shadow ${compacto ? 'p-2' : 'p-3'} relative group`}>
        <div className="flex items-center justify-between gap-1">
          <span className={`text-[10px] font-bold uppercase tracking-wide ${principal ? 'text-teal-700' : rol === 'padre' ? 'text-blue-700' : 'text-pink-700'}`}>
            {principal ? 'Animal' : etiqueta(nivel, rol)}
          </span>
        </div>
        <div className="flex items-center gap-2 mt-1">
          <FotoAnimal animal={porId.get(n.id) || n} className={`${compacto ? 'w-8 h-8' : 'w-11 h-11'} rounded-full shrink-0`} />
          <div className="min-w-0">
            <p className="font-bold text-sm text-gray-800 truncate">{chapetaPrincipal(porId.get(n.id)) || n.codigo}</p>
            {nombreValido(n.nombre) && <p className="text-xs text-gray-600 truncate">{nombreValido(n.nombre)}</p>}
          </div>
        </div>
        {!compacto && (
          <p className="text-xs text-gray-500 mt-1 truncate">
            {[n.raza, edadTexto(edadMeses(n.fechaNacimiento)), n.estado !== 'activo' ? n.estado : null].filter(Boolean).join(' · ')}
          </p>
        )}
        {!principal && hijo && (
          <button type="button" title="Quitar este vínculo" aria-label="Quitar este vínculo"
            onClick={() => guardar(hijo, rol, { id: null })}
            className="absolute -top-2 -right-2 w-7 h-7 rounded-full bg-white border border-gray-300 text-gray-500 hover:text-red-600 hover:border-red-200 shadow-sm flex items-center justify-center">
            <X className="w-3.5 h-3.5" />
          </button>
        )}
      </div>
    );
  };

  const renderVacio = ({ nivel, rol, hijo, ruta }) => {
    if (!hijo) return null;
    const anotado = porId.get(hijo.id)?.[rol === 'padre' ? 'codigoPadre' : 'codigoMadre'];
    return (
      <button onClick={() => setModal({ hijo, rol, ruta })}
        className={`${ANCHO[Math.min(nivel, 3)]} border-2 border-dashed ${rol === 'padre' ? 'border-blue-200 text-blue-500 hover:bg-blue-50' : 'border-pink-200 text-pink-500 hover:bg-pink-50'}
          rounded-xl ${nivel >= 3 ? 'p-2' : 'p-3'} flex items-center justify-center gap-1.5 opacity-70 hover:opacity-100 transition-all`}>
        {anotado ? <PenLine className="w-4 h-4 shrink-0" /> : <Plus className="w-4 h-4 shrink-0" />}
        <span className="text-xs font-semibold truncate">{anotado ? `${etiqueta(nivel, rol)}: ${anotado} (no registrado)` : `Vincular ${etiqueta(nivel, rol).toLowerCase()}`}</span>
      </button>
    );
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-5">
      <div className="bg-white/90 backdrop-blur-xs rounded-2xl shadow-sm border border-gray-100 p-5">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div className="flex items-center gap-3">
            <button aria-label="Volver" onClick={onVolver} className="p-2 rounded-xl hover:bg-gray-100 text-gray-500"><ChevronLeft className="w-5 h-5" /></button>
            <div className="w-11 h-11 bg-teal-700 rounded-xl flex items-center justify-center"><GitBranch className="w-5 h-5 text-white" /></div>
            <div>
              <h2 className="text-xl font-bold text-gray-800">{[chapetaPrincipal(animalBase), nombreValido(animalBase?.nombre)].filter(Boolean).join(' · ')}</h2>
              <p className="text-sm text-gray-500">Árbol genealógico · 4 generaciones</p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button onClick={onActualizar} className="px-3 py-2 border border-gray-200 text-gray-600 text-sm rounded-xl hover:bg-gray-50 flex items-center gap-1.5">
              <RefreshCw className="w-4 h-4" /> Actualizar
            </button>
            <button onClick={() => navigate(`/animales?editar=${animalBase.id}`, { state: { desdeFicha: true } })} className="px-3 py-2 border border-gray-200 text-gray-600 text-sm rounded-xl hover:bg-gray-50 flex items-center gap-1.5">
              <Pencil className="w-4 h-4" /> Editar cabra
            </button>
            <button onClick={onRankear} className="px-4 py-2 bg-violet-600 text-white text-sm font-semibold rounded-xl hover:bg-violet-700 flex items-center gap-1.5 shadow-sm">
              <TrendingUp className="w-4 h-4" /> Buscar la mejor pareja
            </button>
            <button onClick={onComparar} className="px-4 py-2 bg-teal-700 text-white text-sm font-semibold rounded-xl hover:bg-teal-800 flex items-center gap-1.5 shadow-sm">
              <Scale className="w-4 h-4" /> Evaluar un cruce
            </button>
          </div>
        </div>
      </div>

      <div className="bg-white/90 backdrop-blur-xs rounded-xl border border-gray-100 px-5 py-3 flex flex-wrap gap-x-5 gap-y-2 items-center text-xs text-gray-500">
        <span className="flex items-center gap-1.5"><span className="w-3 h-3 rounded border-2 border-blue-300 bg-blue-50" /> Línea paterna (arriba)</span>
        <span className="flex items-center gap-1.5"><span className="w-3 h-3 rounded border-2 border-pink-300 bg-pink-50" /> Línea materna (abajo)</span>
        <span className="flex items-center gap-1.5"><Plus className="w-3 h-3" /> Toque un recuadro vacío para vincular</span>
        <span className="flex items-center gap-1.5"><X className="w-3 h-3" /> Quita el vínculo, no borra al animal</span>
      </div>

      <div className="bg-white/90 backdrop-blur-xs rounded-2xl shadow-sm border border-gray-100 p-6">
        {(guardando || error) && (
          <div className={`flex items-center gap-2 text-sm mb-4 ${error ? 'text-red-600' : 'text-teal-600'}`}>
            {guardando ? <><Loader2 className="w-4 h-4 animate-spin" /> Guardando vínculo...</> : error}
          </div>
        )}
        {cargando ? (
          <div className="flex flex-col items-center justify-center py-24 gap-3">
            <Loader2 className="w-10 h-10 text-teal-400 animate-spin" />
            <p className="text-gray-500 text-sm">Construyendo árbol genealógico...</p>
          </div>
        ) : arbol ? (
          <ArbolHorizontal nodo={arbol} maxNivel={3} renderNodo={renderNodo} renderVacio={renderVacio} />
        ) : (
          <p className="text-center py-12 text-gray-400 text-sm">No se pudo cargar el árbol de este animal.</p>
        )}
      </div>

      {modal && (
        <SelectorPariente
          titulo={`${etiqueta(modal.ruta.length, modal.rol)} (${modal.rol} de ${chapetaPrincipal(porId.get(modal.hijo.id)) || modal.hijo.codigo})`}
          rol={modal.rol} animal={porId.get(modal.hijo.id) || modal.hijo} rebano={allAnimals}
          onElegir={vincular} onCerrar={() => setModal(null)} />
      )}
    </div>
  );
};

export default VistaArbol;
