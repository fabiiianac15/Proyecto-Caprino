import { useEffect, useState, useCallback } from 'react';
import { UserCog, UserPlus, KeyRound, X, Eye, EyeOff, Search } from 'lucide-react';
import api from '../servicios/api';
import { useAuth } from '../contextos/AuthContext';
import ToastNotificacion, { useToast } from './ToastNotificacion';

/**
 * Cuentas de usuario. El registro público está cerrado: aquí el administrador
 * crea las cuentas, cambia el rol, las desactiva o asigna una contraseña nueva.
 */
const ROLES = [
  { value: 'tecnico',       label: 'Pasante' },
  { value: 'zootecnista',   label: 'Zootecnista' },
  { value: 'veterinario',   label: 'Veterinario' },
  { value: 'administrador', label: 'Administrador de granja' },
];
const ETIQUETA_ROL = Object.fromEntries(ROLES.map(r => [r.value, r.label]));
const COLOR_ROL = {
  administrador: 'bg-purple-50 text-purple-700',
  zootecnista:   'bg-teal-50 text-teal-700',
  veterinario:   'bg-blue-50 text-blue-700',
  tecnico:       'bg-gray-100 text-gray-700',
};

const INPUT = 'w-full h-11 px-3 border border-gray-300 rounded-lg bg-white text-[15px] focus:outline-hidden focus:ring-2 focus:ring-green-500';
const VACIO = { nombre: '', email: '', rol: 'tecnico', password: '' };

const mensaje = (e, porDefecto) => e?.response?.data?.error || porDefecto;

