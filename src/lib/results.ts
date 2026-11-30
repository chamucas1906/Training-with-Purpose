import type { Assessment, TestResults } from '../types'

/** Resultados de um teste, com os testes de composição pré-preenchidos a partir da antropometria. */
export function resultsFor(a: Assessment, id: string): TestResults {
  const r = { ...(a.resultados[id] ?? {}) }
  const an = a.antropo
  const fill = (k: string, v: number | undefined) => { if ((r[k] === undefined || r[k] === '') && v != null) r[k] = v }
  if (id === 'peso') fill('peso', an.peso)
  if (id === 'imc') { fill('peso', an.peso); fill('altura', an.altura) }
  if (id === 'perimetros') { fill('cintura', an.cintura); fill('anca', an.anca); fill('braco', an.braco); fill('coxa', an.coxa) }
  if (id === 'bia') { fill('gordura', an.gordura); fill('muscular', an.massaMuscular) }
  return r
}

export const hasData = (a: Assessment, id: string) => Object.values(resultsFor(a, id)).some((v) => v !== '' && v != null)
