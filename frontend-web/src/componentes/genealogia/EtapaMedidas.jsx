import React, { useState, useEffect } from 'react';
import { Ruler, AlertTriangle, CheckCircle2 } from 'lucide-react';
import { apiHelpers } from '../../servicios/api';
import { edadTexto } from './comun';

const ORDEN = ['Levante', 'Transición', 'Adulta'];
export const AYUDA_ETAPA = { Levante: 'hasta 8 meses', Transición: 'alrededor de 12 meses', Adulta: 'desde 24 meses' };

/** Etapa que sugieren las medidas de la clasificación lineal, con la seguridad del modelo. */
export const TarjetaEtapa = ({ etapa: e, quien, className = '' }) => {
  if (!e) return null;
  const nombre = (c) => (quien === 'Macho' && c === 'Adulta' ? 'Adulto' : c);
  return (
    <div className={`rounded-xl border p-4 ${e.revisar ? 'border-amber-200 bg-amber-50/60' : 'border-gray-200 bg-white'} ${className}`}>
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-sm text-gray-600 flex items-center gap-1.5"><Ruler className="w-4 h-4 text-teal-600" /> {quien ? `${quien}: etapa según sus medidas` : 'Etapa según sus medidas'}</p>
          <p className="text-xl font-bold text-gray-800 mt-0.5">{nombre(e.etapa)} <span className="text-sm font-normal text-gray-500">({AYUDA_ETAPA[e.etapa]})</span></p>
        </div>
        <span className="text-xs font-semibold px-2 py-1 rounded-full bg-violet-100 text-violet-700 shrink-0">IA experimental</span>
      </div>
      <div className="mt-3 space-y-1.5">
        {ORDEN.map((c) => {
          const p = Math.round((e.probabilidades?.[c] ?? 0) * 100);
          return (
            <div key={c} className="flex items-center gap-2 text-sm text-gray-600">
              <span className="w-20 shrink-0">{nombre(c)}</span>
              <div className="flex-1 h-2 rounded-full bg-gray-100 overflow-hidden"><div className={`h-full rounded-full ${c === e.etapa ? 'bg-teal-600' : 'bg-gray-300'}`} style={{ width: `${p}%` }} /></div>
              <span className="w-10 text-right tabular-nums">{p} %</span>
            </div>
          );
        })}
      </div>
      <p className={`mt-3 text-sm flex items-start gap-1.5 ${e.revisar ? 'text-amber-800' : 'text-gray-600'}`}>
        {e.revisar ? <AlertTriangle className="w-4 h-4 mt-0.5 shrink-0" /> : <CheckCircle2 className="w-4 h-4 mt-0.5 shrink-0 text-emerald-600" />} {e.mensaje}
      </p>
      <p className="mt-1 text-xs text-gray-500">
        Medida el {e.fechaEvaluacion}.{e.fuenteEdad === 'anotada' && ` Edad aproximada hoy: ${edadTexto(Math.round(e.edadMeses))}, según lo anotado al medirla.`}
      </p>
    </div>
  );
};

/** Carga la etapa de un animal; si el servicio no responde, no estorba la pantalla. */
const EtapaMedidas = ({ idAnimal, idEvaluacion, className }) => {
  const ruta = `/genealogia/etapa/${idAnimal}${idEvaluacion ? `?evaluacion=${idEvaluacion}` : ''}`;
  const [carga, setCarga] = useState({ ruta: null, etapa: null });
  useEffect(() => {
    let vivo = true;
    apiHelpers.get(ruta).then((r) => { if (vivo) setCarga({ ruta, etapa: r?.etapa ?? null }); }).catch(() => {});
    return () => { vivo = false; };
  }, [ruta]);
  return <TarjetaEtapa etapa={carga.ruta === ruta ? carga.etapa : null} className={className} />;
};

export default EtapaMedidas;