const fecha = (iso) => {
  if (!iso) return 'Nunca';
  return new Date(iso).toLocaleString('es-CO', { day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit' });
};

export default function ModuloUsuarios() {
  const { usuario } = useAuth();
  const { toasts, agregar: toast, quitar } = useToast();
  const [usuarios, setUsuarios] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [busqueda, setBusqueda] = useState('');
  const [hoja, setHoja] = useState(null); // { modo: 'crear' | 'editar' | 'clave', datos }

  const cargar = useCallback(async () => {
    try {
      const { data } = await api.get('/usuarios');
      setUsuarios(data);
    } catch (e) {
      toast('error', 'No se pudieron cargar los usuarios', mensaje(e, 'Revisa tu conexión e inténtalo de nuevo.'));
    } finally {
      setCargando(false);
    }
  }, [toast]);

  useEffect(() => { cargar(); }, [cargar]);

  const texto = busqueda.trim().toLowerCase();
  const visibles = usuarios.filter(u => !texto || u.nombre.toLowerCase().includes(texto) || u.email.toLowerCase().includes(texto));
  const activos = usuarios.filter(u => u.estado === 'activo').length;

  const cambiarEstado = async (u) => {
    const estado = u.estado === 'activo' ? 'inactivo' : 'activo';
    try {
      await api.put(`/usuarios/${u.id}`, { estado });
      toast('success', estado === 'activo' ? 'Cuenta activada' : 'Cuenta desactivada',
        estado === 'activo' ? `${u.nombre} ya puede entrar.` : `${u.nombre} ya no podrá iniciar sesión.`);
      cargar();
    } catch (e) {
      toast('error', 'No se pudo cambiar el estado', mensaje(e, 'Inténtalo de nuevo.'));
    }
  };

  return (
    <div className="max-w-5xl mx-auto px-4 py-6">
      <ToastNotificacion toasts={toasts} onClose={quitar} />

      <div className="flex flex-wrap items-end justify-between gap-3 mb-5">
        <div className="flex items-center gap-3">
          <span className="w-11 h-11 rounded-xl bg-purple-600 flex items-center justify-center">
            <UserCog className="w-6 h-6 text-white" aria-hidden="true" />
          </span>
          <div>
            <h1 className="text-2xl font-bold text-gray-900">Usuarios</h1>
            <p className="text-sm text-gray-600">{activos} cuentas activas de {usuarios.length}</p>
          </div>
        </div>
        <button onClick={() => setHoja({ modo: 'crear', datos: VACIO })} className="btn-primary flex items-center gap-2 h-11 bg-green-700 hover:bg-green-800">
          <UserPlus className="w-4 h-4" aria-hidden="true" /> Crear cuenta
        </button>
      </div>

      <div className="relative mb-4">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-500" aria-hidden="true" />
        <input
          type="search" value={busqueda} onChange={e => setBusqueda(e.target.value)}
          placeholder="Buscar por nombre o correo" aria-label="Buscar usuarios"
          className={`${INPUT} pl-9`}
        />
      </div>

      <div className="card p-0 overflow-hidden">
        {cargando ? (
          <p className="p-6 text-gray-600">Cargando usuarios…</p>
        ) : visibles.length === 0 ? (
          <p className="p-6 text-gray-600">No hay usuarios que coincidan.</p>
        ) : (
          <ul className="divide-y divide-gray-100">
            {visibles.map(u => {
              const soyYo = u.id === usuario?.id;
              return (
                <li key={u.id} className={`flex flex-wrap items-center gap-3 px-4 sm:px-5 py-4 ${u.estado !== 'activo' ? 'bg-gray-50' : ''}`}>
                  <div className="flex-1 min-w-48">
                    <p className={`font-semibold ${u.estado === 'activo' ? 'text-gray-900' : 'text-gray-500 line-through'}`}>
                      {u.nombre}{soyYo && <span className="ml-2 text-xs font-medium text-green-700">(tú)</span>}
                    </p>
                    <p className="text-sm text-gray-600 break-all">{u.email}</p>
                    <p className="text-xs text-gray-500 mt-0.5">Último acceso: {fecha(u.ultimo_acceso)}</p>
                  </div>
                  <span className={`px-2.5 py-1 rounded-full text-xs font-semibold ${COLOR_ROL[u.rol] || COLOR_ROL.tecnico}`}>
                    {ETIQUETA_ROL[u.rol] || u.rol}
                  </span>
                  {u.estado !== 'activo' && (
                    <span className="px-2.5 py-1 rounded-full text-xs font-semibold bg-red-50 text-red-700">Desactivada</span>
                  )}
                  <div className="flex items-center gap-1.5 w-full sm:w-auto">
                    <button onClick={() => setHoja({ modo: 'editar', datos: u })} className="btn-secondary h-10 text-sm">Editar</button>
                    <button onClick={() => setHoja({ modo: 'clave', datos: { ...u, password: '' } })} className="btn-secondary h-10 text-sm flex items-center gap-1.5">
                      <KeyRound className="w-4 h-4" aria-hidden="true" /> Contraseña
                    </button>
                    {!soyYo && (
                      <button onClick={() => cambiarEstado(u)}
                        className={`h-10 px-3 rounded-lg text-sm font-medium transition-colors ${u.estado === 'activo' ? 'text-red-700 hover:bg-red-50' : 'text-green-700 hover:bg-green-50'}`}>
                        {u.estado === 'activo' ? 'Desactivar' : 'Activar'}
                      </button>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      {hoja && (
        <HojaUsuario
          hoja={hoja}
          soyYo={hoja.datos.id === usuario?.id}
          onCerrar={() => setHoja(null)}
          onListo={(titulo, detalle) => { toast('success', titulo, detalle); setHoja(null); cargar(); }}
          onError={(titulo, detalle) => toast('error', titulo, detalle)}
        />
      )}
    </div>
  );
}

function HojaUsuario({ hoja, soyYo, onCerrar, onListo, onError }) {
  const { modo } = hoja;
  const [datos, setDatos] = useState(hoja.datos);
  const [verClave, setVerClave] = useState(false);
  const [guardando, setGuardando] = useState(false);
  const cambiar = (campo) => (e) => setDatos(d => ({ ...d, [campo]: e.target.value }));

  useEffect(() => {
    const alPresionar = (e) => e.key === 'Escape' && onCerrar();
    window.addEventListener('keydown', alPresionar);
    return () => window.removeEventListener('keydown', alPresionar);
  }, [onCerrar]);

  const titulo = modo === 'crear' ? 'Crear cuenta' : modo === 'editar' ? 'Editar cuenta' : 'Asignar contraseña nueva';

  const guardar = async (e) => {
    e.preventDefault();
    if ((modo === 'crear' || modo === 'clave') && datos.password.length < 8) {
      onError('Contraseña muy corta', 'Debe tener al menos 8 caracteres.');
      return;
    }
    setGuardando(true);
    try {
      if (modo === 'crear') {
        await api.post('/usuarios', datos);
        onListo('Cuenta creada', `Entrégale a ${datos.nombre} su correo y la contraseña que escribiste.`);
      } else if (modo === 'editar') {
        await api.put(`/usuarios/${datos.id}`, { nombre: datos.nombre, email: datos.email, rol: datos.rol });
        onListo('Cambios guardados', `La cuenta de ${datos.nombre} quedó actualizada.`);
      } else {
        await api.put(`/usuarios/${datos.id}/password`, { password: datos.password });
        onListo('Contraseña asignada', `Entrégale a ${datos.nombre} la contraseña nueva.`);
      }
    } catch (err) {
      onError('No se pudo guardar', mensaje(err, 'Inténtalo de nuevo.'));
    } finally {
      setGuardando(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/40 p-0 sm:p-4" onClick={onCerrar}>
      <form
        onSubmit={guardar} onClick={e => e.stopPropagation()}
        role="dialog" aria-modal="true" aria-labelledby="hoja-usuario-titulo"
        className="w-full sm:max-w-md bg-white rounded-t-3xl sm:rounded-3xl p-6 space-y-4 animate-emerger"
      >
        <div className="flex items-center justify-between">
          <h2 id="hoja-usuario-titulo" className="text-xl font-bold text-gray-900">{titulo}</h2>
          <button type="button" onClick={onCerrar} aria-label="Cerrar" className="w-9 h-9 flex items-center justify-center rounded-full hover:bg-gray-100 text-gray-600">
            <X className="w-5 h-5" />
          </button>
        </div>

        {modo === 'clave' ? (
          <p className="text-sm text-gray-600">Para <strong className="text-gray-900">{datos.nombre}</strong> ({datos.email}). La contraseña anterior deja de servir.</p>
        ) : (
          <>
            <div>
              <label htmlFor="u-nombre" className="block text-sm font-medium text-gray-700 mb-1.5">Nombre completo</label>
              <input id="u-nombre" required value={datos.nombre} onChange={cambiar('nombre')} className={INPUT} autoComplete="off" />
            </div>
            <div>
              <label htmlFor="u-email" className="block text-sm font-medium text-gray-700 mb-1.5">Correo</label>
              <input id="u-email" type="email" required value={datos.email} onChange={cambiar('email')} className={INPUT} autoComplete="off" placeholder="nombre@ufpso.edu.co" />
            </div>
            <div>
              <label htmlFor="u-rol" className="block text-sm font-medium text-gray-700 mb-1.5">Rol</label>
              <select id="u-rol" value={datos.rol} onChange={cambiar('rol')} disabled={soyYo} className={INPUT}>
                {ROLES.map(r => <option key={r.value} value={r.value}>{r.label}</option>)}
              </select>
              {soyYo && <p className="text-xs text-gray-500 mt-1">No puedes cambiar tu propio rol.</p>}
            </div>
          </>
        )}

        {(modo === 'crear' || modo === 'clave') && (
          <div>
            <label htmlFor="u-clave" className="block text-sm font-medium text-gray-700 mb-1.5">
              {modo === 'crear' ? 'Contraseña inicial' : 'Contraseña nueva'}
            </label>
            <div className="relative">
              <input
                id="u-clave" type={verClave ? 'text' : 'password'} required minLength={8}
                value={datos.password} onChange={cambiar('password')} className={`${INPUT} pr-11`} autoComplete="new-password"
              />
              <button type="button" onClick={() => setVerClave(v => !v)} aria-label={verClave ? 'Ocultar contraseña' : 'Mostrar contraseña'}
                className="absolute right-1.5 top-1/2 -translate-y-1/2 w-8 h-8 flex items-center justify-center rounded-lg text-gray-500 hover:bg-gray-100">
                {verClave ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
            <p className="text-xs text-gray-500 mt-1">Mínimo 8 caracteres. Luego la persona puede cambiarla desde su perfil.</p>
          </div>
        )}

        <div className="flex gap-2 pt-2">
          <button type="button" onClick={onCerrar} className="btn-secondary flex-1 h-11">Cancelar</button>
          <button type="submit" disabled={guardando} className="btn-primary flex-1 h-11 bg-green-700 hover:bg-green-800">
            {guardando ? 'Guardando…' : 'Guardar'}
          </button>
        </div>
      </form>
    </div>
  );
}
