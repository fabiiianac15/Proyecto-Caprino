import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../contextos/AuthContext';
import { notificacionesAPI } from '../servicios/caprino-api';
import { sinLeer, resumirAlertas } from '../utilidades/alertas';
import {
  Users, Heart, Syringe, Milk, Weight,
  GitBranch, FileText, Bell, ArrowRight, Mountain, ShieldCheck, Ruler, CheckCircle
} from 'lucide-react';

// El orden es el de los grupos del inicio; el menú Módulos de la barra usa esta misma lista.
export const MODULOS = [
  { id: 'animales',       grupo: 'Mi rebaño',               titulo: 'Mis Cabras',           descripcion: 'Registro completo de tu rebaño. Administra información de cada animal, su identificación y características.',            ruta: '/animales',             Icono: Users,       color: 'bg-emerald-500', fondo: 'from-emerald-50 to-green-100',  texto: 'text-emerald-700', imagen: '/img/ModuloCabras.svg' },
  { id: 'corrales',       grupo: 'Mi rebaño',               titulo: 'Corrales y Lotes',     descripcion: 'Distribución del rebaño por corral y lote. Controla la capacidad, las etapas y el peso de los animales.',              ruta: '/corrales',             Icono: Mountain,    color: 'bg-lime-600',    fondo: 'from-lime-50 to-emerald-100',   texto: 'text-lime-700',    imagen: '/img/ModuloCorrales.svg' },
  { id: 'genealogia',     grupo: 'Mi rebaño',               titulo: 'Genealogía',           descripcion: 'Árbol genealógico completo de cada animal. Previene consanguinidad y mejora la genética del rebaño con trazabilidad.', ruta: '/genealogia',           Icono: GitBranch,   color: 'bg-teal-500',    fondo: 'from-teal-50 to-cyan-100',      texto: 'text-teal-700',    imagen: '/img/ModuloGenealogia.svg' },
  { id: 'salud',          grupo: 'Salud y reproducción',    titulo: 'Salud y Vacunas',      descripcion: 'Calendario de vacunación, desparasitaciones y tratamientos médicos. Mantén al día la salud de tu rebaño.',             ruta: '/salud',                Icono: Syringe,     color: 'bg-blue-500',    fondo: 'from-blue-50 to-cyan-100',      texto: 'text-blue-700',    imagen: '/img/ModuloVacunas.svg' },
  { id: 'reproduccion',   grupo: 'Salud y reproducción',    titulo: 'Reproducción',         descripcion: 'Control de montas, diagnósticos de gestación y seguimiento de partos. Programa los ciclos reproductivos del rebaño.',  ruta: '/reproduccion',         Icono: Heart,       color: 'bg-pink-500',    fondo: 'from-pink-50 to-rose-100',      texto: 'text-pink-700',    imagen: '/img/ModuloReproduccion.svg' },
  { id: 'bienestar',      grupo: 'Salud y reproducción',    titulo: 'Bienestar Animal',     descripcion: 'Evaluación del hato según la metodología MEBA del ICA. Califica y conoce qué falta para el nivel Excelente.',          ruta: '/bienestar',            Icono: ShieldCheck, color: 'bg-green-600',   fondo: 'from-green-50 to-emerald-100',  texto: 'text-green-700',   imagen: '/img/ModuloBienestar.svg' },
  { id: 'produccion',     grupo: 'Producción y evaluación', titulo: 'Producción de Leche',  descripcion: 'Registro diario de litros producidos por cada cabra. Analiza tendencias y optimiza la producción del rebaño.',         ruta: '/produccion',           Icono: Milk,        color: 'bg-amber-500',   fondo: 'from-amber-50 to-yellow-100',   texto: 'text-amber-700',   imagen: '/img/ModuloLeche.svg' },
  { id: 'peso',           grupo: 'Producción y evaluación', titulo: 'Control de Peso',      descripcion: 'Seguimiento periódico del peso de cada animal. Monitorea el crecimiento y estado nutricional del rebaño.',             ruta: '/peso',                 Icono: Weight,      color: 'bg-violet-500',  fondo: 'from-violet-50 to-purple-100',  texto: 'text-violet-700',  imagen: '/img/ModuloPeso.svg' },
  { id: 'clasificacion',  grupo: 'Producción y evaluación', titulo: 'Clasificación Lineal', descripcion: 'Evaluación morfológica (método ADGA): apariencia, estructura, sistema mamario y patas, con fotos de evidencia.',       ruta: '/clasificacion-lineal', Icono: Ruler,       color: 'bg-rose-500',    fondo: 'from-rose-50 to-pink-100',      texto: 'text-rose-700',    imagen: '/img/ModuloClasificacion.svg' },
  { id: 'reportes',       titulo: 'Reportes',               descripcion: 'Genera informes detallados con estadísticas completas. Exporta todos los registros con fecha, hora y responsable.', ruta: '/reportes',       Icono: FileText, color: 'bg-indigo-500', fondo: 'from-indigo-50 to-blue-100',  texto: 'text-indigo-700', imagen: '/img/ModuloReportes.svg' },
  { id: 'notificaciones', titulo: 'Alertas',                descripcion: 'Recordatorios de vacunas pendientes, partos próximos y eventos importantes del rebaño en tiempo real.',             ruta: '/notificaciones', Icono: Bell,     color: 'bg-orange-500', fondo: 'from-orange-50 to-amber-100', texto: 'text-orange-700', imagen: '/img/ModuloAlertas.svg' },
];

