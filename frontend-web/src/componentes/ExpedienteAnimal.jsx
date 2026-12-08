import React, { useState, useEffect, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
  ChevronLeft, User, Heart, Syringe, Weight, Droplet, GitBranch,
  Plus, RefreshCw, AlertCircle, Calendar, Tag, TrendingUp, TrendingDown,
  Minus, Clock, Pill, AlertTriangle, X, Edit2, Eye, Trash2, Check,
  ChevronDown, ShieldAlert
} from 'lucide-react';
import {
  animalesAPI, produccionAPI, saludAPI, pesajeAPI, reproduccionAPI, famachaAPI
} from '../servicios/caprino-api';
import { FormularioProduccion, aRegistroProduccion } from './ModuloProduccion';
import GaleriaAnimal from './GaleriaAnimal';
import { FormularioSalud, aEventoSalud, formularioDe } from './ModuloSalud';
import ConfirmarEliminar from './ConfirmarEliminar';
import ArbolFamiliar from './genealogia/ArbolFamiliar';
import { FormularioPeso, aRegistroPeso } from './ModuloPeso';
import { FormMonta, ConfirmarBorrarMonta } from './ModuloReproduccion';
import { ESTADOS_PRODUCTIVOS, hoy, formatearFecha } from '../utilidades/formateo';
import { nombreValido, chapetaPrincipal, etiquetaAnimal } from '../utilidades/formateo';

// ── Helpers ─────────────────────────────────────────────────────────────────

const calcEdad = (fecha) => {
  if (!fecha) return '—';
  const meses = Math.max(0,
    (new Date().getFullYear() - new Date(fecha).getFullYear()) * 12 +
    (new Date().getMonth() - new Date(fecha).getMonth())
  );
  const años = Math.floor(meses / 12);
  const m = meses % 12;
  if (años === 0) return `${meses} mes${meses !== 1 ? 'es' : ''}`;
  return m > 0 ? `${años}a ${m}m` : `${años} año${años !== 1 ? 's' : ''}`;
};

const fmt = (d) => (d ? formatearFecha(d) : '—');

const turnoLabel = (t) => {
  const lower = (t || '').toLowerCase().trim();
  if (lower === 'tarde') return '2° ordeño · Tarde';
  if (lower === 'noche') return '3° ordeño · Noche';
  if (lower === 'total_dia') return 'Día completo';
  return '1° ordeño · Mañana';
};

// ── Componentes de UI compartidos ────────────────────────────────────────────

const TabBtn = ({ activo, onClick, color, icono, label, badge }) => (
  <button
    onClick={onClick}
    className={`flex items-center gap-2 px-4 py-3 text-sm font-semibold border-b-2 transition-colors whitespace-nowrap
      ${activo ? `${color.text} ${color.border} bg-white` : 'text-gray-500 border-transparent hover:text-gray-700 hover:border-gray-200'}`}
  >
    {icono}
    {label}
    {badge > 0 && (
      <span className={`ml-1 text-[10px] font-bold px-1.5 py-0.5 rounded-full text-white ${activo ? color.badge : 'bg-gray-400'}`}>
        {badge}
      </span>
    )}
  </button>
);

const EstadoPanel = ({ cargando, error, vacio, iconoVacio, mensajeVacio, onReintentar, onNuevo, labelNuevo, colorNuevo, children }) => {
  if (cargando) return (
    <div className="flex items-center justify-center py-16">
      <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-gray-400 mr-3" />
      <span className="text-gray-500">Cargando...</span>
    </div>
  );
  if (error) return (
    <div className="text-center py-12">
      <AlertCircle className="w-8 h-8 text-red-400 mx-auto mb-3" />
      <p className="text-gray-600 mb-4">{error}</p>
      <button onClick={onReintentar} className="px-4 py-2 bg-gray-600 text-white rounded-lg text-sm hover:bg-gray-700">Reintentar</button>
    </div>
  );
  if (vacio) return (
    <div className="text-center py-12">
      <div className="w-16 h-16 bg-gray-50 rounded-2xl flex items-center justify-center mx-auto mb-4">{iconoVacio}</div>
      <p className="text-gray-500 font-medium mb-1">{mensajeVacio}</p>
      {onNuevo && (
        <button onClick={onNuevo}
          className={`mt-4 inline-flex items-center gap-2 px-4 py-2 ${colorNuevo} text-white text-sm font-semibold rounded-xl hover:opacity-90 transition-opacity`}>
          <Plus className="w-4 h-4" /> {labelNuevo}
        </button>
      )}
    </div>
  );
  return children;
};

const ModalForm = ({ titulo, onCerrar, children }) => (
  <div className="fixed inset-0 bg-black/50 backdrop-blur-xs z-50 flex items-start justify-center p-4 overflow-y-auto">
    <div className="bg-white rounded-2xl shadow-2xl w-full max-w-3xl my-6 relative">
      <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100">
        <h3 className="font-bold text-gray-800">{titulo}</h3>
        <button aria-label="Cerrar" onClick={onCerrar} className="p-1.5 rounded-lg hover:bg-gray-100 text-gray-400 hover:text-gray-600">
          <X className="w-5 h-5" />
        </button>
      </div>
      <div className="overflow-y-auto max-h-[80vh]">{children}</div>
    </div>
  </div>
);

// Corregir y borrar, al final de cada fila
const Acciones = ({ onEditar, onBorrar }) => (
  <div className="flex shrink-0 -mr-2">
    {onEditar && <button type="button" onClick={onEditar} title="Editar" aria-label="Editar" className="p-2 rounded-lg text-gray-500 hover:text-blue-600 hover:bg-white"><Edit2 className="w-4 h-4" /></button>}
    <button type="button" onClick={onBorrar} title="Eliminar" aria-label="Eliminar" className="p-2 rounded-lg text-gray-500 hover:text-red-600 hover:bg-white"><Trash2 className="w-4 h-4" /></button>
  </div>
);

// ── Tab: Producción ──────────────────────────────────────────────────────────

