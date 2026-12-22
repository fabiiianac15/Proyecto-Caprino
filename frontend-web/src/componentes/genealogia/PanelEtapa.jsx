import React, { useState, useEffect } from 'react';
import { Ruler, RefreshCw, Loader2, CheckCircle2, AlertTriangle, ChevronDown } from 'lucide-react';
import { apiHelpers } from '../../servicios/api';
import { AYUDA_ETAPA } from './EtapaMedidas';

const pct = (v) => `${(v * 100).toFixed(1).replace('.', ',')} %`;

/** Filas: etapa real; columnas: etapa que dijo el modelo. El color va con el porcentaje de la fila. */
export const MatrizConfusion = ({ clases, matriz }) => (
  <div className="overflow-x-auto">
    <table className="border-separate border-spacing-1 text-center">
      <caption className="text-sm text-gray-600 mb-1 text-left">Cada fila es la etapa real y cada columna, la que dijo el modelo.</caption>
      <thead><tr><td />{clases.map((c) => <th key={c} scope="col" className="text-xs font-semibold text-gray-600 px-2 pb-1">Dijo {c}</th>)}</tr></thead>
      <tbody>
        {matriz.map((fila, i) => {
          const n = fila.reduce((a, b) => a + b, 0);
          return (
            <tr key={clases[i]}>
              <th scope="row" className="text-xs font-semibold text-gray-600 text-right pr-2 whitespace-nowrap">{clases[i]}<span className="block font-normal text-gray-500">{n} casos</span></th>
              {fila.map((v, j) => {
                const p = n ? v / n : 0;
                return (
                  <td key={clases[j]} className="w-24 h-16 rounded-lg" style={{ backgroundColor: `color-mix(in srgb, #1d5fb8 ${Math.round(p * 100)}%, #f1f6fd)`, color: p > 0.5 ? '#fff' : '#1f2937' }}>
                    <span className="block text-xl font-bold leading-tight">{v}</span><span className="text-xs">{pct(p)}</span>
                  </td>
                );
              })}
            </tr>
          );
        })}
      </tbody>
    </table>
  </div>
);

/** Estimador de etapa: qué tan bien acierta, dónde se equivoca y reentrenar. */
const PanelEtapa = () => {
  const [m, setM] = useState(null);
  const [abierto, setAbierto] = useState(false);
  const [entrenando, setEntrenando] = useState(false);
  const [mensaje, setMensaje] = useState(null);

  useEffect(() => { apiHelpers.get('/genealogia/etapa/modelo').then(setM).catch(() => {}); }, []);
  if (!m?.disponible) return null;   // PanelModelo ya avisa si el servicio está apagado

  const entrenar = async () => {
    setEntrenando(true); setMensaje(null);
    try {
      const r = await apiHelpers.post('/genealogia/etapa/entrenar');
      setM(r);
      setMensaje({ ok: true, texto: `Modelo reentrenado con ${r.metricas.n} evaluaciones de la granja.` });
    } catch (e) {
      setMensaje({ ok: false, texto: e?.response?.data?.error || 'No se pudo reentrenar el modelo.' });
    } finally {
      setEntrenando(false);
    }
  };

  const { metricas: k } = m;
  return (
    <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5">
      <div className="flex flex-col md:flex-row md:items-start gap-4">
        <div className="flex items-start gap-3 flex-1 min-w-0">
          <div className="w-10 h-10 rounded-xl bg-teal-100 flex items-center justify-center shrink-0"><Ruler className="w-5 h-5 text-teal-700" /></div>
          <div className="min-w-0">
            <p className="text-sm font-bold text-gray-800">Etapa de la cabra según sus medidas <span className="ml-1 text-xs font-semibold px-2 py-0.5 rounded-full bg-violet-100 text-violet-700">Experimental</span></p>
            <p className="text-xs text-gray-600 mt-0.5">Aprende de la clasificación lineal. Cuando falta la fecha de nacimiento, avisa si las medidas parecen de un animal que todavía no debe montarse. La edad siempre la confirma una persona.</p>
          </div>
        </div>
        <div className="grid grid-cols-3 gap-2 shrink-0 text-center">
          {[[`${k.aciertos} de ${k.n}`, 'aciertos'], [pct(k.exactitud_balanceada), 'promedio entre etapas'], [`${k.matriz[0][0]} de ${k.por_clase.Levante.n}`, 'de levante reconocidas']].map(([v, t]) => (
            <div key={t} className="bg-gray-50 rounded-xl px-3 py-2"><p className="text-lg font-black text-gray-800 whitespace-nowrap">{v}</p><p className="text-xs text-gray-500 leading-tight">{t}</p></div>
          ))}
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-3 mt-4 pt-3 border-t border-gray-100">
        <button onClick={() => setAbierto((x) => !x)} aria-expanded={abierto} className="text-sm font-semibold text-teal-700 flex items-center gap-1">
          <ChevronDown className={`w-4 h-4 transition-transform ${abierto ? 'rotate-180' : ''}`} /> {abierto ? 'Ocultar' : 'Ver'} la matriz de confusión
        </button>
        <button onClick={entrenar} disabled={entrenando} className="ml-auto px-4 py-2 text-xs font-semibold rounded-xl flex items-center gap-1.5 border border-gray-200 text-gray-600 hover:bg-gray-50 disabled:opacity-50">
          {entrenando ? <><Loader2 className="w-3.5 h-3.5 animate-spin" /> Entrenando…</> : <><RefreshCw className="w-3.5 h-3.5" /> Reentrenar con las medidas de la granja</>}
        </button>
      </div>
      {mensaje && <p className={`text-xs mt-2 flex items-center gap-1.5 ${mensaje.ok ? 'text-emerald-700' : 'text-red-600'}`}>{mensaje.ok ? <CheckCircle2 className="w-3.5 h-3.5" /> : <AlertTriangle className="w-3.5 h-3.5" />} {mensaje.texto}</p>}

      {abierto && (
        <div className="mt-4 grid lg:grid-cols-2 gap-6 items-start">
          <MatrizConfusion clases={k.clases} matriz={k.matriz} />
          <div className="text-sm text-gray-600 space-y-3">
            <table className="w-full text-left">
              <thead><tr className="text-xs text-gray-500 border-b border-gray-200"><th className="py-1.5">Etapa</th><th>Precisión</th><th>Sensibilidad</th><th>F1</th></tr></thead>
              <tbody>{k.clases.map((c) => (
                <tr key={c} className="border-b border-gray-100"><td className="py-1.5"><b className="text-gray-800">{c}</b> <span className="text-xs text-gray-500">{AYUDA_ETAPA[c]}</span></td>
                  <td>{pct(k.por_clase[c].precision)}</td><td>{pct(k.por_clase[c].sensibilidad)}</td><td>{pct(k.por_clase[c].f1)}</td></tr>))}</tbody>
            </table>
            <p>Exactitud: <b className="text-gray-800">{pct(k.exactitud)}</b>, con un margen de {pct(k.ic95[0])} a {pct(k.ic95[1])} (95 % de confianza).</p>
            <p>Se probó sacando un animal a la vez y prediciéndolo con los demás ({m.animales} animales). Son pocos y de una sola granja; el resultado puede cambiar al sumar medidas.</p>
            <p className="text-xs text-gray-500">Entrenado el {m.fecha} con {m.origen === 'granja' ? 'los registros actuales de la granja' : 'los datos del artículo'}.</p>
          </div>
        </div>
      )}
    </div>
  );
};

export default PanelEtapa;