const GRUPOS = [...new Set(MODULOS.map((m) => m.grupo).filter(Boolean))];
const REPORTES = MODULOS.find((m) => m.id === 'reportes');

const TARJETA = 'group bg-white shadow-sm overflow-hidden hover:shadow-lg hover:-translate-y-0.5 transition-all duration-200';

const Abrir = ({ m, className = '' }) => (
  <span className={`items-center gap-1 text-sm font-semibold whitespace-nowrap ${m.texto} ${className}`}>
    <span className="sr-only sm:not-sr-only">Abrir</span>
    <ArrowRight className="w-4 h-4 group-hover:translate-x-0.5 transition-transform" />
  </span>
);

const Ilustracion = ({ m, className }) => (
  <img
    src={m.imagen}
    alt=""
    onError={(e) => { e.currentTarget.style.visibility = 'hidden'; }}
    className={`object-contain group-hover:scale-[1.04] transition-transform duration-300 ${className}`}
  />
);

/* En el teléfono cada grupo es una sola fila de tres: dibujo y nombre.
   La descripción aparece cuando hay ancho para leerla. */
const TarjetaModulo = ({ m }) => (
  <Link to={m.ruta} className={`${TARJETA} flex flex-col rounded-xl md:rounded-2xl`}>
    <div className={`bg-gradient-to-br ${m.fondo} flex items-center justify-center p-1.5`}>
      <Ilustracion m={m} className="w-full h-[68px] sm:h-28" />
    </div>
    <div className="flex-1 flex flex-col items-center justify-center text-center px-1 py-2 md:items-start md:justify-start md:text-left md:px-4 lg:px-5 md:py-3.5">
      <h3 className="text-[min(0.8rem,3.6vw)] leading-tight sm:text-base md:text-lg font-bold text-gray-900 tracking-tight">{m.titulo}</h3>
      <p className="hidden md:block text-sm text-gray-500 leading-normal mt-1 mb-2">{m.descripcion}</p>
      <Abrir m={m} className="hidden md:inline-flex mt-auto" />
    </div>
  </Link>
);

const plural = (n, uno, varios) => `${n} ${n === 1 ? uno : varios}`;

