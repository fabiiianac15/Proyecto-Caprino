// PU-WEB-02: calificación de medidas contra la referencia de la raza
import { describe, expect, it, test } from 'vitest';
import { aNumero, anguloGrupa, calificarValor, calcularRasgos, deDeValor, etapaPorEdad, indexarReferencias, limitesRegla } from '../src/utilidades/morfometria';

const regla = { codigoRasgo: 'ESTATURA', calculo: 'ALZ_CRUZ', tipo: 'RAZA', sentido: 'MAYOR', k: 1 };
const refs = { ALZ_CRUZ: { media: 70, de: 4 } };

describe('calificación 1-2-3', () => {
  test.each([[65.9, 1], [66, 2], [70, 2], [74, 2], [74.1, 3]])('%d cm → %i', (v, c) =>
    expect(calificarValor(regla, v, limitesRegla(regla, refs))).toBe(c));
  it('invierte cuando menos es mejor', () => {
    expect(calificarValor({ ...regla, sentido: 'MENOR' }, 60, limitesRegla(regla, refs))).toBe(3);
  });
  it('no califica sin medida o sin referencia', () => {
    expect(calcularRasgos([regla], {}, refs)).toEqual({});
    expect(calcularRasgos([regla], { ALZ_CRUZ: 70 }, {})).toEqual({});
  });
  it('prefiere la referencia de la raza sobre la general', () => {
    expect(indexarReferencias([{ codigo: 'X', idRaza: 3, media: 1 }, { codigo: 'X', idRaza: null, media: 2 }]).X.media).toBe(1);
  });
});

test('acepta coma decimal', () => { expect(aNumero('72,5')).toBe(72.5); expect(aNumero('abc')).toBeNull(); });
test('ángulo de la grupa: arcoseno de la diferencia de alturas', () => {
  expect(anguloGrupa({ ALZ_GRUPA: 70, ALT_ISQUION: 60, LONG_GRUPA: 20 })).toBe(30);
  expect(anguloGrupa({ ALZ_GRUPA: 70 })).toBeNull();
});
test('desviación a partir del error estándar: EE × √n', () => {
  expect(deDeValor({ dispersion: 0.5, tipoDispersion: 'EE' }, 100)).toBe(5);
  expect(deDeValor({ dispersion: 0.5, tipoDispersion: 'EE' }, null)).toBeNull();
});
test.each([[0, 'NACIMIENTO'], [1, 'CRIA'], [6, 'CABRETON'], [12, 'JOVEN'], [24, 'ADULTO'], [90, 'ADULTO']])('%i meses → %s', (m, e) =>
  expect(etapaPorEdad(m).key).toBe(e));