const TabProduccion = ({ animal }) => {
  const [datos, setDatos] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState(null);
  const [mostrarForm, setMostrarForm] = useState(false);
  const [borrar, setBorrar] = useState(null);
  const [editar, setEditar] = useState(null);
  const cerrar = () => { setMostrarForm(false); setEditar(null); };

  const cargar = useCallback(async () => {
    setCargando(true); setError(null);
    try {
      const res = await produccionAPI.getByAnimal(animal.id);
      setDatos(res.data || []);
    } catch { setError('No se pudo cargar la producción.'); }
    finally { setCargando(false); }
  }, [animal.id]);

  useEffect(() => { cargar(); }, [cargar]);

  const totalL = datos.reduce((s, r) => s + (parseFloat(r.litros) || 0), 0);

  return (
    <>
      <div className="flex items-center justify-between mb-4">
        <div className="flex gap-4 text-sm">
          <span className="text-gray-500"><span className="font-bold text-cyan-700 text-lg">{datos.length}</span> registros</span>
          <span className="text-gray-500"><span className="font-bold text-cyan-700 text-lg">{totalL.toFixed(1)}</span> L totales</span>
        </div>
        <div className="flex gap-2">
          <button aria-label="Actualizar" onClick={cargar} className="p-2 border border-gray-200 rounded-lg hover:bg-gray-50 text-gray-500">
            <RefreshCw className="w-4 h-4" />
          </button>
          {animal.sexo?.toLowerCase() === 'hembra' && (
            <button onClick={() => setMostrarForm(true)}
              className="flex items-center gap-1.5 px-3 py-2 bg-cyan-700 text-white text-sm font-semibold rounded-lg hover:bg-cyan-800 shadow-sm">
              <Plus className="w-4 h-4" /> Nuevo ordeño
            </button>
          )}
        </div>
      </div>

      <EstadoPanel cargando={cargando} error={error} vacio={datos.length === 0}
        iconoVacio={<Droplet className="w-8 h-8 text-cyan-300" />}
        mensajeVacio="Sin registros de producción"
        onReintentar={cargar}
        onNuevo={animal.sexo?.toLowerCase() === 'hembra' ? () => setMostrarForm(true) : null}
        labelNuevo="Registrar primer ordeño" colorNuevo="bg-cyan-600">
        <div className="space-y-2">
          {datos.map(r => (
            <div key={r.id} className="flex items-center gap-4 px-4 py-3 bg-cyan-50 border border-cyan-100 rounded-xl">
              <Droplet className="w-5 h-5 text-cyan-400 shrink-0" />
              <div className="flex-1 min-w-0">
                <p className="text-sm font-semibold text-gray-800">{turnoLabel(r.turno)}</p>
                <p className="text-xs text-gray-500">{fmt(r.fechaProduccion)}</p>
              </div>
              <div className="text-right">
                <p className="text-lg font-bold text-cyan-700">{parseFloat(r.litros).toFixed(2)} L</p>
                {r.grasaPorcentaje && <p className="text-xs text-gray-400">{r.grasaPorcentaje}% grasa</p>}
              </div>
              <Acciones onEditar={() => { setEditar(aRegistroProduccion(r)); setMostrarForm(true); }} onBorrar={() => setBorrar(r)} />
            </div>
          ))}
        </div>
      </EstadoPanel>

      {borrar && (
        <ConfirmarEliminar titulo="Eliminar registro" eliminar={() => produccionAPI.delete(borrar.id)}
          onListo={() => { setBorrar(null); cargar(); }} onCerrar={() => setBorrar(null)}>
          <p>¿Eliminar el registro de <strong>{borrar.litros} L</strong> del {fmt(borrar.fechaProduccion)}?</p>
        </ConfirmarEliminar>
      )}
      {mostrarForm && (
        <ModalForm titulo={editar ? 'Corregir registro de leche' : 'Registrar Producción de Leche'} onCerrar={cerrar}>
          <FormularioProduccion
            registroEditar={editar}
            animalPreseleccionado={animal}
            onGuardar={() => { cerrar(); cargar(); }}
            onCancelar={cerrar}
          />
        </ModalForm>
      )}
    </>
  );
};

// ── Tab: Salud ───────────────────────────────────────────────────────────────

const colorTipoSalud = (tipo) => ({
  vacuna: 'bg-blue-100 text-blue-700',
  enfermedad: 'bg-red-100 text-red-700',
  tratamiento: 'bg-emerald-100 text-emerald-700',
})[tipo] || 'bg-gray-100 text-gray-700';

const TabSalud = ({ animal }) => {
  const [datos, setDatos] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState(null);
  const [mostrarForm, setMostrarForm] = useState(false);
  const [borrar, setBorrar] = useState(null);
  const [editar, setEditar] = useState(null);
  const cerrar = () => { setMostrarForm(false); setEditar(null); };
  const [tipoForm, setTipoForm] = useState('vacuna');

  const cargar = useCallback(async () => {
    setCargando(true); setError(null);
    try {
      const res = await saludAPI.getByAnimal(animal.id);
      const raw = res.data || [];
      setDatos(raw.map(r => ({
        original: r,
        id: r.id,
        tipo: r.tipoRegistro === 'diagnostico' ? 'enfermedad' : r.tipoRegistro,
        nombre: r.enfermedadDiagnostico || r.medicamentoProducto || '—',
        fecha: r.fechaAplicacion,
        proximaDosis: r.fechaProximaAplicacion,
        veterinario: r.veterinario,
        observaciones: r.observaciones,
      })));
    } catch { setError('No se pudo cargar la salud.'); }
    finally { setCargando(false); }
  }, [animal.id]);

  useEffect(() => { cargar(); }, [cargar]);

  const abrirForm = (tipo) => { setTipoForm(tipo); setMostrarForm(true); };

  return (
    <>
      <div className="flex items-center justify-between mb-4">
        <span className="text-gray-500 text-sm"><span className="font-bold text-blue-700 text-lg">{datos.length}</span> eventos</span>
        <div className="flex gap-2">
          <button aria-label="Actualizar" onClick={cargar} className="p-2 border border-gray-200 rounded-lg hover:bg-gray-50 text-gray-500">
            <RefreshCw className="w-4 h-4" />
          </button>
          <button onClick={() => abrirForm('vacuna')}
            className="flex items-center gap-1.5 px-3 py-2 bg-blue-600 text-white text-sm font-semibold rounded-lg hover:bg-blue-700 shadow-sm">
            <Plus className="w-4 h-4" /> Vacuna
          </button>
          <button onClick={() => abrirForm('tratamiento')}
            className="flex items-center gap-1.5 px-3 py-2 bg-emerald-700 text-white text-sm font-semibold rounded-lg hover:bg-emerald-800 shadow-sm">
            <Plus className="w-4 h-4" /> Tratamiento
          </button>
          <button onClick={() => abrirForm('enfermedad')}
            className="flex items-center gap-1.5 px-3 py-2 bg-red-600 text-white text-sm font-semibold rounded-lg hover:bg-red-700 shadow-sm">
            <Plus className="w-4 h-4" /> Enfermedad
          </button>
        </div>
      </div>

      <EstadoPanel cargando={cargando} error={error} vacio={datos.length === 0}
        iconoVacio={<Syringe className="w-8 h-8 text-blue-300" />}
        mensajeVacio="Sin eventos de salud registrados"
        onReintentar={cargar} onNuevo={() => abrirForm('vacuna')}
        labelNuevo="Registrar vacuna" colorNuevo="bg-blue-600">
        <div className="space-y-2">
          {datos.map(r => (
            <div key={r.id} className="flex items-center gap-4 px-4 py-3 bg-white border border-gray-100 rounded-xl shadow-sm">
              <div className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 ${r.tipo === 'vacuna' ? 'bg-blue-100' : r.tipo === 'enfermedad' ? 'bg-red-100' : 'bg-emerald-100'}`}>
                {r.tipo === 'vacuna' ? <Syringe className="w-4 h-4 text-blue-500" /> :
                 r.tipo === 'enfermedad' ? <AlertTriangle className="w-4 h-4 text-red-500" /> :
                 <Pill className="w-4 h-4 text-emerald-500" />}
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 mb-0.5">
                  <span className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded-full ${colorTipoSalud(r.tipo)}`}>{r.tipo}</span>
                  <p className="text-sm font-semibold text-gray-800 truncate">{r.nombre}</p>
                </div>
                <p className="text-xs text-gray-500">{fmt(r.fecha)}</p>
                {r.proximaDosis && (
                  <p className="text-xs text-amber-600 flex items-center gap-1 mt-0.5">
                    <Clock className="w-3 h-3" /> Próx. dosis: {fmt(r.proximaDosis)}
                  </p>
                )}
              </div>
              {r.veterinario && <p className="text-xs text-gray-400 shrink-0">{r.veterinario}</p>}
              <Acciones onEditar={() => { setEditar(aEventoSalud(r.original)); abrirForm(formularioDe(r.tipo)); }} onBorrar={() => setBorrar(r)} />
            </div>
          ))}
        </div>
      </EstadoPanel>

      {borrar && (
        <ConfirmarEliminar titulo="Eliminar registro" eliminar={() => saludAPI.delete(borrar.id)}
          onListo={() => { setBorrar(null); cargar(); }} onCerrar={() => setBorrar(null)}>
          <p>¿Eliminar <strong>{borrar.nombre}</strong> del {fmt(borrar.fecha)}?</p>
        </ConfirmarEliminar>
      )}
      {mostrarForm && (
        <ModalForm titulo={`${editar ? 'Corregir' : 'Registrar'} ${tipoForm === 'vacuna' ? 'Vacuna' : tipoForm === 'tratamiento' ? 'Tratamiento' : 'Enfermedad'}`}
          onCerrar={cerrar}>
          <FormularioSalud
            eventoEditar={editar}
            tipo={tipoForm}
            animalPreseleccionado={animal}
            onGuardar={() => { cerrar(); cargar(); }}
            onCancelar={cerrar}
          />
        </ModalForm>
      )}
    </>
  );
};

