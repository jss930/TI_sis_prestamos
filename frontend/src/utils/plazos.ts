import type { LugarUso, PerfilPrestatario, TipoItem } from '../types'

export const HORA = 60 * 60 * 1000
export function dentroDelHorarioDeRecogida(inicio: string | null, fin: string | null, ahora: number) {
  return !!inicio && !!fin && ahora >= Date.parse(inicio) && ahora < Date.parse(fin)
}
const cierresPorAnio = new Map<number, Set<string>>()
export function configurarCierres(anio: number, fechas: string[]) { cierresPorAnio.set(anio, new Set(fechas)) }

export function esDiaHabil(fecha: string) {
  const f = new Date(`${fecha}T12:00:00Z`)
  const y = f.getUTCFullYear()
  if (!Number.isFinite(f.getTime()) || [0,6].includes(f.getUTCDay())) return false
  const fijos = ['01-01','05-01','06-07','06-29','07-23','07-28','07-29','08-06','08-30','10-08','11-01','12-08','12-09','12-25']
  if (fijos.includes(fecha.slice(5)) || cierresPorAnio.get(y)?.has(fecha)) return false
  const a=y%19, b=Math.floor(y/100), c=y%100, d=Math.floor(b/4), e=b%4, ff=Math.floor((b+8)/25), g=Math.floor((b-ff+1)/3)
  const h=(19*a+b-d-g+15)%30, i=Math.floor(c/4), k=c%4, l=(32+2*e+2*i-h-k)%7
  const m=Math.floor((a+11*h+22*l)/451), n=h+l-7*m+114
  const pascua = new Date(Date.UTC(y, Math.floor(n/31)-1, n%31+1, 12))
  return ![3,2].some((dias) => fecha === new Date(pascua.getTime()-dias*24*HORA).toISOString().slice(0,10))
}

export function diasSugeridosRetraso(vencimiento: string, devolucion = new Date()) {
  return Math.min(7, Math.max(0, Math.ceil((devolucion.getTime()-Date.parse(vencimiento)-HORA)/(24*HORA))))
}
export const DIAS_DOMICILIO = {
  ALUMNO: { LIBRO: 3, EQUIPO: 0, OTRO: 0 },
  DOCENTE: { LIBRO: 5, EQUIPO: 3, OTRO: 0 },
  ADMINISTRATIVO: { LIBRO: 3, EQUIPO: 3, OTRO: 0 },
} as const

// Lima no tiene horario de verano. Los formularios usan siempre esta zona,
// independientemente de la zona configurada en el navegador.
export function valorLima(fecha: Date) {
  return new Date(fecha.getTime() - 5 * HORA).toISOString().slice(0, 16)
}

export function instanteLima(valor: string) {
  return new Date(`${valor.length === 16 ? `${valor}:00` : valor}-05:00`)
}

export function permiteDomicilio(perfil: PerfilPrestatario, tipo: TipoItem) {
  return DIAS_DOMICILIO[perfil][tipo] > 0
}

export function finMaximo(inicio: string, lugar: LugarUso, perfil: PerfilPrestatario, tipo: TipoItem) {
  if (!inicio || Number.isNaN(instanteLima(inicio).getTime())) return ''
  let fin = lugar === 'EN_CAMPUS' ? `${inicio.slice(0, 10)}T20:00`
    : valorLima(new Date(instanteLima(inicio).getTime() + DIAS_DOMICILIO[perfil][tipo] * 24 * HORA))
  if (lugar === 'DOMICILIO') while (!esDiaHabil(fin.slice(0,10))) {
    const anterior = new Date(`${fin.slice(0,10)}T12:00:00Z`)
    anterior.setUTCDate(anterior.getUTCDate()-1)
    fin=`${anterior.toISOString().slice(0,10)}T20:00`
  }
  return fin
}

export function descripcionPlazo(lugar: LugarUso, perfil: PerfilPrestatario, tipo: TipoItem) {
  return lugar === 'EN_CAMPUS' ? 'De 1 a 13 horas, el mismo día entre 07:00 y 20:00 (Lima), lunes a viernes sin feriados.'
    : `De 1 hora a ${DIAS_DOMICILIO[perfil][tipo]} días de 24 horas. Entrega y devolución en día hábil, 07:00–20:00 (Lima). Si el máximo cae en cierre, se propone el día hábil anterior.`
}

export function validarPlazo(inicio: string, fin: string, lugar: LugarUso, perfil: PerfilPrestatario, tipo: TipoItem) {
  const duracion = instanteLima(fin).getTime() - instanteLima(inicio).getTime()
  if (!Number.isFinite(duracion)) throw new Error('Selecciona un horario válido.')
  if (lugar === 'DOMICILIO' && !permiteDomicilio(perfil, tipo)) throw new Error('Este bien solo se permite en campus para este perfil.')
  if (duracion < HORA) throw new Error('El plazo debe durar al menos una hora.')
  const maximo = lugar === 'EN_CAMPUS' ? 13 * HORA : DIAS_DOMICILIO[perfil][tipo] * 24 * HORA
  if (duracion > maximo) throw new Error(`El plazo máximo es de ${maximo / HORA} horas.`)
  if (lugar === 'EN_CAMPUS' && inicio.slice(0, 10) !== fin.slice(0, 10)) throw new Error('En campus la entrega y devolución deben ser el mismo día.')
  for (const valor of [inicio, fin]) {
    if (!esDiaHabil(valor.slice(0,10))) throw new Error('Solo se atiende de lunes a viernes, sin feriados ni cierres institucionales.')
    const hora = valor.slice(11)
    if (hora < '07:00' || hora > '20:00') throw new Error('El horario de atención es de 07:00 a 20:00 (Lima).')
  }
}

export function siguienteInicioReserva(ahora = new Date()) {
  let valor = valorLima(new Date(Math.ceil((ahora.getTime() + HORA / 2) / (HORA / 4)) * (HORA / 4)))
  if (valor.slice(11) < '07:00') valor = `${valor.slice(0, 10)}T07:00`
  if (valor.slice(11) > '19:00') {
    const siguiente = new Date(`${valor.slice(0, 10)}T12:00:00Z`)
    siguiente.setUTCDate(siguiente.getUTCDate() + 1)
    valor = `${siguiente.toISOString().slice(0, 10)}T07:00`
  }
  while (!esDiaHabil(valor.slice(0,10))) {
    const siguiente = new Date(`${valor.slice(0,10)}T12:00:00Z`)
    siguiente.setUTCDate(siguiente.getUTCDate()+1)
    valor=`${siguiente.toISOString().slice(0,10)}T07:00`
  }
  return valor
}
