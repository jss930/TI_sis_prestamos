import { readFile } from 'node:fs/promises'
import assert from 'node:assert/strict'
import test from 'node:test'
import ts from 'typescript'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'

test('tema respeta la elección manual y utiliza el sistema como valor inicial', async () => {
  const fuente = await readFile(new URL('../src/utils/tema.ts', import.meta.url), 'utf8')
  const { outputText } = ts.transpileModule(fuente, { compilerOptions: { module: ts.ModuleKind.ESNext } })
  const { preferenciaTema, resolverTema } = await import(`data:text/javascript;base64,${Buffer.from(outputText).toString('base64')}`)
  assert.equal(resolverTema('claro', true), 'claro')
  assert.equal(resolverTema('oscuro', false), 'oscuro')
  for (const invalido of [null, undefined, '', 'otro', 'dark']) {
    assert.equal(preferenciaTema(invalido), null)
    assert.equal(resolverTema(invalido, true), 'oscuro')
    assert.equal(resolverTema(invalido, false), 'claro')
  }
})

test('esquemas de carga anuncian el estado y ocultan los bloques decorativos', async () => {
  const fuente = await readFile(new URL('../src/components/EstadoCarga.tsx', import.meta.url), 'utf8')
  const { outputText } = ts.transpileModule(fuente, { compilerOptions: { module: ts.ModuleKind.ESNext, jsx: ts.JsxEmit.React } })
  const modulo = `import React from ${JSON.stringify(import.meta.resolve('react'))};\n${outputText}`
  const { default: EstadoCarga } = await import(`data:text/javascript;base64,${Buffer.from(modulo).toString('base64')}`)
  for (const tipo of ['resumen', 'catalogo', 'tabla', 'detalle']) {
    const html = renderToStaticMarkup(createElement(EstadoCarga, { tipo, mensaje: 'Consultando información…' }))
    assert.match(html, /role="status"/)
    assert.match(html, /Consultando información…/)
    assert.match(html, /class="estado-carga-esquema" aria-hidden="true"/)
    assert.equal((html.match(/class="carga-tarjeta"/g) ?? []).length, tipo === 'resumen' ? 4 : tipo === 'catalogo' ? 6 : 0)
    assert.equal((html.match(/class="carga-fila"/g) ?? []).length, tipo === 'catalogo' ? 0 : tipo === 'detalle' ? 3 : 5)
    assert.doesNotMatch(html, /<(button|input|a)\b/)
  }
})

const expedientesSource = await readFile(new URL('../src/utils/expedientes.ts', import.meta.url), 'utf8')
const expedientesJS = ts.transpileModule(expedientesSource, { compilerOptions: { module: ts.ModuleKind.ESNext } }).outputText
const { leerExpediente, parametrosExpediente } = await import(`data:text/javascript;base64,${Buffer.from(expedientesJS).toString('base64')}`)

test('panel contextual conserva filtros y selección sin acumular paneles', () => {
  const id = '33333333-3333-4333-8333-333333333333'
  const originales = new URLSearchParams('tipo=usuario&busqueda=Daño&estado=DEVUELTO&sancion=origen')
  const abiertos = parametrosExpediente(originales, { tipo: 'inspeccion', id })
  assert.deepEqual(leerExpediente(abiertos), { tipo: 'inspeccion', id })
  const recorrido = parametrosExpediente(abiertos, { tipo: 'historial', id })
  assert.equal(recorrido.getAll('expediente').length, 1)
  assert.equal(recorrido.get('busqueda'), 'Daño')
  assert.equal(parametrosExpediente(recorrido, null).toString(), originales.toString())
  assert.equal(leerExpediente(new URLSearchParams('expediente=otro&registro='+id)), null)
  assert.equal(leerExpediente(new URLSearchParams('expediente=prestamo&registro=no-valido')), null)
  assert.equal(originales.has('expediente'), false)
})

const source = await readFile(new URL('../src/utils/plazos.ts', import.meta.url), 'utf8')
const { outputText } = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.ESNext } })
const { validarPlazo, valorLima, instanteLima, finMaximo, permiteDomicilio, siguienteInicioReserva, diasSugeridosRetraso, esDiaHabil, configurarCierres, dentroDelHorarioDeRecogida } =
  await import(`data:text/javascript;base64,${Buffer.from(outputText).toString('base64')}`)