// ── Tab: Pesaje ──────────────────────────────────────────────────────────────

const TabPesaje = ({ animal, onActualizado }) => {
  const [datos, setDatos] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState(null);
  const [mostrarForm, setMostrarForm] = useState(false);
  const [borrar, setBorrar] = useState(null);
  const [editar, setEditar] = useState(null);
  const cerrar = () => { setMostrarForm(false); setEditar(null); };

  const cargar = useCallback(async () => {
    setCargando(true); setError(null);
    try {
      const res = await pesajeAPI.getByAnimal(animal.id);
      setDatos(res.data || []);
    } catch { setError('No se pudo cargar los pesajes.'); }
    finally { setCargando(false); }
  }, [animal.id]);

  useEffect(() => { cargar(); }, [cargar]);

  const ultimo = datos[0];
  const penultimo = datos[1];
  const delta = ultimo && penultimo
    ? parseFloat((parseFloat(ultimo.pesoKg) - parseFloat(penultimo.pesoKg)).toFixed(2))
    : null;

  return (
    <>
      <div className="flex items-center justify-between mb-4">
        <div className="flex gap-4 text-sm">
          {ultimo && (
            <span className="text-gray-500">
              Último: <span className="font-bold text-violet-700 text-lg">{parseFloat(ultimo.pesoKg).toFixed(1)} kg</span>
            </span>
          )}
          {delta !== null && (
            <span className={`flex items-center gap-1 text-sm font-semibold ${delta > 0 ? 'text-emerald-600' : delta < 0 ? 'text-red-600' : 'text-gray-500'}`}>
              {delta > 0 ? <TrendingUp className="w-4 h-4" /> : delta < 0 ? <TrendingDown className="w-4 h-4" /> : <Minus className="w-4 h-4" />}
              {delta > 0 ? '+' : ''}{delta} kg vs anterior
            </span>
          )}
        </div>
        <div className="flex gap-2">
          <button aria-label="Actualizar" onClick={cargar} className="p-2 border border-gray-200 rounded-lg hover:bg-gray-50 text-gray-500">
            <RefreshCw className="w-4 h-4" />
          </button>
          <button onClick={() => setMostrarForm(true)}
            className="flex items-center gap-1.5 px-3 py-2 bg-violet-600 text-white text-sm font-semibold rounded-lg hover:bg-violet-700 shadow-sm">
            <Plus className="w-4 h-4" /> Registrar pesaje
          </button>
        </div>
      </div>

      <EstadoPanel cargando={cargando} error={error} vacio={datos.length === 0}
        iconoVacio={<Weight className="w-8 h-8 text-violet-300" />}
        mensajeVacio="Sin registros de peso"
        onReintentar={cargar} onNuevo={() => setMostrarForm(true)}
        labelNuevo="Registrar primer pesaje" colorNuevo="bg-violet-600">
        <div className="space-y-2">
          {datos.map((r, i) => {
            const prev = datos[i + 1];
            const dif = prev ? parseFloat((parseFloat(r.pesoKg) - parseFloat(prev.pesoKg)).toFixed(2)) : null;
            return (
              <div key={r.id} className="flex items-center gap-4 px-4 py-3 bg-violet-50 border border-violet-100 rounded-xl">
                <Weight className="w-5 h-5 text-violet-400 shrink-0" />
                <div className="flex-1 min-w-0">
                  <p className="text-xs text-gray-500">{fmt(r.fechaPesaje)}</p>
                  {r.condicionCorporal && <p className="text-xs text-gray-400">CC: {r.condicionCorporal}</p>}
                </div>
                <div className="text-right">
                  <p className="text-lg font-bold text-violet-700">{parseFloat(r.pesoKg).toFixed(1)} kg</p>
                  {dif !== null && (
                    <p className={`text-xs font-semibold ${dif > 0 ? 'text-emerald-600' : dif < 0 ? 'text-red-600' : 'text-gray-500'}`}>
                      {dif > 0 ? '+' : ''}{dif} kg
                    </p>
                  )}
                </div>
                <Acciones onEditar={() => { setEditar(aRegistroPeso(r)); setMostrarForm(true); }} onBorrar={() => setBorrar(r)} />
              </div>
            );
          })}
        </div>
      </EstadoPanel>

      {borrar && (
        <ConfirmarEliminar titulo="Eliminar pesaje" eliminar={() => pesajeAPI.delete(borrar.id)}
          onListo={() => { setBorrar(null); cargar(); onActualizado(); }} onCerrar={() => setBorrar(null)}>
          <p>¿Eliminar el pesaje de <strong>{borrar.pesoKg} kg</strong> del {fmt(borrar.fechaPesaje)}?</p>
        </ConfirmarEliminar>
      )}
      {mostrarForm && (
        <ModalForm titulo={editar ? 'Corregir pesaje' : 'Registrar Pesaje'} onCerrar={cerrar}>
          <FormularioPeso
            registroEditar={editar}
            animalPreseleccionado={animal}
            onGuardar={() => { cerrar(); cargar(); onActualizado(); }}
            onCancelar={cerrar}
          />
        </ModalForm>
      )}
    </>
  );
};

