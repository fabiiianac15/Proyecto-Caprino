import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Mail, Lock, Eye, EyeOff, CheckCircle, AlertCircle,
} from 'lucide-react';
import { useAuth } from '../contextos/AuthContext';
import { validarEmail } from '../utilidades/validaciones';
import ToastNotificacion, { useToast } from './ToastNotificacion';

const INPUT_BASE = 'w-full h-11 px-4 border rounded-xl text-[15px] focus:outline-hidden focus:ring-4 transition-colors';
const INPUT_OK   = 'border-gray-200 bg-gray-50 focus:bg-white focus:ring-green-500/20 focus:border-green-500';
const INPUT_ERR  = 'border-red-300 bg-red-50 focus:ring-red-400/25 focus:border-red-400';

const LoginRegistro = () => {
  const navigate = useNavigate();
  const { iniciarSesion } = useAuth();
  const { toasts, agregar: toast, quitar } = useToast();

  const [loginForm, setLoginForm] = useState({ email: '', password: '', recordar: false });
  const [mostrarPassword, setMostrarPassword] = useState(false);
  const [errores, setErrores]   = useState({});
  const [cargando, setCargando] = useState(false);

  const cambioLogin    = (e) => { const { name, value, type, checked } = e.target; setLoginForm(p => ({ ...p, [name]: type === 'checkbox' ? checked : value })); setErrores(p => ({ ...p, [name]: null })); };

  /* ── Validaciones ── */
  const validarLogin = () => {
    const err = {};
    if (!validarEmail(loginForm.email).valido) err.email = 'Correo inválido';
    if (!loginForm.password) err.password = 'La contraseña es requerida';
    setErrores(err);
    if (Object.keys(err).length) {
      if (err.email && err.password) {
        toast('warning', 'Campos requeridos', 'Ingresa tu correo y contraseña para continuar.');
      } else if (err.email) {
        toast('warning', 'Correo inválido', 'Ingresa un correo electrónico válido.');
      } else {
        toast('warning', 'Contraseña requerida', 'Debes ingresar tu contraseña.');
      }
      return false;
    }
    return true;
  };

  /* ── Handlers ── */
  const manejarLogin = async (e) => {
    e.preventDefault();
    if (!validarLogin()) return;
    setCargando(true);
    const res = await iniciarSesion(loginForm.email, loginForm.password, loginForm.recordar);
    setCargando(false);
    if (res.success) {
      toast('success', '¡Bienvenido!', 'Sesión iniciada correctamente. Redirigiendo…', 2500);
      setTimeout(() => navigate('/'), 900);
    } else {
      const esCredenciales = /credencial|contraseña|password|incorrect|invalid|wrong/i.test(res.error ?? '');
      if (esCredenciales) {
        toast('error', 'Credenciales incorrectas',
          'El correo o la contraseña que ingresaste no son válidos.');
      } else {
        toast('error', 'Error al iniciar sesión', res.error ?? 'Ocurrió un error inesperado.');
      }
    }
  };

  const FEATURES = [
    'Cada cabra con su historia: salud, peso, leche y partos',
    'Genética e inteligencia artificial para elegir los mejores cruces',
    'Bienestar animal y clasificación lineal con fotos de evidencia',
    'Alertas y reportes para decidir a tiempo',
  ];

  return (
    <>
      {/* ── Toasts ── */}
      <ToastNotificacion toasts={toasts} onClose={quitar} />

      <div className="min-h-screen flex">
        {/* ── Panel izquierdo ── */}
        <div className="hidden lg:flex lg:w-5/12 xl:w-1/2 relative flex-col justify-between p-12 overflow-hidden">
          <div className="absolute inset-0">
            <img src="/img/AtrasCabra.webp" alt="" className="w-full h-full object-cover" />
            <div className="absolute inset-0 bg-linear-to-br from-green-900/90 via-green-800/80 to-green-700/70" />
          </div>

          <div className="relative z-10 flex items-center gap-3">
            <img src="/img/LogoCabra.webp" alt="" className="w-11 h-11 rounded-xl object-cover ring-1 ring-white/40" />
            <span className="text-white font-bold text-2xl tracking-tight">Capriva</span>
          </div>

          <div className="relative z-10 space-y-7">
            <div>
              <h1 className="text-[40px] xl:text-5xl font-bold text-white leading-[1.08] tracking-tight mb-4">
                Los datos de tu hato,<br />convertidos en decisiones
              </h1>
              <p className="text-green-50 text-lg leading-relaxed max-w-md">
                Una plataforma inteligente que transforma los datos de tu hato en decisiones productivas.
              </p>
            </div>

            <ul className="space-y-3">
              {FEATURES.map(f => (
                <li key={f} className="flex items-center gap-3">
                  <CheckCircle className="w-5 h-5 text-green-300 shrink-0" />
                  <span className="text-white text-[15px]">{f}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="relative z-10">
            <p className="text-green-100/80 text-xs">Capriva · UFPSO</p>
          </div>
        </div>

        {/* ── Panel derecho ── */}
        <main className="flex-1 flex items-center justify-center bg-gray-100 px-6 py-12">
          <div className="w-full max-w-md">

            {/* Logo móvil */}
            <div className="lg:hidden flex items-center gap-3 justify-center mb-8">
              <img src="/img/LogoCabra.webp" alt="" className="w-10 h-10 rounded-xl object-cover" />
              <span className="font-bold text-2xl text-gray-900 tracking-tight">Capriva</span>
            </div>

            <div className="bg-white rounded-3xl shadow-md p-8">

              <form onSubmit={manejarLogin} className="space-y-5">
                  <div>
                    <h2 className="text-[28px] font-bold text-gray-900 tracking-tight">Te damos la bienvenida</h2>
                    <p className="text-gray-500 text-[15px] mt-1">Entra con tu correo y contraseña.</p>
                  </div>

                  <Campo label="Correo institucional" htmlFor="login-email" error={errores.email}>
                    <div className="relative">
                      <Mail className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 w-4 h-4" />
                      <input
                        id="login-email" autoComplete="username" type="email" name="email" value={loginForm.email} onChange={cambioLogin}
                        placeholder="tu@ufpso.edu.co"
                        className={`${INPUT_BASE} pl-10 ${errores.email ? INPUT_ERR : INPUT_OK}`}
                      />
                    </div>
                  </Campo>

                  <Campo label="Contraseña" htmlFor="login-password" error={errores.password}>
                    <div className="relative">
                      <Lock className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 w-4 h-4" />
                      <input
                        id="login-password" autoComplete="current-password" type={mostrarPassword ? 'text' : 'password'} name="password" value={loginForm.password} onChange={cambioLogin}
                        placeholder="••••••••"
                        className={`${INPUT_BASE} pl-10 pr-10 ${errores.password ? INPUT_ERR : INPUT_OK}`}
                      />
                      <button
                        type="button" onClick={() => setMostrarPassword(v => !v)}
                        aria-label={mostrarPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'}
                        className="absolute right-1.5 top-1/2 -translate-y-1/2 w-8 h-8 flex items-center justify-center rounded-lg text-gray-400 hover:text-gray-700 hover:bg-gray-100"
                      >
                        {mostrarPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </Campo>

                  <div className="flex items-center text-sm">
                    <label className="flex items-center gap-2 text-gray-600 cursor-pointer">
                      <input
                        type="checkbox" name="recordar" checked={loginForm.recordar} onChange={cambioLogin}
                        className="w-4 h-4 rounded text-green-600 border-gray-300 focus:ring-green-500"
                      />
                      Recordarme
                    </label>
                  </div>

                  <button
                    type="submit" disabled={cargando}
                    className="w-full h-11 bg-green-700 hover:bg-green-800 disabled:opacity-50 text-white font-semibold rounded-xl transition-colors text-[15px] flex items-center justify-center gap-2"
                  >
                    {cargando && <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />}
                    {cargando ? 'Entrando…' : 'Iniciar sesión'}
                  </button>

                  <p className="text-sm text-gray-600 text-center">
                    ¿No tienes cuenta? Pídela al administrador de la granja.
                  </p>
                </form>
            </div>
          </div>
        </main>
      </div>
    </>
  );
};

function Campo({ label, htmlFor, error, children }) {
  return (
    <div>
      <label htmlFor={htmlFor} className="block text-sm font-medium text-gray-700 mb-1.5">{label}</label>
      {children}
      {error && (
        <p className="mt-1 text-xs text-red-600 flex items-center gap-1">
          <AlertCircle className="w-3 h-3" />{error}
        </p>
      )}
    </div>
  );
}

export default LoginRegistro;