test('matriz de domicilio para los nueve pares de perfil y bien', () => {
  for (const perfil of ['ALUMNO', 'DOCENTE', 'ADMINISTRATIVO']) {
    for (const tipo of ['LIBRO', 'EQUIPO', 'OTRO']) {
      const permitido = tipo === 'LIBRO' || (tipo === 'EQUIPO' && perfil !== 'ALUMNO')
      assert.equal(permiteDomicilio(perfil, tipo), permitido)
      if (!permitido) {
        assert.throws(() => validarPlazo('2026-11-17T07:00', '2026-11-17T08:00', 'DOMICILIO', perfil, tipo))
        continue
      }
      const docenteLibro = perfil === 'DOCENTE' && tipo === 'LIBRO'
      const inicio = docenteLibro ? '2026-11-18T07:00' : '2026-11-17T07:00'
      const fin = docenteLibro ? '2026-11-23T07:00' : '2026-11-20T07:00'
      validarPlazo(inicio, fin, 'DOMICILIO', perfil, tipo)
      assert.throws(() => validarPlazo(inicio, fin.slice(0,-2)+'01', 'DOMICILIO', perfil, tipo))
      assert.equal(finMaximo(inicio, 'DOMICILIO', perfil, tipo), fin)
    }
  }
})

test('recogida habilitada desde inicio hasta fin sin exigir una hora restante', () => {
  const inicio = '2026-11-17T10:15:00-05:00'
  const fin = '2026-11-17T12:15:00-05:00'
  assert.equal(dentroDelHorarioDeRecogida(inicio, fin, Date.parse(inicio)-1), false)
  assert.equal(dentroDelHorarioDeRecogida(inicio, fin, Date.parse(inicio)), true)
  assert.equal(dentroDelHorarioDeRecogida(inicio, fin, Date.parse(inicio)+3600000), true)
  assert.equal(dentroDelHorarioDeRecogida(inicio, fin, Date.parse(fin)-1), true)
  assert.equal(dentroDelHorarioDeRecogida(inicio, fin, Date.parse(fin)), false)
  assert.equal(dentroDelHorarioDeRecogida(null, fin, Date.parse(inicio)), false)
})

test('presentación legible oculta identificadores y conserva evidencia útil', async () => {
  const fuente = await readFile(new URL('../src/utils/presentacion.ts', import.meta.url), 'utf8')
  const { outputText } = ts.transpileModule(fuente, { compilerOptions: { module: ts.ModuleKind.ESNext } })
  const { textoLegible, camposAuditoria, tiempoRetraso } = await import(`data:text/javascript;base64,${Buffer.from(outputText).toString('base64')}`)
  const id = 'a604c343-5a7a-4244-9a64-cddd005b7257'
  assert.equal(textoLegible(`Prestamo ${id}. Estado: DISPONIBLE. Accesorios faltantes: false. Dias sugeridos: 5. Le falta una hoja.`), 'Le falta una hoja.')
  assert.ok(!textoLegible(`Revisa ${id}.`).includes(id))
  assert.equal(textoLegible('DaÃ±o en la cubierta'), 'Daño en la cubierta')
  assert.equal(tiempoRetraso(1505), '1 día(s) 1 h 5 min')
  const campos = camposAuditoria(`Prestamo=PrestamoId[value=${id}]; usuario=${id}; Estado=ANULADA; dias=0; multa=0; pagada=false; observaciones=Se corrigió el daño`)
  assert.deepEqual(campos.map((c) => c.etiqueta), ['Estado','Días','Multa (S/)','Pago confirmado','Observaciones'])
  assert.equal(campos[0].valor, 'Sin efecto')
  assert.ok(!JSON.stringify(campos).includes(id))
  const estructurados = camposAuditoria(JSON.stringify({ estado: 'ANULADA', dias: 0, observaciones: 'Se corrigió; estado=ACTIVA' }))
  assert.equal(estructurados.length, 3)
  assert.equal(estructurados[2].valor, 'Se corrigió; estado=ACTIVA')
})

test('campus siempre mismo día entre 07 y 20, de una a trece horas', () => {
  for (const perfil of ['ALUMNO', 'DOCENTE', 'ADMINISTRATIVO']) {
    for (const tipo of ['LIBRO', 'EQUIPO', 'OTRO']) {
      validarPlazo('2026-11-17T07:00', '2026-11-17T20:00', 'EN_CAMPUS', perfil, tipo)
      validarPlazo('2026-11-17T19:00', '2026-11-17T20:00', 'EN_CAMPUS', perfil, tipo)
      for (const [inicio, fin] of [['07:00', '07:59'], ['06:59', '08:00'], ['08:00', '20:01']]) {
        assert.throws(() => validarPlazo(`2026-11-17T${inicio}`, `2026-11-17T${fin}`, 'EN_CAMPUS', perfil, tipo))
      }
      assert.throws(() => validarPlazo('2026-11-17T19:00', '2026-11-18T07:00', 'EN_CAMPUS', perfil, tipo))
    }
  }
})

