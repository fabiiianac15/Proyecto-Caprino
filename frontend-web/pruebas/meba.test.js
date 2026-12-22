// PU-WEB-01: reglas de la guía MEBA del ICA (v3.0, 2026), numerales 4.4 y 4.5
import { describe, expect, it, test } from 'vitest';
import { avisosDoc, clasificar, docVacio, muestraMinima, rangoPuntaje, repartirMuestra, sortearMuestra } from '../src/utilidades/meba';

describe('tamaño de muestra (Tabla 1)', () => {
  test.each([[0, 0], [1, 1], [10, 10], [11, 10], [50, 10], [51, 20], [100, 20], [101, 35], [500, 35], [501, 45], [1000, 45], [1001, 41], [2000, 80]])(
    '%i animales → %i', (n, m) => expect(muestraMinima(n)).toBe(m));
});

describe('reparto por grupo de edad', () => {
  it('es proporcional y suma la muestra', () => {
    expect(repartirMuestra({ CRIAS: 10, JOVENES: 20, ADULTOS: 70 }, 20)).toEqual({ CRIAS: 2, JOVENES: 4, ADULTOS: 14 });
  });
  it('ningún grupo con animales queda sin revisar y nunca pide más de los que hay', () => {
    for (let c = 0; c <= 12; c += 1) for (let j = 0; j <= 12; j += 1) for (let a = 0; a <= 120; a += 7) {
      const inv = { CRIAS: c, JOVENES: j, ADULTOS: a };
      const n = muestraMinima(c + j + a);
      const r = repartirMuestra(inv, n);
      expect(r.CRIAS + r.JOVENES + r.ADULTOS).toBe(n);
      Object.keys(inv).forEach((k) => {
        expect(r[k]).toBeLessThanOrEqual(inv[k]);
        if (inv[k] && n >= 3) expect(r[k]).toBeGreaterThan(0);
      });
    }
  });
  it('el sorteo no repite animales y respeta el grupo', () => {
    const animales = Array.from({ length: 30 }, (_, i) => ({ id: i, grupo: i < 10 ? 'CRIAS' : 'ADULTOS', meses: i < 10 ? 1 : 30 }));
    const s = sortearMuestra(animales, { CRIAS: 3, ADULTOS: 7 });
    expect(new Set(s).size).toBe(10);
    expect(s.filter((i) => i < 10)).toHaveLength(3);
  });
});

describe('clasificación del predio (Tabla 3)', () => {
  test.each([[90, true, true, 'EXCELENTE'], [95, true, false, 'ALTO'], [95, false, true, 'ALTO'], [89.99, true, true, 'ALTO'], [75, false, false, 'ALTO'], [74.99, true, true, 'MEDIO'], [50, true, true, 'MEDIO'], [49.99, true, true, 'BAJO']])(
    '%d con RSPP %s y ASI %s → %s', (t, r, a, n) => expect(clasificar(t, r, a)).toBe(n));
  it('avisa cuando un documento vigente ya venció', () => {
    const d = { ...docVacio(), estado: 'VIGENTE', vence: '2026-01-01', checks: ['DOC_VISTO'], numero: '1' };
    expect(avisosDoc('RSPP', d, '2026-12-01').join()).toMatch(/Vencido/);
  });
});

describe('rango de una evaluación incompleta', () => {
  const ind = (tipoMedida, puntaje, aplica = true) => ({ tipoMedida, puntaje, aplica });
  it('supone 0 y 100 en lo pendiente, igual que el backend', () => {
    const r = rangoPuntaje([ind('RECURSOS', 100), ind('RECURSOS', 55), ind('GESTION', 55), ind('ANIMAL', 0), ...Array(13).fill(ind('ANIMAL', null))], false, false);
    expect(r).toMatchObject({ sinCalificar: 13, clasificacionMin: 'BAJO', clasificacionMax: 'ALTO' });
    expect(r.minimo).toBeCloseTo(32.63, 1);
    expect(r.maximo).toBeCloseTo(83.7, 1);
  });
  it('con todo calificado, mínimo y máximo coinciden y lo que no aplica no cuenta', () => {
    const r = rangoPuntaje([ind('RECURSOS', 100), ind('ANIMAL', 55), ind('ANIMAL', null, false)], true, true);
    expect([r.sinCalificar, r.minimo]).toEqual([0, r.maximo]);
  });
});
