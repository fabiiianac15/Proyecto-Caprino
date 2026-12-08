import React, { useState, useEffect, useMemo, useRef, useDeferredValue } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Filter, Edit, Trash2, Eye, Plus, Download,
  AlertCircle, User, Tag, Calendar, Weight, AlertTriangle, X, Edit2, RefreshCw, FileText
} from 'lucide-react';
import { animalesAPI } from '../servicios/caprino-api';
import GaleriaAnimal from './GaleriaAnimal';
import CarruselFotos from './CarruselFotos';
import FiltrosCabras from './FiltrosCabras';
import { filtrar, edadEnMeses, FILTROS_VACIOS } from '../utilidades/filtros-cabras';
import { ESTADOS_PRODUCTIVOS, hoy } from '../utilidades/formateo';
import { nombreValido, chapetaPrincipal, etiquetaAnimal, miniatura } from '../utilidades/formateo';

// Última lista vista: al volver de una ficha se muestra de una vez y se actualiza por detrás
let ultimaLista = null;
const CLAVE_FILTROS = 'capriva.misCabras.filtros';
const filtrosGuardados = () => {
  try { return { ...FILTROS_VACIOS, ...JSON.parse(sessionStorage.getItem(CLAVE_FILTROS) || '{}') }; } catch { return FILTROS_VACIOS; }
};
const POR_TANDA = 30;

// Color del badge de estado en la tarjeta/modal
const estadoBadgeClase = (estado) => ({
  activo:     'bg-green-100/90 text-green-700',
  vendido:    'bg-blue-100/90 text-blue-700',
  muerto:     'bg-gray-200/90 text-gray-700',
  donado:     'bg-purple-100/90 text-purple-700',
  descartado: 'bg-amber-100/90 text-amber-700',
}[estado] || 'bg-gray-100/90 text-gray-600');