// ── Tab: Reproducción ────────────────────────────────────────────────────────

const TabReproduccion = ({ animal }) => {
  const [datos, setDatos] = useState([]);
  const [machos, setMachos] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState(null);
  const [mostrarForm, setMostrarForm] = useState(false);
  const [borrar, setBorrar] = useState(null);

  const cargar = useCallback(async () => {
    setCargando(true); setError(null);
    try {
      const [res, animRes] = await Promise.allSettled([
        reproduccionAPI.getByAnimal(animal.id),
        animalesAPI.getAll(),
      ]);
      if (res.status === 'fulfilled') setDatos(res.value.data || []);
      if (animRes.status === 'fulfilled') {
        setMachos((animRes.value.data || []).filter(a => a.sexo === 'macho'));
      }
    } catch { setError('No se pudo cargar la reproducción.'); }
    finally { setCargando(false); }
  }, [animal.id]);

  useEffect(() => { cargar(); }, [cargar]);

  const resultadoColor = { gestacion: 'bg-pink-100 text-pink-700', vacio: 'bg-gray-100 text-gray-600', parto: 'bg-emerald-100 text-emerald-700', perdida: 'bg-red-100 text-red-700' };

  return (
    <>
      <div className="flex items-center justify-between mb-4">
        <span className="text-gray-500 text-sm"><span className="font-bold text-pink-700 text-lg">{datos.length}</span> servicios</span>
        <div className="flex gap-2">
          <button aria-label="Actualizar" onClick={cargar} className="p-2 border border-gray-200 rounded-lg hover:bg-gray-50 text-gray-500">
            <RefreshCw className="w-4 h-4" />
          </button>
          {animal.sexo === 'hembra' && (
            <button onClick={() => setMostrarForm(true)}
              className="flex items-center gap-1.5 px-3 py-2 bg-pink-600 text-white text-sm font-semibold rounded-lg hover:bg-pink-700 shadow-sm">
              <Plus className="w-4 h-4" /> Registrar monta
            </button>
          )}
        </div>
      </div>

      <EstadoPanel cargando={cargando} error={error} vacio={datos.length === 0}
        iconoVacio={<Heart className="w-8 h-8 text-pink-300" />}
        mensajeVacio={animal.sexo === 'hembra' ? 'Sin servicios reproductivos' : 'Sin eventos de reproducción'}
        onReintentar={cargar}
        onNuevo={animal.sexo === 'hembra' ? () => setMostrarForm(true) : null}
        labelNuevo="Registrar primera monta" colorNuevo="bg-pink-600">
        <div className="space-y-2">
          {datos.map(r => (
            <div key={r.id} className="flex items-center gap-4 px-4 py-3 bg-pink-50 border border-pink-100 rounded-xl">
              <Heart className="w-5 h-5 text-pink-400 shrink-0" />
              <div className="flex-1 min-w-0">
                <p className="text-sm font-semibold text-gray-800">{r.tipoServicio?.replace('_', ' ') || 'Servicio'}</p>
                <p className="text-xs text-gray-500">{fmt(r.fechaServicio)}</p>
                {r.codigoMacho && <p className="text-xs text-gray-400">Macho: {r.nombreMacho || r.codigoMacho}</p>}
              </div>
              <div className="text-right space-y-1">
                {r.resultado && (
                  <span className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded-full ${resultadoColor[r.resultado] || 'bg-gray-100 text-gray-600'}`}>
                    {r.resultado}
                  </span>
                )}
                {r.fechaPartoEstimada && <p className="text-xs text-gray-400">Parto est.: {fmt(r.fechaPartoEstimada)}</p>}
                {r.fechaPartoReal && <p className="text-xs text-emerald-600 font-medium">Parto: {fmt(r.fechaPartoReal)}</p>}
              </div>
              <Acciones onBorrar={() => setBorrar(r)} />
            </div>
          ))}
        </div>
      </EstadoPanel>

      {borrar && <ConfirmarBorrarMonta r={borrar} onListo={() => { setBorrar(null); cargar(); }} onCerrar={() => setBorrar(null)} />}
      {mostrarForm && (
        <ModalForm titulo="Registrar Monta / Servicio" onCerrar={() => setMostrarForm(false)}>
          <FormMonta
            hembras={[]}
            machos={machos}
            animalPreseleccionado={animal}
            onGuardar={() => { setMostrarForm(false); cargar(); }}
            onCancelar={() => setMostrarForm(false)}
          />
        </ModalForm>
      )}
    </>
  );
};

// ── Tab: Genealogía ──────────────────────────────────────────────────────────

const TabGenealogia = ({ animal, onActualizado }) => {
  const [rebano, setRebano] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState(null);
  const [aviso, setAviso] = useState('');
  const navigate = useNavigate();

  const cargar = useCallback(async () => {
    setError(null);
    try { setRebano(await animalesAPI.getRebano()); }
    catch { setError('No se pudo cargar la genealogía.'); }
    finally { setCargando(false); }
  }, []);

  useEffect(() => { cargar(); }, [cargar, animal.id]);

  const cambiar = async (rol, { id, codigo }) => {
    setAviso('');
    try {
      await animalesAPI.update(animal.id, rol === 'padre' ? { idPadre: id, codigoPadre: codigo } : { idMadre: id, codigoMadre: codigo });
      await Promise.all([cargar(), onActualizado()]);
    } catch (e) { setAviso(e.message || 'No se pudo guardar.'); }
  };

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
        <span className="text-gray-500 text-sm">Toque un círculo para elegir o cambiar al padre o a la madre.</span>
        <button onClick={() => navigate(`/genealogia?animal=${animal.id}`)}
          className="flex items-center gap-1.5 px-3 py-2 bg-teal-700 text-white text-sm font-semibold rounded-lg hover:bg-teal-800 shadow-sm">
          <GitBranch className="w-4 h-4" /> Árbol completo y cruces
        </button>
      </div>
      {aviso && <p className="text-sm text-red-700 bg-red-50 border border-red-200 rounded-xl px-4 py-3 mb-4" role="alert">{aviso}</p>}
      <EstadoPanel cargando={cargando} error={error} vacio={false} onReintentar={cargar}>
        <ArbolFamiliar animal={animal} rebano={rebano}
          padre={{ id: animal.idPadre, codigo: animal.codigoPadre }} madre={{ id: animal.idMadre, codigo: animal.codigoMadre }}
          onCambiar={cambiar} onAbrir={(a) => navigate(`/animales/${a.id}`)} />
      </EstadoPanel>
    </>
  );
};

// ── Tab: FAMACHA ─────────────────────────────────────────────────────────────

const FAMACHA_INFO = [
  { score: 1, label: 'Rojo',         significado: 'Óptimo · sin anemia',     bg: 'bg-red-600',    text: 'text-white',      accion: 'Sin tratamiento',       nivel: 'ok'      },
  { score: 2, label: 'Rojo-Rosa',    significado: 'Bien · sana',             bg: 'bg-rose-400',   text: 'text-white',      accion: 'Sin tratamiento',       nivel: 'ok'      },
  { score: 3, label: 'Rosa',         significado: 'Normal · vigilar',        bg: 'bg-pink-400',   text: 'text-white',      accion: 'Monitorear',            nivel: 'warn'    },
  { score: 4, label: 'Rosa-Blanco',  significado: 'Mal · anémica',           bg: 'bg-pink-200',   text: 'text-pink-900',   accion: 'Desparasitar',          nivel: 'danger'  },
  { score: 5, label: 'Blanco',       significado: 'Crítico · anemia grave',  bg: 'bg-gray-100',   text: 'text-gray-700',   accion: 'Tratar urgentemente',   nivel: 'urgent'  },
];

const famachaColor = (score) => FAMACHA_INFO.find(f => f.score === score) || FAMACHA_INFO[0];

const nivelBadge = (nivel) => ({
  ok:     'bg-emerald-100 text-emerald-700',
  warn:   'bg-amber-100 text-amber-700',
  danger: 'bg-red-100 text-red-700',
  urgent: 'bg-red-200 text-red-900 font-bold',
})[nivel] || 'bg-gray-100 text-gray-700';

const FormFamacha = ({ animal, onGuardar, onCancelar }) => {
  const hoy = hoy();
  const [form, setForm] = useState({
    fechaEvaluacion: hoy,
    puntuacion: '',
    ojoEvaluado: 'ambos',
    tratamientoAplicado: false,
    medicamento: '',
    proximaEvaluacion: '',
    observaciones: '',
  });
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState('');

  const info = form.puntuacion ? famachaColor(Number(form.puntuacion)) : null;

  const proximaSugerida = (score) => {
    const d = new Date();
    d.setDate(d.getDate() + (score >= 4 ? 14 : 28));
    return d.toISOString().split('T')[0];
  };

  const seleccionarScore = (s) => {
    setForm(p => ({
      ...p,
      puntuacion: s,
      proximaEvaluacion: proximaSugerida(s),
      tratamientoAplicado: s >= 4,
    }));
  };

  const enviar = async (e) => {
    e.preventDefault();
    if (!form.puntuacion) { setError('Selecciona una puntuación FAMACHA.'); return; }
    setGuardando(true); setError('');
    try {
      await famachaAPI.create({
        idAnimal: animal.id,
        fechaEvaluacion: form.fechaEvaluacion,
        puntuacion: Number(form.puntuacion),
        ojoEvaluado: form.ojoEvaluado,
        tratamientoAplicado: form.tratamientoAplicado,
        medicamento: form.medicamento || null,
        proximaEvaluacion: form.proximaEvaluacion || null,
        observaciones: form.observaciones || null,
      });
      onGuardar();
    } catch (err) {
      setError(err.message || 'Error al guardar.');
    } finally { setGuardando(false); }
  };

  const inp2 = 'w-full border border-gray-200 rounded-lg px-3 py-2.5 text-sm focus:outline-hidden focus:ring-2 focus:ring-orange-400 focus:border-transparent bg-white';
  const lbl2 = 'block text-sm font-semibold text-gray-700 mb-1.5';

  return (
    <form onSubmit={enviar} className="p-6 space-y-6">

      {/* ── Selector de puntuación ── */}
      <div>
        <label className={lbl2}>
          Puntuación FAMACHA <span className="text-red-500">*</span>
        </label>
        <p className="text-xs text-gray-400 mb-4">
          Observa el color de la conjuntiva ocular y selecciona el que más se asemeje.
        </p>
        <div className="grid grid-cols-5 gap-3">
          {FAMACHA_INFO.map(f => (
            <button key={f.score} type="button" onClick={() => seleccionarScore(f.score)}
              className={`flex flex-col items-center gap-2 p-3 rounded-2xl border-2 transition-all duration-150 ${
                form.puntuacion === f.score
                  ? 'border-orange-500 shadow-lg scale-[1.06] bg-orange-50'
                  : 'border-gray-200 bg-white hover:border-orange-300 hover:shadow-md hover:scale-[1.02]'
              }`}>
              <div className={`w-full h-12 rounded-xl ${f.bg} flex items-center justify-center shadow-sm border border-black/8`}>
                {form.puntuacion === f.score
                  ? <Check className={`w-5 h-5 drop-shadow-xs ${f.score >= 4 ? 'text-gray-800' : 'text-white'}`} />
                  : <span className={`text-lg font-black ${f.text} opacity-40`}>{f.score}</span>}
              </div>
              <div className="text-center">
                <p className="text-sm font-black text-gray-800 leading-none">{f.score}</p>
                <p className="text-[10px] text-gray-600 leading-tight mt-0.5 font-medium">{f.significado}</p>
              </div>
            </button>
          ))}
        </div>

        {info && (
          <div className={`mt-4 px-4 py-3 rounded-xl flex items-center gap-2.5 text-sm ${nivelBadge(info.nivel)}`}>
            <ShieldAlert className="w-4 h-4 shrink-0" />
            <span>
              <span className="font-bold">Score {info.score} · {info.significado}</span>
              <span className="mx-1.5 opacity-50">—</span>
              {info.accion}
            </span>
          </div>
        )}
      </div>

      {/* ── Fecha y ojo ── */}
      <div className="grid grid-cols-2 gap-4">
        <div>
          <label className={lbl2}>Fecha de evaluación</label>
          <input type="date" value={form.fechaEvaluacion} max={hoy}
            onChange={e => setForm(p => ({ ...p, fechaEvaluacion: e.target.value }))}
            className={inp2} />
        </div>
        <div>
          <label className={lbl2}>Ojo evaluado</label>
          <select value={form.ojoEvaluado}
            onChange={e => setForm(p => ({ ...p, ojoEvaluado: e.target.value }))}
            className={inp2}>
            <option value="ambos">Ambos ojos</option>
            <option value="derecho">Ojo derecho</option>
            <option value="izquierdo">Ojo izquierdo</option>
          </select>
        </div>
      </div>

      {/* ── Próxima evaluación y tratamiento ── */}
      <div className="grid grid-cols-2 gap-4">
        <div>
          <label className={lbl2}>Próxima evaluación sugerida</label>
          <input type="date" value={form.proximaEvaluacion}
            onChange={e => setForm(p => ({ ...p, proximaEvaluacion: e.target.value }))}
            className={inp2} />
        </div>
        <div className="flex flex-col justify-end">
          <label className={`${lbl2} opacity-0 select-none`}>placeholder</label>
          <label className={`flex items-center gap-3 cursor-pointer select-none px-4 py-2.5 rounded-lg border-2 transition-all ${
            form.tratamientoAplicado
              ? 'border-emerald-400 bg-emerald-50 text-emerald-800'
              : 'border-gray-200 bg-white text-gray-600 hover:border-gray-300'
          }`}>
            <input type="checkbox" checked={form.tratamientoAplicado}
              onChange={e => setForm(p => ({ ...p, tratamientoAplicado: e.target.checked }))}
              className="w-4 h-4 accent-emerald-500 rounded" />
            <span className="text-sm font-medium">¿Se aplicó tratamiento?</span>
          </label>
        </div>
      </div>

      {/* ── Medicamento (condicional) ── */}
      {form.tratamientoAplicado && (
        <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-xl space-y-1.5">
          <label className="block text-sm font-semibold text-emerald-800 mb-1.5">
            Medicamento / Antihelmíntico aplicado
          </label>
          <input type="text" value={form.medicamento}
            placeholder="Ej: Ivermectina 1%, Albendazol..."
            onChange={e => setForm(p => ({ ...p, medicamento: e.target.value }))}
            className="w-full border border-emerald-300 rounded-lg px-3 py-2.5 text-sm focus:outline-hidden focus:ring-2 focus:ring-emerald-400 focus:border-transparent bg-white" />
        </div>
      )}

      {/* ── Observaciones ── */}
      <div>
        <label className={lbl2}>Observaciones</label>
        <textarea value={form.observaciones} rows="3"
          placeholder="Condición general, signos adicionales..."
          onChange={e => setForm(p => ({ ...p, observaciones: e.target.value }))}
          className={`${inp2} resize-none`} />
      </div>

      {/* ── Error ── */}
      {error && (
        <div className="px-4 py-3 bg-red-50 border border-red-200 rounded-lg flex items-start gap-2">
          <AlertCircle className="w-4 h-4 text-red-600 mt-0.5 shrink-0" />
          <p className="text-sm text-red-700">{error}</p>
        </div>
      )}

      {/* ── Acciones ── */}
      <div className="flex gap-3 pt-1 border-t border-gray-100">
        <button type="button" onClick={onCancelar}
          className="flex-1 px-4 py-2.5 border-2 border-gray-200 text-gray-600 text-sm font-semibold rounded-xl hover:bg-gray-50 hover:border-gray-300 transition-all">
          Cancelar
        </button>
        <button type="submit" disabled={guardando}
          className="flex-1 px-4 py-2.5 bg-orange-700 text-white text-sm font-semibold rounded-xl hover:bg-orange-800 transition-colors disabled:opacity-50 shadow-sm shadow-orange-200">
          {guardando ? 'Guardando...' : 'Registrar evaluación'}
        </button>
      </div>
    </form>
  );
};

const TabFamacha = ({ animal }) => {
  const [datos, setDatos] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState(null);
  const [mostrarForm, setMostrarForm] = useState(false);
  const [borrar, setBorrar] = useState(null);

  const cargar = useCallback(async () => {
    setCargando(true); setError(null);
    try {
      const res = await famachaAPI.getByAnimal(animal.id);
      setDatos(res.data || []);
    } catch {
      setDatos([]);
    }
    finally { setCargando(false); }
  }, [animal.id]);

  useEffect(() => { cargar(); }, [cargar]);

  const ultimo = datos[0];
  const ultimoInfo = ultimo ? famachaColor(Number(ultimo.puntuacion)) : null;

  return (
    <>
      {/* Guía de referencia FAMACHA */}
      <div className="bg-orange-50 border border-orange-100 rounded-2xl p-4 mb-5">
        <p className="text-xs font-bold text-orange-700 uppercase tracking-wide mb-3 flex items-center gap-1.5">
          <Eye className="w-3.5 h-3.5" /> Guía de referencia — Color conjuntiva ocular
        </p>
        <div className="grid grid-cols-5 gap-2">
          {FAMACHA_INFO.map(f => (
            <div key={f.score} className="text-center">
              <div className={`h-6 rounded-lg ${f.bg} mb-1.5 border border-black/10`} />
              <p className="text-xs font-black text-gray-700">{f.score}</p>
              <p className="text-[10px] text-gray-600 leading-tight font-medium">{f.significado}</p>
              <p className={`text-[10px] font-semibold mt-0.5 px-1 py-0.5 rounded-full ${nivelBadge(f.nivel)}`}>{f.accion}</p>
            </div>
          ))}
        </div>
      </div>

      {/* Header con último score y botón */}
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-3">
          {!cargando && ultimoInfo ? (
            <>
              <div className={`w-10 h-10 rounded-xl ${ultimoInfo.bg} flex items-center justify-center border border-black/10`}>
                <span className={`text-lg font-black ${ultimoInfo.text}`}>{ultimoInfo.score}</span>
              </div>
              <div>
                <p className="text-sm font-semibold text-gray-800">Último: {ultimoInfo.significado}</p>
                <p className="text-xs text-gray-500">{fmt(ultimo.fechaEvaluacion)} · {datos.length} evaluaciones</p>
              </div>
            </>
          ) : !cargando ? (
            <p className="text-sm text-gray-500">{datos.length} evaluaciones registradas</p>
          ) : null}
        </div>
        <div className="flex gap-2">
          <button aria-label="Actualizar" onClick={cargar} className="p-2 border border-gray-200 rounded-lg hover:bg-gray-50 text-gray-500">
            <RefreshCw className="w-4 h-4" />
          </button>
          <button onClick={() => setMostrarForm(true)}
            className="flex items-center gap-1.5 px-3 py-2 bg-orange-700 text-white text-sm font-semibold rounded-lg hover:bg-orange-800 shadow-sm">
            <Plus className="w-4 h-4" /> Nueva evaluación
          </button>
        </div>
      </div>

      <EstadoPanel cargando={cargando} error={error} vacio={datos.length === 0}
        iconoVacio={<Eye className="w-8 h-8 text-orange-300" />}
        mensajeVacio="Sin evaluaciones FAMACHA registradas"
        onReintentar={cargar} onNuevo={() => setMostrarForm(true)}
        labelNuevo="Primera evaluación" colorNuevo="bg-orange-500">
        <div className="space-y-2">
          {datos.map(r => {
            const info = famachaColor(Number(r.puntuacion));
            return (
              <div key={r.id} className="flex items-center gap-4 px-4 py-3 bg-gray-50 border border-gray-100 rounded-xl">
                <div className={`w-9 h-9 rounded-xl ${info.bg} flex items-center justify-center shrink-0 border border-black/10`}>
                  <span className={`text-base font-black ${info.text}`}>{info.score}</span>
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <p className="text-sm font-semibold text-gray-800">{info.significado}</p>
                    <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-full ${nivelBadge(info.nivel)}`}>{info.accion}</span>
                  </div>
                  <p className="text-xs text-gray-500">{fmt(r.fechaEvaluacion)}{r.ojoEvaluado ? ` · Ojo ${r.ojoEvaluado}` : ''}</p>
                  {r.tratamientoAplicado && <p className="text-xs text-emerald-600 font-medium mt-0.5">✓ Tratamiento aplicado{r.medicamento ? `: ${r.medicamento}` : ''}</p>}
                  {r.proximaEvaluacion && <p className="text-xs text-amber-600 mt-0.5">Próx. evaluación: {fmt(r.proximaEvaluacion)}</p>}
                </div>
                <Acciones onBorrar={() => setBorrar(r)} />
              </div>
            );
          })}
        </div>
      </EstadoPanel>

      {borrar && (
        <ConfirmarEliminar titulo="Eliminar registro" eliminar={() => famachaAPI.delete(borrar.id)}
          onListo={() => { setBorrar(null); cargar(); }} onCerrar={() => setBorrar(null)}>
          <p>¿Eliminar la evaluación del {fmt(borrar.fechaEvaluacion)}?</p>
        </ConfirmarEliminar>
      )}
      {mostrarForm && (
        <ModalForm titulo="Nueva Evaluación FAMACHA" onCerrar={() => setMostrarForm(false)}>
          <FormFamacha
            animal={animal}
            onGuardar={() => { setMostrarForm(false); cargar(); }}
            onCancelar={() => setMostrarForm(false)}
          />
        </ModalForm>
      )}
    </>
  );
};