test('conversión explícita de Lima e inicio sugerido fuera de jornada', () => {
  assert.equal(valorLima(new Date('2026-11-17T12:00:00Z')), '2026-11-17T07:00')
  assert.equal(instanteLima('2026-11-17T20:00').toISOString(), '2026-11-18T01:00:00.000Z')
  assert.equal(siguienteInicioReserva(new Date('2026-11-18T00:00:00Z')), '2026-11-18T07:00')
})

test('presentación de fechas también es independiente de la zona del navegador', async () => {
  const source = await readFile(new URL('../src/utils/format.ts', import.meta.url), 'utf8')
  const { outputText } = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.ESNext } })
  const { fechaCorta, fechaHoraLima, horaCorta, nombrePresentacion } = await import(`data:text/javascript;base64,${Buffer.from(outputText).toString('base64')}`)
  const anterior = process.env.TZ
  process.env.TZ = 'Asia/Tokyo'
  try {
    assert.match(fechaHoraLima('2026-11-17T15:00:00Z'), /17.*nov.*2026.*10:00/)
    assert.doesNotMatch(fechaHoraLima('2026-11-17T15:00:45Z'), /10:00:45|Lima/)
    assert.equal(horaCorta('2026-11-17T15:00:45Z'), '10:00')
    assert.equal(nombrePresentacion('LIZETH ANGELICA TITO VILCA'), 'Lizeth Angelica Tito Vilca')
    assert.equal(nombrePresentacion('María del Carmen'), 'María del Carmen')
    assert.match(fechaCorta('2026-11-17'), /17.*2026/)
    assert.equal(fechaHoraLima(null), '—')
  } finally {
    if (anterior) process.env.TZ = anterior
    else delete process.env.TZ
  }
})

test('menú sintetizado conserva permisos y separa la actividad personal', async () => {
  const source = await readFile(new URL('../src/utils/navegacion.ts', import.meta.url), 'utf8')
  const { outputText } = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.ESNext } })
  const { opcionesNavegacion, puedeVerPersonas } = await import(`data:text/javascript;base64,${Buffer.from(outputText).toString('base64')}`)
  assert.deepEqual(opcionesNavegacion([], true, false), ['resumen', 'catalogo', 'avisos', 'actividad'])
  assert.deepEqual(opcionesNavegacion(['ADMINISTRAR_SISTEMA'], false, false), ['catalogo', 'avisos'])
  assert.deepEqual(opcionesNavegacion(['ADMINISTRAR_SISTEMA'], true, true), ['catalogo'])
  const admin = opcionesNavegacion(['ADMINISTRAR_SISTEMA'], true, false)
  assert.ok(admin.includes('historial') && admin.includes('reservas') && admin.includes('actividad'))
  assert.ok(!admin.includes('prestamos')) // El permiso administrativo no concede ventanilla.
  assert.ok(!puedeVerPersonas(['GESTIONAR_SANCIONES']))
  assert.ok(opcionesNavegacion(['GESTIONAR_SANCIONES'], true, false).includes('sanciones'))
  assert.ok(!opcionesNavegacion(['ADMINISTRAR_SISTEMA'], true, false).includes('calendario'))
  assert.ok(!admin.includes('sanciones'))
  assert.ok(opcionesNavegacion(['ADMINISTRAR_SISTEMA','GESTIONAR_SANCIONES'], true, false).includes('sanciones'))
  assert.ok(opcionesNavegacion(['REGISTRAR_DEVOLUCION'], true, false).includes('prestamos'))
  assert.ok(!admin.includes('administracion') && !admin.includes('mis-prestamos'))
})

