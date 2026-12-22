// PU-WEB-03: búsqueda y filtros de Mis Cabras, parentesco, alertas, validaciones y formatos
import { afterEach, beforeEach, describe, expect, it, test, vi } from 'vitest';
import { edadEnMeses, filtrar, FILTROS_VACIOS } from '../src/utilidades/filtros-cabras';
import { ancestros, descendientes, hermanosDe, mapaDe, parentescoPadres } from '../src/componentes/genealogia/parentesco';
import { resumirAlertas } from '../src/utilidades/alertas';
import { etiquetaAnimal, hoy, leerExtras, nombreValido, soloNumero } from '../src/utilidades/formateo';
import { validarFecha, validarPeso, validarProduccionLeche } from '../src/utilidades/validaciones';

const rebano = [
  { id: 1, sexo: 'macho', estado: 'activo', chapetaNueva: '001', nombre: 'Rayo', nombreRaza: 'Saanen', idRaza: 1 },
  { id: 2, sexo: 'hembra', estado: 'activo', chapetaNueva: '66 U', nombre: '.', estadoProductivo: 'seca', nombreRaza: 'Alpina', idRaza: 2 },
  { id: 3, sexo: 'hembra', estado: 'activo', chapetaVieja: '660', nombre: 'Ñata', estadoProductivo: 'prenada', idPadre: 1, idMadre: 2 },
  { id: 4, sexo: 'macho', estado: 'activo', chapetaNueva: '7', idPadre: 1, idMadre: 2 },
  { id: 5, sexo: 'hembra', estado: 'vendido', chapetaNueva: '8', idPadre: 1, estadoProductivo: 'seca' },
  { id: 6, sexo: 'hembra', estado: 'activo', chapetaNueva: '9', idPadre: 4, idMadre: 3 },
];
const ids = (f) => filtrar(rebano, { ...FILTROS_VACIOS, ...f }).lista.map((a) => a.id);

describe('Mis Cabras', () => {
  test.each([['66u', [2]], ['66-U', [2]], ['1', [1]], ['nata', [3]], ['ñata', [3]], ['alpina', [2]], ['zzz', []]])('buscar "%s"', (busqueda, esperado) =>
    expect(ids({ busqueda })).toEqual(esperado));
  it('dentro de un grupo suma y entre grupos exige todos', () => {
    expect(ids({ etapa: ['seca', 'prenada'] }).sort()).toEqual([2, 3]);
    expect(ids({ etapa: ['seca', 'prenada'], raza: ['2'] })).toEqual([2]);
  });
  it('por defecto solo muestra activas, y con estado vacío muestra todas', () => {
    expect(ids({})).toHaveLength(5);
    expect(ids({ estado: '' })).toHaveLength(6);
  });
  it('el número de cada opción es el que sale al tocarla', () => {
    const r = filtrar(rebano, FILTROS_VACIOS);
    r.grupos.forEach((g) => g.opciones.forEach((o) => expect(ids({ [g.id]: [o.v] })).toHaveLength(o.n)));
  });
  it('edad en meses cumplidos', () => {
    expect(edadEnMeses('2026-01-15', new Date(2026, 11, 14))).toBe(10);
    expect(edadEnMeses('2026-01-15', new Date(2026, 11, 15))).toBe(11);
  });
});

describe('parentesco', () => {
  const mapa = mapaDe(rebano);
  it('ancestros y descendientes', () => {
    expect([...ancestros(6, mapa)]).toEqual([[4, 1], [3, 1], [1, 2], [2, 2]]);
    expect([...descendientes(1, rebano)].sort()).toEqual([3, 4, 5, 6]);
  });
  it('hermanos completos y medios', () => {
    const h = hermanosDe(3, { id: 1 }, { id: 2 }, rebano);
    expect(h.map((x) => [x.animal.id, x.porPadre, x.porMadre])).toEqual([[4, true, true], [5, true, false]]);
  });
  test.each([[4, 3, /son hermanos/], [4, 5, /medio hermanos/], [1, 3, /hija del padre/], [4, 2, /hijo de la madre/], [1, 6, /desciende del padre/]])('padre %i × madre %i', (p, m, t) =>
    expect(parentescoPadres(p, m, mapa)).toMatch(t));
  it('sin parentesco no avisa', () => expect(parentescoPadres(1, 2, mapa)).toBeNull());
});

test('alertas de la semana: de hoy a 7 días', () => {
  const r = resumirAlertas([{ tipo: 'parto', fechaAlerta: '2026-12-11' }, { tipo: 'vacuna', fechaAlerta: '2026-12-18' }, { tipo: 'vencido', fechaAlerta: '2026-12-19' }, { tipo: 'vacuna', fechaAlerta: '2026-12-10' }], new Date(2026, 11, 11, 20));
  expect(r).toEqual({ total: 4, vacunas: 3, partos: 1, semana: 2 });
});

describe('formatos', () => {
  it('cabras sin nombre', () => { expect(nombreValido(' . ')).toBeNull(); expect(etiquetaAnimal('250', '-')).toBe('250'); });
  it('separa los datos guardados en observaciones', () => {
    const campos = [['tipo', 'Tipo: ', {}], ['hora', 'Hora: ', {}], ['litros', 'Litros: ', { valor: soloNumero }]];
    expect(leerExtras('Tipo: destete. Hora: 07:30. Litros: 2.5 L. Comió bien. Está sana.', campos))
      .toEqual({ tipo: 'destete', hora: '07:30', litros: '2.5', observaciones: 'Comió bien. Está sana.' });
  });
});

describe('a las 8 p. m. en Colombia (ya es mañana en UTC)', () => {
  beforeEach(() => { vi.useFakeTimers(); vi.setSystemTime(new Date(2026, 11, 11, 20)); });
  afterEach(() => vi.useRealTimers());
  it('hoy() da la fecha local', () => expect(hoy()).toBe('2026-12-11'));
  it('acepta la fecha de hoy y rechaza la de mañana', () => {
    expect(validarFecha('2026-12-11').valido).toBe(true);
    expect(validarFecha('2026-12-12').valido).toBe(false);
  });
});

describe('validaciones', () => {
  test.each([['', false], ['abc', false], [0, false], [0.5, true], [200, true], [200.1, false]])('peso %s → %s', (v, ok) => expect(validarPeso(v).valido).toBe(ok));
  test.each([[-1, false], [0.1, true], [15, true], [15.1, false]])('leche %d → %s', (v, ok) => expect(validarProduccionLeche(v).valido).toBe(ok));
});