// ── Componente principal: ExpedienteAnimal ───────────────────────────────────

const TABS = [
  { id: 'produccion',  label: 'Producción',  icono: <Droplet className="w-4 h-4" />,      color: { text: 'text-cyan-700',   border: 'border-cyan-500',   badge: 'bg-cyan-500'   } },
  { id: 'salud',       label: 'Salud',        icono: <Syringe className="w-4 h-4" />,      color: { text: 'text-blue-700',   border: 'border-blue-500',   badge: 'bg-blue-500'   } },
  { id: 'pesaje',      label: 'Pesaje',       icono: <Weight className="w-4 h-4" />,       color: { text: 'text-violet-700', border: 'border-violet-500', badge: 'bg-violet-500' } },
  { id: 'reproduccion',label: 'Reproducción', icono: <Heart className="w-4 h-4" />,       color: { text: 'text-pink-700',   border: 'border-pink-500',   badge: 'bg-pink-500'   } },
  { id: 'famacha',     label: 'FAMACHA',      icono: <Eye className="w-4 h-4" />,         color: { text: 'text-orange-700', border: 'border-orange-500', badge: 'bg-orange-500' } },
  { id: 'genealogia',  label: 'Genealogía',   icono: <GitBranch className="w-4 h-4" />,   color: { text: 'text-teal-700',   border: 'border-teal-500',   badge: 'bg-teal-500'   } },
];

