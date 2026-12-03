/*
 * Alertas leídas: se recuerdan en este navegador. Las usan la barra superior,
 * el inicio y la pantalla de Alertas, y las tres deben contar lo mismo.
 */
const CLAVE = 'notif_leidas_v1';

export const leerLeidas = () => {
  try { return new Set(JSON.parse(localStorage.getItem(CLAVE)) || []); } catch { return new Set(); }
};

export const guardarLeidas = (leidas) => {
  try { localStorage.setItem(CLAVE, JSON.stringify([...leidas])); } catch { /* sin espacio o bloqueado */ }
};

export const idNotif = (n) => `${n.tipo}|${n.codigoAnimal || ''}|${n.fechaAlerta || ''}|${n.titulo || ''}`;

export const sinLeer = (alertas) => {
  const leidas = leerLeidas();
  return (alertas || []).filter((n) => !leidas.has(idNotif(n)));
};

/** Cuentas de la franja del inicio. «Esta semana» va de hoy a los próximos 7 días. */
export const resumirAlertas = (alertas, ahora = new Date()) => {
  const hoy = new Date(ahora.getFullYear(), ahora.getMonth(), ahora.getDate());
  const limite = new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate() + 7);
  const enSemana = (n) => {
    if (!n.fechaAlerta) return false;
    const [a, m, d] = n.fechaAlerta.slice(0, 10).split('-').map(Number);
    const fecha = new Date(a, m - 1, d);
    return fecha >= hoy && fecha <= limite;
  };
  return {
    total: alertas.length,
    vacunas: alertas.filter((n) => n.tipo === 'vacuna' || n.tipo === 'vencido').length,
    partos: alertas.filter((n) => n.tipo === 'parto').length,
    semana: alertas.filter(enSemana).length,
  };
};
