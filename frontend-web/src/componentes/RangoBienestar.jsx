import React from 'react';
import { Info } from 'lucide-react';

const TRAMOS = [['BAJO', 0, 50, 'bg-red-100'], ['MEDIO', 50, 75, 'bg-amber-100'], ['ALTO', 75, 100, 'bg-emerald-100']];
const num = (x) => String(Math.round(x * 10) / 10).replace('.', ',');

/** Puntaje posible de una evaluación a medias: un borrador no tiene clasificación todavía. */
const RangoBienestar = ({ rango, compacto = false }) => {
  if (!rango?.sinCalificar) return null;
  const { minimo, maximo, sinCalificar, clasificacionMin: a, clasificacionMax: b } = rango;
  const texto = a === b ? `Quedará en ${a}` : `Puede quedar entre ${a} y ${b}`;
  if (compacto) return <span className="text-base font-semibold text-gray-700">Entre {num(minimo)} y {num(maximo)} %</span>;
  return (
    <div>
      <p className="text-4xl font-bold text-gray-800">{num(minimo)} a {num(maximo)}<span className="text-2xl text-gray-400"> %</span></p>
      <p className="text-base font-semibold text-gray-700 mt-1">{texto}</p>
      <div className="relative mt-4 mb-1" role="img" aria-label={`${texto}: de ${num(minimo)} a ${num(maximo)} por ciento`}>
        <div className="flex h-6 rounded-lg overflow-hidden">
          {TRAMOS.map(([t, d, h, c]) => <div key={t} className={`${c} text-xs font-semibold text-gray-600 flex items-center justify-center`} style={{ width: `${h - d}%` }}>{t}</div>)}
        </div>
        <div className="absolute -top-1 h-8 rounded-lg border-[3px] border-gray-800" style={{ left: `${minimo}%`, width: `${Math.max(1, maximo - minimo)}%` }} />
      </div>
      <p className="text-base text-gray-600 mt-3 flex items-start gap-1.5"><Info className="w-5 h-5 shrink-0 mt-0.5" />
        Falta calificar {sinCalificar} indicador{sinCalificar === 1 ? '' : 'es'}. El menor valor supone 0 en todo lo pendiente y el mayor, 100. La clasificación sale al terminar.
      </p>
    </div>
  );
};

export default RangoBienestar;