const ListaAnimales = ({ onEditar, onNuevo }) => {
  const navigate = useNavigate();
  const [todos, setTodos]         = useState(ultimaLista || []);
  const [cargando, setCargando]   = useState(true);
  const [error, setError]         = useState(null);
  const [mostrarFiltros, setMostrarFiltros] = useState(false);
  const [cuantas, setCuantas]     = useState(POR_TANDA);
  const finRef = useRef(null);

  const [modalEliminar, setModalEliminar] = useState({ mostrar: false, animal: null });
  const [modalDetalles, setModalDetalles] = useState({ mostrar: false, animal: null });

  const [filtros, setFiltros] = useState(filtrosGuardados);
  // Escribir no espera a que se pinten las tarjetas
  const filtrosLista = useDeferredValue(filtros);
  const resultado = useMemo(() => filtrar(todos, filtrosLista), [todos, filtrosLista]);
  const animales = resultado.lista;

  useEffect(() => {
    setCuantas(POR_TANDA);
    try { sessionStorage.setItem(CLAVE_FILTROS, JSON.stringify(filtros)); } catch { /* sin almacenamiento */ }
  }, [filtros]);

  // Se trae todo el rebaño una sola vez; los filtros no vuelven a consultar el servidor
  const cargarAnimales = async () => {
    setCargando(true);
    setError(null);
    try {
      const res = await animalesAPI.search({ estado: 'todos' });
      ultimaLista = Array.isArray(res.data) ? res.data : [];
      setTodos(ultimaLista);
    } catch {
      setError('No se pudo cargar la lista. Verifica la conexión.');
    } finally {
      setCargando(false);
    }
  };
  useEffect(() => { cargarAnimales(); }, []);

  // Más tarjetas al llegar al final
  useEffect(() => {
    if (!finRef.current) return undefined;
    const o = new IntersectionObserver(([e]) => { if (e.isIntersecting) setCuantas((n) => n + POR_TANDA); }, { rootMargin: '800px' });
    o.observe(finRef.current);
    return () => o.disconnect();
  }, [cuantas, animales]);

  const calcularEdad = (fecha) => {
    if (!fecha) return 'Sin fecha';
    const meses = edadEnMeses(fecha);
    const años  = Math.floor(meses / 12);
    const m     = meses % 12;
    if (años === 0) return `${meses}m`;
    return m > 0 ? `${años}a ${m}m` : `${años} año${años > 1 ? 's' : ''}`;
  };

  const exportarCSV = () => {
    const csv = [
      ['Chapeta nueva', 'Chapeta vieja', 'Nombre', 'Sexo', 'Raza', 'Estado', 'Tipo de estado', 'Propósito', 'Fecha de nacimiento', 'Último peso (kg)', 'Color', 'Corral', 'Lote', 'Motivo estado'].join(','),
      ...animales.map(a => [
        `"${a.chapetaNueva || ''}"`, `"${a.chapetaVieja || ''}"`, `"${a.nombre || ''}"`,
        `"${a.sexo}"`, `"${a.nombreRaza || ''}"`, `"${a.estado}"`,
        `"${ESTADOS_PRODUCTIVOS[a.estadoProductivo]?.texto || ''}"`,
        `"${a.proposito || ''}"`, `"${a.fechaNacimiento || ''}"`, `"${a.pesoActual ?? ''}"`, `"${a.colorPelaje || ''}"`, `"${a.nombreCorral || ''}"`, `"${a.loteCorral || ''}"`, `"${(a.motivoEstado || '').replace(/"/g, '""')}"`
      ].join(','))
    ].join('\n');
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' }));
    a.download = `animales_${hoy()}.csv`;
    a.click();
  };

  const eliminarAnimal = async () => {
    try {
      await animalesAPI.delete(modalEliminar.animal.id);
      ultimaLista = todos.filter(a => a.id !== modalEliminar.animal.id);
      setTodos(ultimaLista);
      setModalEliminar({ mostrar: false, animal: null });
    } catch (e) {
      alert(e.message || 'No se pudo eliminar la cabra.');
      setModalEliminar({ mostrar: false, animal: null });
    }
  };

  const hembrasMachos = { hembra: animales.filter(a => a.sexo === 'hembra').length, macho: animales.filter(a => a.sexo === 'macho').length };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">

      {/* ── Encabezado ── */}
      <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-4 sm:p-6 mb-5">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h2 className="text-2xl font-bold text-gray-800">Inventario de Animales</h2>
            <div className="flex items-center gap-3 mt-1.5">
              <span className="text-sm text-gray-500" aria-live="polite">{animales.length} {animales.length === 1 ? 'animal' : 'animales'}</span>
              {animales.length > 0 && <>
                <span className="w-1 h-1 rounded-full bg-gray-300" />
                <span className="text-xs text-pink-600 font-medium">{hembrasMachos.hembra} hembras</span>
                <span className="w-1 h-1 rounded-full bg-gray-300" />
                <span className="text-xs text-blue-600 font-medium">{hembrasMachos.macho} machos</span>
              </>}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button onClick={cargarAnimales} className="p-2 text-gray-500 hover:text-gray-700 hover:bg-gray-100 rounded-lg transition-colors" title="Recargar">
              <RefreshCw className={`w-4 h-4 ${cargando ? 'animate-spin' : ''}`} />
            </button>
            <button onClick={exportarCSV} disabled={animales.length === 0}
              className="flex items-center gap-2 px-3 py-2 border border-gray-200 text-gray-600 rounded-lg hover:bg-gray-50 transition-colors text-sm disabled:opacity-40">
              <Download className="w-4 h-4" /> CSV
            </button>
            <button onClick={onNuevo}
              className="flex items-center gap-2 px-4 py-2 bg-green-700 hover:bg-green-800 text-white rounded-lg transition-colors text-sm font-medium shadow-sm">
              <Plus className="w-4 h-4" /> Nuevo animal
            </button>
          </div>
        </div>

        <FiltrosCabras filtros={filtros} setFiltros={setFiltros} resultado={resultado} abierto={mostrarFiltros} setAbierto={setMostrarFiltros} />
      </div>

      {/* ── Contenido ── */}
      {cargando && !todos.length ? (
        <div className="flex items-center justify-center py-20">
          <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-green-600 mr-3" />
          <span className="text-gray-500">Cargando animales...</span>
        </div>
      ) : error && !todos.length ? (
        <div className="bg-white rounded-xl border border-red-100 shadow-sm p-10 text-center">
          <AlertCircle className="w-10 h-10 text-red-400 mx-auto mb-3" />
          <p className="text-gray-700 mb-4">{error}</p>
          <button onClick={cargarAnimales} className="px-5 py-2 bg-green-700 text-white rounded-lg hover:bg-green-800 text-sm font-medium">Reintentar</button>
        </div>
      ) : animales.length === 0 ? (
        <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-14 text-center">
          <div className="w-14 h-14 bg-gray-100 rounded-full flex items-center justify-center mx-auto mb-4">
            <User className="w-7 h-7 text-gray-400" />
          </div>
          {todos.length ? <>
            <p className="text-gray-600 font-medium mb-1">Ninguna cabra cumple con todo eso</p>
            <p className="text-gray-500 text-sm mb-5">{resultado.otrosEstados > 0 ? `Hay ${resultado.otrosEstados} en otro estado.` : 'Quite algún filtro o revise lo que escribió.'}</p>
            <div className="flex flex-wrap justify-center gap-2">
              {resultado.otrosEstados > 0 && (
                <button onClick={() => setFiltros(p => ({ ...p, estado: '' }))}
                  className="min-h-[44px] px-5 bg-green-700 text-white rounded-lg hover:bg-green-800 text-sm font-medium">Ver en todos los estados</button>
              )}
              <button onClick={() => setFiltros(FILTROS_VACIOS)}
                className="min-h-[44px] px-5 border border-gray-200 text-gray-600 rounded-lg hover:bg-gray-50 text-sm font-medium">Limpiar filtros</button>
            </div>
          </> : <>
            <p className="text-gray-600 font-medium mb-5">Todavía no hay animales</p>
            <button onClick={onNuevo}
              className="inline-flex items-center gap-2 px-5 py-2.5 bg-green-700 text-white rounded-lg hover:bg-green-800 transition-colors text-sm font-medium">
              <Plus className="w-4 h-4" /> Registrar primer animal
            </button>
          </>}
        </div>
      ) : (
        <>
        {error && <p className="mb-4 px-4 py-3 bg-amber-50 border border-amber-200 rounded-xl text-sm text-amber-800">No se pudo actualizar la lista. Se muestra la última que se cargó.</p>}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {animales.slice(0, cuantas).map(animal => <TarjetaAnimal key={animal.id} animal={animal} calcularEdad={calcularEdad}
            onEditar={() => onEditar(animal)}
            onVer={() => setModalDetalles({ mostrar: true, animal })}
            onEliminar={() => setModalEliminar({ mostrar: true, animal })}
            onPesaje={() => navigate(`/animales/${animal.id}`)}
            onExpediente={() => navigate(`/animales/${animal.id}`)} />)}
        </div>
        {cuantas < animales.length && <div ref={finRef} className="py-8 text-center text-sm text-gray-500">Cargando más...</div>}
        </>
      )}

      {/* ── Modal: Confirmar eliminación ── */}
      {modalEliminar.mostrar && (
        <Modal onCerrar={() => setModalEliminar({ mostrar: false, animal: null })}>
          <div className="text-center">
            <div className="w-12 h-12 bg-red-100 rounded-full flex items-center justify-center mx-auto mb-4">
              <AlertTriangle className="w-6 h-6 text-red-500" />
            </div>
            <h3 className="text-lg font-bold text-gray-800 mb-2">¿Eliminar esta cabra?</h3>
            <p className="text-gray-500 text-sm mb-1">
              <span className="font-semibold text-gray-700">{etiquetaAnimal(chapetaPrincipal(modalEliminar.animal), modalEliminar.animal?.nombre)}</span> se borra del sistema con sus fotos, pesajes, ordeños, partos y registros de salud. No se puede deshacer.
            </p>
            <p className="text-sm text-gray-500 mb-6">Si la cabra murió o se vendió, no la elimine: entre a <b>Editar</b> y cambie su estado.</p>
            <div className="flex gap-3">
              <button onClick={() => setModalEliminar({ mostrar: false, animal: null })}
                className="flex-1 py-2 border border-gray-200 text-gray-600 rounded-lg hover:bg-gray-50 text-sm font-medium">Cancelar</button>
              <button onClick={eliminarAnimal}
                className="flex-1 py-2 bg-red-600 hover:bg-red-700 text-white rounded-lg text-sm font-medium">Eliminar</button>
            </div>
          </div>
        </Modal>
      )}

      {/* ── Modal: Detalles ── */}
      {modalDetalles.mostrar && modalDetalles.animal && (
        <Modal onCerrar={() => setModalDetalles({ mostrar: false, animal: null })} ancho="max-w-xl">
          <div>
            {/* Header modal */}
            <div className="flex flex-wrap items-start justify-between gap-3 mb-5 pr-8">
              <div className="min-w-0">
                <h3 className="text-xl font-bold text-gray-800">{nombreValido(modalDetalles.animal.nombre) || <span className="font-mono">Chapeta {chapetaPrincipal(modalDetalles.animal)}</span>}</h3>
                <div className="flex flex-wrap gap-1.5 mt-1">
                  {modalDetalles.animal.chapetaNueva && (
                    <span className="text-xs font-mono bg-green-50 text-green-700 border border-green-100 px-2 py-0.5 rounded">Nueva: {modalDetalles.animal.chapetaNueva}</span>
                  )}
                  {modalDetalles.animal.chapetaVieja && (
                    <span className="text-xs font-mono bg-amber-50 text-amber-700 border border-amber-100 px-2 py-0.5 rounded">Vieja: {modalDetalles.animal.chapetaVieja}</span>
                  )}
                  {!modalDetalles.animal.chapetaNueva && !modalDetalles.animal.chapetaVieja && (
                    <span className="text-sm font-mono text-gray-500">{modalDetalles.animal.codigo}</span>
                  )}
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <span className={`text-xs font-semibold px-2.5 py-1 rounded-full ${modalDetalles.animal.sexo === 'macho' ? 'bg-blue-100 text-blue-700' : 'bg-pink-100 text-pink-700'}`}>
                  {modalDetalles.animal.sexo === 'macho' ? '♂ Macho' : '♀ Hembra'}
                </span>
                <span className={`text-xs font-semibold px-2.5 py-1 rounded-full capitalize ${estadoBadgeClase(modalDetalles.animal.estado)}`}>
                  {modalDetalles.animal.estado}
                </span>
                {ESTADOS_PRODUCTIVOS[modalDetalles.animal.estadoProductivo] && (
                  <span className={`text-xs font-semibold px-2.5 py-1 rounded-full ${ESTADOS_PRODUCTIVOS[modalDetalles.animal.estadoProductivo].clase}`}>
                    {ESTADOS_PRODUCTIVOS[modalDetalles.animal.estadoProductivo].texto}
                  </span>
                )}
              </div>
            </div>

            {/* Fotos: todas, en carrusel */}
            <div className="mb-5">
              <GaleriaAnimal idAnimal={modalDetalles.animal.id} sexo={modalDetalles.animal.sexo} editable={false} alto="h-72 sm:h-96" />
            </div>

            {/* Grid de datos */}
            <div className="grid grid-cols-2 gap-2.5 mb-4">
              {[
                ['Raza',           modalDetalles.animal.nombreRaza || '—'],
                ['Edad',           calcularEdad(modalDetalles.animal.fechaNacimiento)],
                ['Peso nacimiento',modalDetalles.animal.pesoNacimiento ? `${modalDetalles.animal.pesoNacimiento} kg` : '—'],
                ['Peso actual',    modalDetalles.animal.pesoActual ? `${modalDetalles.animal.pesoActual} kg` : '—'],
                ['Color pelaje',   modalDetalles.animal.colorPelaje || '—'],
                ['Propósito',      modalDetalles.animal.proposito || '—'],
                ['Corral',         modalDetalles.animal.nombreCorral ? `${modalDetalles.animal.nombreCorral}${modalDetalles.animal.loteCorral ? ` · ${modalDetalles.animal.loteCorral}` : ''}` : '—'],
                ['Lote',           modalDetalles.animal.loteCorral || '—'],
              ].map(([k, v]) => (
                <div key={k} className="bg-gray-50 rounded-lg p-3 border border-gray-100">
                  <p className="text-xs text-gray-400 mb-0.5">{k}</p>
                  <p className="text-sm font-semibold text-gray-800">{v}</p>
                </div>
              ))}
            </div>

            {modalDetalles.animal.estado !== 'activo' && modalDetalles.animal.motivoEstado && (
              <div className="bg-gray-50 rounded-lg p-3 border border-gray-100 text-sm text-gray-700 mb-4">
                <p className="font-medium text-gray-500 mb-0.5 text-xs uppercase tracking-wide">
                  {modalDetalles.animal.estado === 'muerto' ? 'Motivo de muerte' : 'Motivo / detalle del estado'}
                </p>
                {modalDetalles.animal.motivoEstado}
              </div>
            )}

            {modalDetalles.animal.observaciones && (
              <div className="bg-blue-50 rounded-lg p-3 border border-blue-100 text-sm text-blue-800 mb-4">
                <p className="font-medium text-blue-700 mb-0.5 text-xs uppercase tracking-wide">Observaciones</p>
                {modalDetalles.animal.observaciones}
              </div>
            )}

            <div className="flex gap-3">
              <button onClick={() => { setModalDetalles({ mostrar: false, animal: null }); onEditar(modalDetalles.animal); }}
                className="flex-1 py-2.5 bg-green-700 hover:bg-green-800 text-white rounded-lg text-sm font-medium flex items-center justify-center gap-2">
                <Edit2 className="w-4 h-4" /> Editar
              </button>
              <button onClick={() => setModalDetalles({ mostrar: false, animal: null })}
                className="flex-1 py-2.5 border border-gray-200 text-gray-600 rounded-lg hover:bg-gray-50 text-sm font-medium">
                Cerrar
              </button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
};

// ── Tarjeta de animal ─────────────────────────────────────────────────────────
function TarjetaAnimal({ animal, calcularEdad, onEditar, onVer, onEliminar, onPesaje, onExpediente }) {
  const fotos = (animal.fotos?.length ? animal.fotos : animal.fotoUrl ? [{ url: animal.fotoUrl }] : [])
    .map((f) => ({ key: f.url, url: f.url, mini: miniatura(f.url), etiqueta: `Foto de ${etiquetaAnimal(chapetaPrincipal(animal), animal.nombre)}` }));
  return (
    <div className="bg-white rounded-xl border border-gray-100 shadow-sm hover:shadow-md transition-shadow overflow-hidden group">
      {/* Foto */}
      <div className="h-64 bg-linear-to-br from-green-50 to-emerald-50 relative overflow-hidden">
        {fotos.length ? (
          <CarruselFotos compacto alto="h-64" items={fotos} />
        ) : (
          <div className="flex items-center justify-center h-full text-gray-300">
            <User className="w-14 h-14" />
          </div>
        )}
        {/* Badges sobre la foto */}
        <div className="absolute top-2 left-2 right-2 flex items-center justify-between gap-1 pointer-events-none">
          <span className={`text-xs font-semibold px-2 py-0.5 rounded-full backdrop-blur-xs ${animal.sexo === 'macho' ? 'bg-blue-100/90 text-blue-700' : 'bg-pink-100/90 text-pink-700'}`}>
            {animal.sexo === 'macho' ? '♂' : '♀'} {animal.sexo === 'macho' ? 'Macho' : 'Hembra'}
          </span>
          <div className="flex items-center gap-1">
            {ESTADOS_PRODUCTIVOS[animal.estadoProductivo] && (
              <span className={`text-xs font-semibold px-2 py-0.5 rounded-full backdrop-blur-xs ${ESTADOS_PRODUCTIVOS[animal.estadoProductivo].clase}`}>
                {ESTADOS_PRODUCTIVOS[animal.estadoProductivo].texto}
              </span>
            )}
            <span className={`text-xs font-semibold px-2 py-0.5 rounded-full backdrop-blur-xs capitalize ${estadoBadgeClase(animal.estado)}`}>
              {animal.estado}
            </span>
          </div>
        </div>
      </div>

      {/* Info */}
      <div className="p-4">
        <div className="mb-3">
          {nombreValido(animal.nombre) ? (
            <h3 className="font-bold text-gray-800 text-base truncate">{nombreValido(animal.nombre)}</h3>
          ) : (
            <h3 className="font-bold text-gray-800 text-lg truncate font-mono tracking-tight"><span className="text-[11px] font-sans font-medium text-gray-400 uppercase tracking-wide mr-1.5">Chapeta</span>{chapetaPrincipal(animal)}</h3>
          )}
          <div className="flex flex-wrap gap-1 mt-1">
            {animal.chapetaNueva && (
              <span className="text-[10px] font-mono bg-green-50 text-green-700 border border-green-100 px-1.5 py-0.5 rounded">N: {animal.chapetaNueva}</span>
            )}
            {animal.chapetaVieja && (
              <span className="text-[10px] font-mono bg-amber-50 text-amber-700 border border-amber-100 px-1.5 py-0.5 rounded">V: {animal.chapetaVieja}</span>
            )}
            {!animal.chapetaNueva && !animal.chapetaVieja && (
              <span className="text-xs font-mono text-gray-400">{animal.codigo}</span>
            )}
          </div>
        </div>

        <div className="space-y-1.5 mb-4">
          <InfoRow icon={<Tag className="w-3.5 h-3.5" />}    label="Raza"  value={animal.nombreRaza || '—'} />
          <InfoRow icon={<Calendar className="w-3.5 h-3.5" />} label="Edad"  value={calcularEdad(animal.fechaNacimiento)} />
          <InfoRow icon={<Weight className="w-3.5 h-3.5" />}  label="Peso"  value={animal.pesoActual ? `${animal.pesoActual} kg` : animal.pesoNacimiento ? `${animal.pesoNacimiento} kg (al nacer)` : '—'} />
          {animal.proposito && <InfoRow icon={<Tag className="w-3.5 h-3.5" />} label="Propósito" value={animal.proposito} />}
          {animal.nombreCorral && (
            <InfoRow icon={<Filter className="w-3.5 h-3.5" />} label="Corral" value={`${animal.nombreCorral}${animal.loteCorral ? ` · ${animal.loteCorral}` : ''}`} />
          )}
        </div>
        {animal.estado === 'muerto' && animal.motivoEstado && (
          <div className="mb-3 text-[11px] text-gray-500 bg-gray-50 border border-gray-100 rounded-lg px-2.5 py-1.5">
            <span className="font-semibold text-gray-600">Motivo de muerte:</span> {animal.motivoEstado}
          </div>
        )}

        {/* Botones */}
        <div className="pt-3 border-t border-gray-100 space-y-1.5">
          <button onClick={onExpediente}
            className="w-full py-2 bg-green-700 hover:bg-green-800 text-white rounded-lg transition-colors text-xs font-semibold flex items-center justify-center gap-1.5 shadow-sm">
            <FileText className="w-3.5 h-3.5" /> Ver Expediente
          </button>
          <div className="flex gap-1.5">
            <button onClick={onEditar}
              className="flex-1 py-1.5 bg-blue-50 text-blue-600 hover:bg-blue-100 rounded-lg transition-colors text-xs font-medium flex items-center justify-center gap-1">
              <Edit className="w-3.5 h-3.5" /> Editar
            </button>
            <button onClick={onVer}
              className="flex-1 py-1.5 bg-gray-50 text-gray-600 hover:bg-gray-100 rounded-lg transition-colors text-xs font-medium flex items-center justify-center gap-1">
              <Eye className="w-3.5 h-3.5" /> Ver
            </button>
            <button onClick={onPesaje}
              className="py-1.5 px-2.5 bg-violet-50 text-violet-500 hover:bg-violet-100 rounded-lg transition-colors" title="Registrar pesaje" aria-label="Registrar pesaje">
              <Weight className="w-3.5 h-3.5" />
            </button>
            <button onClick={onEliminar} aria-label="Eliminar animal" title="Eliminar animal"
              className="py-1.5 px-2.5 bg-red-50 text-red-500 hover:bg-red-100 rounded-lg transition-colors">
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

function InfoRow({ icon, label, value }) {
  return (
    <div className="flex items-center gap-2 text-sm">
      <span className="text-gray-300">{icon}</span>
      <span className="text-gray-400 text-xs">{label}:</span>
      <span className="text-gray-700 text-xs font-medium truncate">{value}</span>
    </div>
  );
}

function Modal({ children, onCerrar, ancho = 'max-w-md' }) {
  return (
    <div className="fixed inset-0 bg-black/40 backdrop-blur-xs flex items-center justify-center z-50 p-3 sm:p-4">
      <div className={`bg-white rounded-2xl shadow-xl w-full ${ancho} p-4 sm:p-6 relative max-h-[90dvh] overflow-y-auto`}>
        <button aria-label="Cerrar" onClick={onCerrar} className="absolute top-3 right-3 z-10 p-2 rounded-lg hover:bg-gray-100 text-gray-400 hover:text-gray-600 transition-colors">
          <X className="w-4 h-4" />
        </button>
        {children}
      </div>
    </div>
  );
}

export default ListaAnimales;