/* Franja de alertas: cuenta las que no se han leído, igual que la barra superior. */
const FranjaAlertas = () => {
  const [estado, setEstado] = useState({ cargando: true });

  useEffect(() => {
    let vivo = true;
    notificacionesAPI.getAll()
      .then((r) => { if (vivo) setEstado({ resumen: resumirAlertas(sinLeer(r.data)) }); })
      .catch(() => { if (vivo) setEstado({ error: true }); });
    return () => { vivo = false; };
  }, []);

  const { cargando, error, resumen } = estado;
  const hay = resumen?.total > 0;
  const datos = hay ? [
    resumen.vacunas > 0 && plural(resumen.vacunas, 'vacuna pendiente', 'vacunas pendientes'),
    resumen.partos > 0 && plural(resumen.partos, 'parto próximo', 'partos próximos'),
    resumen.semana > 0 && plural(resumen.semana, 'evento esta semana', 'eventos esta semana'),
  ].filter(Boolean) : [];

  return (
    <Link
      to="/notificaciones"
      className={`group flex items-center gap-3 sm:gap-4 rounded-2xl border px-3 sm:px-4 py-3 mb-5 transition-colors
                  ${hay ? 'bg-orange-50 border-orange-200 hover:bg-orange-100/70' : 'bg-white border-gray-200 hover:bg-gray-50'}`}
    >
      <span className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${hay ? 'bg-orange-700' : 'bg-green-600'}`}>
        {resumen && !hay ? <CheckCircle className="w-5 h-5 text-white" /> : <Bell className="w-5 h-5 text-white" />}
      </span>
      <span className="flex-1 min-w-0" aria-live="polite">
        <span className={`block text-[15px] font-bold ${hay ? 'text-orange-900' : 'text-gray-900'}`}>Alertas del rebaño</span>
        {hay ? (
          <span className="flex flex-wrap gap-1.5 mt-1">
            {datos.map((d) => (
              <span key={d} className="bg-white border border-orange-200 text-orange-900 text-xs font-semibold rounded-full px-2.5 py-0.5 whitespace-nowrap">{d}</span>
            ))}
          </span>
        ) : (
          <span className="block text-sm text-gray-500">
            {cargando ? 'Revisando…' : error ? 'No se pudieron revisar las alertas.' : 'Todo al día: no hay alertas sin leer.'}
          </span>
        )}
      </span>
      <span className={`inline-flex items-center justify-center gap-1.5 h-9 w-9 sm:w-auto sm:px-4 rounded-full text-sm font-semibold whitespace-nowrap shrink-0
                        ${hay ? 'bg-orange-700 text-white' : 'bg-gray-100 text-gray-800'}`}>
        <span className="sr-only sm:not-sr-only">Ver alertas</span>
        <ArrowRight className="w-4 h-4 group-hover:translate-x-0.5 transition-transform" />
      </span>
    </Link>
  );
};

const Dashboard = () => {
  const { usuario } = useAuth();

  const hora   = new Date().getHours();
  const saludo = hora < 12 ? 'Buenos días' : hora < 19 ? 'Buenas tardes' : 'Buenas noches';
  const nombre = (usuario?.nombre || usuario?.nombre_completo || 'Usuario').split(' ')[0];

  return (
    <div className="px-4 sm:px-6 lg:px-8 pt-3 sm:pt-5">
      <div className="max-w-6xl mx-auto">

        <header className="mb-4">
          <h1 className="text-2xl sm:text-3xl leading-tight font-bold text-gray-900 tracking-tight">
            {saludo}, <span className="text-green-700">{nombre}</span>
          </h1>
          <p className="text-gray-500 text-[15px] mt-0.5">¿Qué quieres hacer hoy?</p>
        </header>

        <FranjaAlertas />

        {GRUPOS.map((grupo) => (
          <section key={grupo} aria-label={grupo} className="mb-5 md:mb-6">
            <h2 className="flex items-center gap-3 text-base md:text-lg font-bold text-gray-900 tracking-tight mb-2.5">
              {grupo}
              <span className="flex-1 h-px bg-gray-300/70" aria-hidden="true" />
            </h2>
            <div className="grid grid-cols-3 gap-2 sm:gap-3 lg:gap-4">
              {MODULOS.filter((m) => m.grupo === grupo).map((m) => <TarjetaModulo key={m.id} m={m} />)}
            </div>
          </section>
        ))}

        {/* Reportes: reúne lo de todos los módulos, por eso va aparte y a lo ancho */}
        <Link to={REPORTES.ruta} className={`${TARJETA} flex items-stretch rounded-xl md:rounded-2xl`}>
          <div className={`bg-gradient-to-br ${REPORTES.fondo} w-28 sm:w-48 lg:w-64 shrink-0 flex items-center justify-center p-1.5`}>
            <Ilustracion m={REPORTES} className="w-full h-16 sm:h-20" />
          </div>
          <div className="flex-1 min-w-0 flex items-center gap-4 px-4 md:px-5 py-3">
            <div className="flex-1 min-w-0">
              <h2 className="text-base md:text-lg font-bold text-gray-900 tracking-tight">{REPORTES.titulo}</h2>
              <p className="hidden sm:block text-sm text-gray-500 leading-relaxed mt-0.5">{REPORTES.descripcion}</p>
            </div>
            <Abrir m={REPORTES} className="inline-flex" />
          </div>
        </Link>

        <p className="text-center text-gray-400 text-xs mt-8">Capriva · UFPSO</p>
      </div>
    </div>
  );
};

export default Dashboard;