const ExpedienteAnimal = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const [animal, setAnimal] = useState(null);
  const [cargandoAnimal, setCargandoAnimal] = useState(true);
  const [errorAnimal, setErrorAnimal] = useState(null);
  const [tabActivo, setTabActivo] = useState('produccion');

  useEffect(() => {
    const cargar = async () => {
      setCargandoAnimal(true); setErrorAnimal(null);
      try {
        const res = await animalesAPI.getById(id);
        const data = res.data || res;
        setAnimal(data);
      } catch { setErrorAnimal('No se pudo cargar el animal.'); }
      finally { setCargandoAnimal(false); }
    };
    cargar();
  }, [id]);

  // Vuelve a leer la ficha sin cerrar la pestaña abierta
  const refrescar = () => animalesAPI.getById(id).then(r => setAnimal(r.data || r)).catch(() => {});

  const volver = () => {
    if (window.history.length > 1) navigate(-1);
    else navigate('/animales');
  };

  if (cargandoAnimal) return (
    <div className="flex items-center justify-center min-h-[60vh]">
      <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-green-600 mr-3" />
      <span className="text-gray-500">Cargando expediente...</span>
    </div>
  );

  if (errorAnimal || !animal) return (
    <div className="max-w-3xl mx-auto px-4 py-12 text-center">
      <AlertCircle className="w-12 h-12 text-red-400 mx-auto mb-4" />
      <p className="text-gray-700 mb-4">{errorAnimal || 'Animal no encontrado.'}</p>
      <button onClick={volver} className="px-4 py-2 bg-green-700 text-white rounded-lg hover:bg-green-800 text-sm">Volver</button>
    </div>
  );

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-6">

      {/* ── Cabecera del expediente ── */}
      <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden mb-5">
        {/* Banda de color según sexo */}
        <div className={`h-2 ${animal.sexo === 'macho' ? 'bg-blue-400' : 'bg-pink-400'}`} />

        <div className="p-4 sm:p-6 flex flex-col md:flex-row gap-4 sm:gap-6">
          {/* Foto */}
          <button type="button" onClick={() => document.getElementById('fotos-cabra')?.scrollIntoView({ behavior: 'smooth' })} title="Ver todas las fotos" aria-label="Ver todas las fotos"
            className="cursor-pointer w-full md:w-36 h-56 md:h-36 bg-linear-to-br from-green-50 to-emerald-100 rounded-xl overflow-hidden shrink-0 flex items-center justify-center border border-gray-100">
            {animal.fotoUrl ? (
              <img src={animal.fotoUrl} alt={animal.nombre} className="w-full h-full object-contain" onError={e => { e.target.style.display = 'none'; }} />
            ) : (
              <User className="w-14 h-14 text-gray-300" />
            )}
          </button>

          {/* Datos principales */}
          <div className="flex-1 min-w-0">
            <div className="flex flex-wrap items-start justify-between gap-3 mb-3">
              <div className="min-w-0">
                <h1 className="text-2xl font-bold text-gray-800">{nombreValido(animal.nombre) || <span className="font-mono"><span className="text-sm font-sans font-medium text-gray-400 uppercase tracking-wide mr-2">Chapeta</span>{chapetaPrincipal(animal)}</span>}</h1>
                <div className="flex flex-wrap gap-1.5 mt-1">
                  {animal.chapetaNueva && (
                    <span className="text-xs font-mono bg-green-50 text-green-700 border border-green-100 px-2 py-0.5 rounded">Nueva: {animal.chapetaNueva}</span>
                  )}
                  {animal.chapetaVieja && (
                    <span className="text-xs font-mono bg-amber-50 text-amber-700 border border-amber-100 px-2 py-0.5 rounded">Vieja: {animal.chapetaVieja}</span>
                  )}
                  {!animal.chapetaNueva && !animal.chapetaVieja && (
                    <span className="text-sm font-mono text-gray-500">{animal.codigo || animal.codigoIdentificacion}</span>
                  )}
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <span className={`text-xs font-bold px-2.5 py-1 rounded-full ${animal.sexo === 'macho' ? 'bg-blue-100 text-blue-700' : 'bg-pink-100 text-pink-700'}`}>
                  {animal.sexo === 'macho' ? '♂ Macho' : '♀ Hembra'}
                </span>
                <span className={`text-xs font-bold px-2.5 py-1 rounded-full capitalize ${
                  animal.estado === 'activo'     ? 'bg-emerald-100 text-emerald-700' :
                  animal.estado === 'vendido'    ? 'bg-blue-100 text-blue-700' :
                  animal.estado === 'donado'     ? 'bg-purple-100 text-purple-700' :
                  animal.estado === 'descartado' ? 'bg-amber-100 text-amber-700' :
                  'bg-gray-200 text-gray-700'
                }`}>
                  {animal.estado || 'activo'}
                </span>
                {ESTADOS_PRODUCTIVOS[animal.estadoProductivo] && (
                  <span className={`text-xs font-bold px-2.5 py-1 rounded-full ${ESTADOS_PRODUCTIVOS[animal.estadoProductivo].clase}`}>
                    {ESTADOS_PRODUCTIVOS[animal.estadoProductivo].texto}
                  </span>
                )}
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              {[
                { icon: <Tag className="w-3.5 h-3.5" />, label: 'Raza', value: animal.nombreRaza || animal.raza || '—' },
                { icon: <Calendar className="w-3.5 h-3.5" />, label: 'Edad', value: calcEdad(animal.fechaNacimiento) },
                { icon: <Weight className="w-3.5 h-3.5" />, label: 'Peso nac.', value: animal.pesoNacimiento ? `${animal.pesoNacimiento} kg` : '—' },
                { icon: <Weight className="w-3.5 h-3.5" />, label: 'Peso actual', value: animal.pesoActual ? `${animal.pesoActual} kg` : '—' },
                { icon: <Tag className="w-3.5 h-3.5" />, label: 'Propósito', value: animal.proposito || '—' },
                animal.colorPelaje && { icon: <Tag className="w-3.5 h-3.5" />, label: 'Color', value: animal.colorPelaje },
                animal.fechaIngreso && { icon: <Calendar className="w-3.5 h-3.5" />, label: 'Ingreso', value: animal.fechaIngreso.split('-').reverse().join('/') },
                animal.codigoPadre && { icon: <GitBranch className="w-3.5 h-3.5" />, label: 'Padre', value: animal.codigoPadre },
                animal.codigoMadre && { icon: <GitBranch className="w-3.5 h-3.5" />, label: 'Madre', value: animal.codigoMadre },
                { icon: <Tag className="w-3.5 h-3.5" />, label: 'Corral', value: animal.nombreCorral ? `${animal.nombreCorral}${animal.loteCorral ? ` · ${animal.loteCorral}` : ''}` : '—' },
              ].filter(Boolean).map(({ icon, label, value }) => (
                <div key={label} className="bg-gray-50 rounded-xl p-3 border border-gray-100">
                  <div className="flex items-center gap-1.5 text-gray-400 mb-1">{icon}<span className="text-xs">{label}</span></div>
                  <p className="text-sm font-semibold text-gray-800">{value}</p>
                </div>
              ))}
            </div>
          </div>

          {/* Botones de acción */}
          <div className="flex md:flex-col gap-2 shrink-0">
            <button onClick={volver}
              className="flex items-center gap-1.5 px-4 py-2 border border-gray-200 text-gray-600 text-sm font-medium rounded-xl hover:bg-gray-50 transition-colors">
              <ChevronLeft className="w-4 h-4" /> Volver
            </button>
            <button onClick={() => navigate(`/animales?editar=${id}`, { state: { desdeFicha: true } })}
              className="flex items-center gap-1.5 px-4 py-2 bg-green-700 text-white text-sm font-medium rounded-xl hover:bg-green-800 transition-colors">
              <Edit2 className="w-4 h-4" /> Editar
            </button>
          </div>
        </div>

        {animal.estado && animal.estado !== 'activo' && animal.motivoEstado && (
          <div className="px-6 pb-2">
            <div className="bg-gray-50 border border-gray-200 rounded-xl px-4 py-2.5 text-sm text-gray-700">
              <span className="font-semibold text-gray-600">
                {animal.estado === 'muerto' ? 'Motivo de muerte: ' : 'Motivo / detalle del estado: '}
              </span>{animal.motivoEstado}
            </div>
          </div>
        )}

        {animal.observaciones && (
          <div className="px-6 pb-4">
            <div className="bg-amber-50 border border-amber-100 rounded-xl px-4 py-2.5 text-sm text-amber-800">
              <span className="font-semibold text-amber-700">Observaciones: </span>{animal.observaciones}
            </div>
          </div>
        )}
      </div>

      {/* ── Fotos de la cabra en carrusel ── */}
      <div id="fotos-cabra" className="bg-white rounded-2xl shadow-sm border border-gray-100 p-5 sm:p-6 mb-5">
        <h2 className="text-xl font-bold text-gray-800 mb-3 flex items-center gap-2">Fotos de {animal.sexo === 'macho' ? 'el macho' : 'la cabra'}</h2>
        <GaleriaAnimal idAnimal={animal.id} sexo={animal.sexo}
          onCambio={(lista) => setAnimal((a) => ({ ...a, fotoUrl: lista.find((f) => f.principal)?.url || null }))} />
      </div>

      {/* ── Pestañas ── */}
      <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
        {/* Barra de pestañas */}
        <div className="border-b border-gray-100 overflow-x-auto">
          <div className="flex min-w-max px-2">
            {TABS.map(tab => (
              <TabBtn key={tab.id} activo={tabActivo === tab.id}
                onClick={() => setTabActivo(tab.id)}
                color={tab.color} icono={tab.icono} label={tab.label} />
            ))}
          </div>
        </div>

        {/* Contenido del panel activo */}
        <div className="p-4 sm:p-6">
          {tabActivo === 'produccion'   && <TabProduccion   animal={animal} />}
          {tabActivo === 'salud'        && <TabSalud        animal={animal} />}
          {tabActivo === 'pesaje'       && <TabPesaje       animal={animal} onActualizado={refrescar} />}
          {tabActivo === 'reproduccion' && <TabReproduccion animal={animal} />}
          {tabActivo === 'famacha'      && <TabFamacha      animal={animal} />}
          {tabActivo === 'genealogia'   && <TabGenealogia   animal={animal} onActualizado={refrescar} />}
        </div>
      </div>
    </div>
  );
};

export default ExpedienteAnimal;
