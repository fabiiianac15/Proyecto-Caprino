import React, { useState } from 'react';
import { Trash2 } from 'lucide-react';

/** Pregunta antes de borrar un registro. `eliminar` es la llamada a la API; si falla, el aviso queda en la ventana. */
const ConfirmarEliminar = ({ titulo = 'Eliminar registro', children, eliminar, onListo, onCerrar }) => {
  const [borrando, setBorrando] = useState(false);
  const [error, setError] = useState('');

  const confirmar = async () => {
    setBorrando(true);
    setError('');
    try {
      await eliminar();
    } catch (e) {
      setError(e.message || 'No se pudo eliminar. Intente de nuevo.');
      setBorrando(false);
      return;
    }
    onListo();
  };

  return (
    <div className="fixed inset-0 bg-black/40 backdrop-blur-sm z-[60] flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-label={titulo}>
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-sm p-6">
        <div className="flex items-center gap-3 mb-4">
          <div className="w-10 h-10 bg-red-100 rounded-xl flex items-center justify-center shrink-0"><Trash2 className="w-5 h-5 text-red-600" /></div>
          <div>
            <h3 className="font-bold text-gray-800">{titulo}</h3>
            <p className="text-sm text-gray-500">No se puede deshacer</p>
          </div>
        </div>
        <div className="text-sm text-gray-600 mb-5 space-y-2">{children}</div>
        {error && <p className="text-sm text-red-600 mb-4" role="alert">{error}</p>}
        <div className="flex gap-3">
          <button type="button" autoFocus onClick={onCerrar} disabled={borrando}
            className="flex-1 py-2.5 border border-gray-200 text-gray-600 text-sm font-semibold rounded-xl hover:bg-gray-50 transition-colors">
            Cancelar
          </button>
          <button type="button" onClick={confirmar} disabled={borrando}
            className="flex-1 py-2.5 bg-red-600 text-white text-sm font-semibold rounded-xl hover:bg-red-700 transition-colors disabled:opacity-50">
            {borrando ? 'Eliminando…' : 'Sí, eliminar'}
          </button>
        </div>
      </div>
    </div>
  );
};

export default ConfirmarEliminar;