test('avisos apuntan a registros internos y respetan los permisos de gestión', async () => {
  const source = await readFile(new URL('../src/utils/navegacion.ts', import.meta.url), 'utf8')
  const { outputText } = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.ESNext } })
  const { destinoAviso } = await import(`data:text/javascript;base64,${Buffer.from(outputText).toString('base64')}`)
  const id = '33333333-3333-4333-8333-333333333333'
  assert.equal(destinoAviso(`/reservas?reserva=${id}`, ['ADMINISTRAR_SISTEMA']), `/reservas?reserva=${id}`)
  assert.equal(destinoAviso(`/personas?usuario=${id}`, ['VALIDAR_USUARIO_PROVISIONAL']), `/personas?usuario=${id}`)
  assert.equal(destinoAviso(`/mi-actividad?tab=reservas&reserva=${id}`, []), `/mi-actividad?tab=reservas&reserva=${id}`)
  assert.equal(destinoAviso(`/prestamos/${id}`, []), `/prestamos/${id}`)
  for (const ruta of ['/personas', '/reservas', '/sanciones', '//externo.test', 'https://externo.test', '/\\externo.test', '/otra-pantalla'])
    assert.equal(destinoAviso(ruta, []), null)
})

test('retorno conserva búsquedas y distingue los registros personales', async () => {
  const source = await readFile(new URL('../src/utils/retorno.ts', import.meta.url), 'utf8')
  const { outputText } = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.ESNext } })
  const { contextoRetorno, rutaRetorno } = await import(`data:text/javascript;base64,${Buffer.from(outputText).toString('base64')}`)
  assert.deepEqual(contextoRetorno({ pathname: '/prestamos', search: '?busqueda=Luis&limite=20' }),
    { volverA: '/prestamos?busqueda=Luis&limite=20', seccion: 'prestamos' })
  assert.equal(contextoRetorno({ pathname: '/mi-actividad', search: '?tab=historial' }).seccion, 'actividad')
  assert.equal(contextoRetorno({ pathname: '/sanciones', search: '?pagina=2' }).seccion, 'sanciones')
  assert.equal(rutaRetorno({ volverA: '/historial?estado=DEVUELTO' }, '/'), '/historial?estado=DEVUELTO')
  for (const state of [null, {}, { volverA: '//externo.test' }, { volverA: 'https://externo.test' }])
    assert.equal(rutaRetorno(state, '/catalogo'), '/catalogo')
})

test('dias habiles, feriados peruanos, cierres y vencimiento anterior al cierre', () => {
  for (const f of ['2026-11-21','2026-11-22','2026-07-28','2026-04-02','2026-04-03'])
    assert.equal(esDiaHabil(f),false,f)
  assert.equal(esDiaHabil('2026-11-20'),true)
  assert.equal(finMaximo('2026-11-17T07:00','DOMICILIO','DOCENTE','LIBRO'),'2026-11-20T20:00')
  configurarCierres(2026,['2026-11-20'])
  assert.equal(esDiaHabil('2026-11-20'),false)
  configurarCierres(2026,[])
  assert.throws(() => validarPlazo('2026-11-21T10:00','2026-11-21T12:00','EN_CAMPUS','ALUMNO','LIBRO'))
})

test('sugerencia de sancion tolera una hora y redondea el exceso a dias', () => {
  const fin='2026-11-17T15:00:00Z'
  const d=(horas) => new Date(Date.parse(fin)+horas*3600000)
  assert.equal(diasSugeridosRetraso(fin,d(1)),0)
  assert.equal(diasSugeridosRetraso(fin,d(1+1/60)),1)
  assert.equal(diasSugeridosRetraso(fin,d(25)),1)
  assert.equal(diasSugeridosRetraso(fin,d(25+1/60)),2)
  assert.equal(diasSugeridosRetraso(fin,d(240)),7)
})

test('períodos comprensibles y acumulación de páginas sin duplicados', async () => {
  const source = await readFile(new URL('../src/utils/reportes.ts', import.meta.url), 'utf8')
  const { outputText } = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2020 } })
  const { descripcionPeriodo, unirRegistros } = await import(`data:text/javascript;base64,${Buffer.from(outputText).toString('base64')}`)
  assert.equal(descripcionPeriodo(null, null), 'Todo el historial disponible')
  assert.equal(descripcionPeriodo('2026-11-01', '2026-11-17'), 'Del 01/11/2026 al 17/11/2026 (incluidos)')
  assert.equal(descripcionPeriodo(null, '2026-11-17'), 'Hasta el 17/11/2026 (incluido)')
  assert.deepEqual(unirRegistros([{ id: 'a' }, { id: 'b' }], [{ id: 'b' }, { id: 'c' }]), [{ id: 'a' }, { id: 'b' }, { id: 'c' }])
})
