/**
 * CONTROL DE ASISTENCIA LABORAL
 * RUC 00000000000
 *
 * Cumple D.S. 004-2006-TR (registro de control de asistencia):
 *  - Guarda razón social y RUC del empleador
 *  - Guarda nombre y DNI de cada trabajador
 *  - Guarda fecha, hora y minutos de ingreso y salida
 *  - Calcula horas y minutos de sobretiempo
 *  - Hoja de marcajes de solo-agregar + bitácora de correcciones
 *
 * INSTALACIÓN: ver INSTALACION.md. Resumen: pegar este archivo y el
 * Index.html en Apps Script, guardar, y ejecutar una sola vez la
 * función configurarSistema().
 */

// ─────────────────────────────────────────────────────────────
// Nombres de hojas
// ─────────────────────────────────────────────────────────────
const H_MARCAJES     = 'Marcajes';
const H_TRABAJADORES = 'Trabajadores';
const H_CONFIG       = 'Configuracion';
const H_BITACORA     = 'Bitacora';

const TZ = 'America/Lima';


// ═════════════════════════════════════════════════════════════
// 1. INSTALACIÓN — ejecutar UNA sola vez
// ═════════════════════════════════════════════════════════════

function configurarSistema() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  ss.setSpreadsheetTimeZone(TZ);

  crearHoja_(ss, H_MARCAJES, [
    'ID', 'Registrado (servidor)', 'DNI', 'Apellidos y nombres', 'Tipo',
    'Fecha', 'Hora', 'Latitud', 'Longitud', 'Precision (m)',
    'Dentro del radio', 'Origen', 'Registrado por', 'Motivo'
  ]);

  crearHoja_(ss, H_TRABAJADORES, [
    'DNI', 'Apellidos y nombres', 'Cargo', 'Area', 'Correo',
    'Modalidad', 'Marca asistencia', 'PIN (hash)', 'Salt', 'Activo', 'Perfil'
  ]);

  crearHoja_(ss, H_CONFIG,   ['Clave', 'Valor', 'Descripcion']);
  crearHoja_(ss, H_BITACORA, ['Fecha y hora', 'Usuario', 'Accion', 'Detalle']);

  sembrarConfig_(ss);
  sembrarTrabajadores_(ss);
  protegerHojas_(ss);

  const hi = ss.getSheetByName('Hoja 1') || ss.getSheetByName('Sheet1');
  if (hi && ss.getSheets().length > 1) ss.deleteSheet(hi);

  bitacora_('SISTEMA', 'INSTALACION', 'Estructura creada');
  SpreadsheetApp.getUi().alert(
    'Sistema configurado.\n\n' +
    'Siguiente paso: completa la hoja "Configuracion" (razón social, ' +
    'coordenadas del local, correo del resumen) y luego publica la ' +
    'aplicación web desde Implementar → Nueva implementación.'
  );
}

function crearHoja_(ss, nombre, cabeceras) {
  let h = ss.getSheetByName(nombre);
  if (!h) h = ss.insertSheet(nombre);
  if (h.getLastRow() > 0) return h;            // ya tiene datos: no tocar

  h.getRange(1, 1, 1, cabeceras.length).setValues([cabeceras])
    .setFontWeight('bold').setBackground('#E8F0EE');
  h.setFrozenRows(1);
  h.autoResizeColumns(1, cabeceras.length);
  return h;
}

function sembrarConfig_(ss) {
  const h = ss.getSheetByName(H_CONFIG);
  if (h.getLastRow() > 1) return;

  const filas = [
    ['razon_social',    '',              'PENDIENTE: razón social exacta según ficha RUC de SUNAT'],
    ['ruc',             '00000000000',   'RUC del empleador (obligatorio, art. 2)'],
    ['direccion',       'AV. EJEMPLO 123 - MI CIUDAD', 'Domicilio del centro de trabajo'],
    ['hora_entrada',    '08:30',         'Hora de ingreso pactada'],
    ['hora_salida',     '18:30',         'Hora de salida pactada'],
    ['refrigerio_min',  '60',            'Minutos de refrigerio (no computan en la jornada)'],
    ['tolerancia_min',  '10',            'Minutos de tolerancia antes de marcar tardanza'],
    ['jornada_horas',   '8',             'Jornada ordinaria diaria. Lo que exceda es sobretiempo'],
    ['lat_local',       '-12.0464000',    'Latitud del local (direccion del local)'],
    ['lng_local',       '-77.0428000',   'Longitud del local'],
    ['radio_m',         '150',           'Radio permitido para marcar entrada en el local'],
    ['correo_resumen',  '',              'PENDIENTE: correo que recibe el resumen diario'],
    ['exigir_radio_entrada', 'SI',       'SI = la entrada debe hacerse dentro del radio del local'],
    ['exigir_radio_salida',  'NO',       'NO = la salida puede marcarse desde campo']
  ];
  h.getRange(2, 1, filas.length, 3).setValues(filas);
  h.autoResizeColumns(1, 3);
}

function sembrarTrabajadores_(ss) {
  const h = ss.getSheetByName(H_TRABAJADORES);
  if (h.getLastRow() > 1) return;

  // DNI, Apellidos y nombres, Cargo, Area, Modalidad, Marca, Activo, Perfil
  const gente = [
    ['00000001', 'APELLIDOS NOMBRES EJEMPLO', 'Gerente', 'Direccion', 'LOCAL', 'NO', 'SI', 'ADMIN'],
    ['00000002', 'APELLIDOS NOMBRES EJEMPLO 2', 'Asesor de credito', 'Creditos', 'MIXTO', 'SI', 'SI', 'USUARIO']
  ];

  const filas = gente.map(function (g) {
    const pin  = g[0].slice(-4);              // PIN inicial: últimos 4 del DNI
    const salt = Utilities.getUuid();
    return [g[0], g[1], g[2], g[3], '', g[4], g[5], hash_(pin, salt), salt, g[6], g[7]];
  });

  h.getRange(2, 1, filas.length, 11).setValues(filas);
  h.getRange(2, 8, filas.length, 2).setFontColor('#999999');   // hash y salt en gris
  h.autoResizeColumns(1, 11);
}

function protegerHojas_(ss) {
  [H_MARCAJES, H_BITACORA].forEach(function (nombre) {
    const h = ss.getSheetByName(nombre);
    const p = h.protect().setDescription(
      'Registro protegido contra adulteración (D.S. 004-2006-TR). ' +
      'Las correcciones se hacen desde la aplicación y quedan en la bitácora.'
    );
    p.removeEditors(p.getEditors());
    p.setWarningOnly(true);
  });
}


// ═════════════════════════════════════════════════════════════
// 2. APLICACIÓN WEB
// ═════════════════════════════════════════════════════════════

function doGet() {
  return HtmlService.createTemplateFromFile('Index')
    .evaluate()
    .setTitle('Control de asistencia')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1')
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
}

function include(archivo) {
  return HtmlService.createHtmlOutputFromFile(archivo).getContent();
}


// ═════════════════════════════════════════════════════════════
// 3. AUTENTICACIÓN
// ═════════════════════════════════════════════════════════════

function hash_(pin, salt) {
  const bytes = Utilities.computeDigest(
    Utilities.DigestAlgorithm.SHA_256, String(pin) + '|' + salt, Utilities.Charset.UTF_8);
  return bytes.map(function (b) { return ((b & 0xFF) + 0x100).toString(16).slice(1); }).join('');
}

/** Devuelve los datos del trabajador si el PIN es correcto. */
function ingresar(dni, pin) {
  dni = String(dni || '').trim();
  const t = buscarTrabajador_(dni);

  if (!t)                      return { ok: false, msg: 'DNI no registrado.' };
  if (t.activo !== 'SI')       return { ok: false, msg: 'Usuario inactivo. Consulta con el administrador.' };
  if (hash_(pin, t.salt) !== t.pinHash) {
    bitacora_(dni, 'INGRESO_FALLIDO', 'PIN incorrecto');
    return { ok: false, msg: 'PIN incorrecto.' };
  }

  const cfg = leerConfig_();
  return {
    ok: true,
    dni: t.dni,
    nombre: t.nombre,
    cargo: t.cargo,
    perfil: t.perfil,
    marca: t.marca === 'SI',
    modalidad: t.modalidad,
    empresa: cfg.razon_social || '(razón social pendiente)',
    estado: estadoDelDia_(t.dni)
  };
}

function cambiarPin(dni, pinActual, pinNuevo) {
  const t = buscarTrabajador_(dni);
  if (!t) return { ok: false, msg: 'DNI no registrado.' };
  if (hash_(pinActual, t.salt) !== t.pinHash) return { ok: false, msg: 'El PIN actual no coincide.' };
  if (!/^\d{4,8}$/.test(String(pinNuevo)))    return { ok: false, msg: 'El PIN debe tener entre 4 y 8 dígitos.' };

  const salt = Utilities.getUuid();
  const h = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(H_TRABAJADORES);
  h.getRange(t.fila, 8).setValue(hash_(pinNuevo, salt));
  h.getRange(t.fila, 9).setValue(salt);
  bitacora_(dni, 'CAMBIO_PIN', 'PIN actualizado por el propio usuario');
  return { ok: true, msg: 'PIN actualizado.' };
}


// ═════════════════════════════════════════════════════════════
// 4. MARCAJE
// ═════════════════════════════════════════════════════════════

/**
 * Registra una entrada o salida.
 * @param {string} dni
 * @param {string} tipo  'ENTRADA' | 'SALIDA'
 * @param {Object} ubi   {lat, lng, precision} — puede venir vacío si el GPS falló
 */
function marcar(dni, tipo, ubi) {
  const lock = LockService.getScriptLock();
  try { lock.waitLock(20000); } catch (e) {
    return { ok: false, msg: 'El sistema está ocupado, intenta de nuevo en unos segundos.' };
  }

  try {
    const t = buscarTrabajador_(dni);
    if (!t)                return { ok: false, msg: 'DNI no registrado.' };
    if (t.activo !== 'SI') return { ok: false, msg: 'Usuario inactivo.' };
    if (t.marca !== 'SI')  return { ok: false, msg: 'Tu cargo está exceptuado de marcar asistencia (art. 3, D.S. 004-2006-TR).' };

    const estado = estadoDelDia_(dni);
    if (tipo === 'ENTRADA' && estado.entrada) return { ok: false, msg: 'Ya registraste tu entrada hoy a las ' + estado.entrada + '.' };
    if (tipo === 'SALIDA'  && !estado.entrada) return { ok: false, msg: 'Primero debes registrar tu entrada.' };
    if (tipo === 'SALIDA'  && estado.salida)  return { ok: false, msg: 'Ya registraste tu salida hoy a las ' + estado.salida + '.' };

    const cfg = leerConfig_();
    const lat = ubi && ubi.lat != null ? Number(ubi.lat) : '';
    const lng = ubi && ubi.lng != null ? Number(ubi.lng) : '';
    const pre = ubi && ubi.precision != null ? Math.round(Number(ubi.precision)) : '';

    // ── Validación de radio ────────────────────────────────
    let dentro = 'SIN DATO';
    const exigir = (tipo === 'ENTRADA')
      ? String(cfg.exigir_radio_entrada || 'NO').toUpperCase() === 'SI'
      : String(cfg.exigir_radio_salida  || 'NO').toUpperCase() === 'SI';

    if (lat !== '' && cfg.lat_local && cfg.lng_local) {
      const d = distanciaMetros_(lat, lng, Number(cfg.lat_local), Number(cfg.lng_local));
      const margen = Number(cfg.radio_m || 150) + (pre || 0);   // se tolera el error del GPS
      dentro = d <= margen ? 'SI' : 'NO';

      if (dentro === 'NO' && exigir && t.modalidad !== 'CAMPO') {
        bitacora_(dni, 'MARCAJE_RECHAZADO', tipo + ' a ' + Math.round(d) + ' m del local');
        return {
          ok: false,
          msg: 'Estás a ' + Math.round(d) + ' metros del local. La entrada debe marcarse en el local. ' +
               'Si estás en campo, avisa a tu supervisor para el registro manual.'
        };
      }
    } else if (exigir && lat === '') {
      return { ok: false, msg: 'No se pudo obtener tu ubicación. Activa el GPS y concede el permiso.' };
    }

    // ── Escritura (solo-agregar) ───────────────────────────
    const ahora = new Date();
    const h = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(H_MARCAJES);
    h.appendRow([
      Utilities.getUuid().slice(0, 8),
      ahora,
      "'" + t.dni,
      t.nombre,
      tipo,
      Utilities.formatDate(ahora, TZ, 'yyyy-MM-dd'),
      Utilities.formatDate(ahora, TZ, 'HH:mm:ss'),
      lat, lng, pre,
      dentro,
      'APP',
      t.nombre,
      ''
    ]);

    const hora = Utilities.formatDate(ahora, TZ, 'HH:mm');
    const aviso = (tipo === 'ENTRADA') ? evaluarTardanza_(ahora, cfg) : '';

    return {
      ok: true,
      msg: (tipo === 'ENTRADA' ? 'Entrada registrada' : 'Salida registrada') + ' a las ' + hora + '.',
      aviso: aviso,
      estado: estadoDelDia_(dni)
    };

  } finally {
    lock.releaseLock();
  }
}

/** Registro manual hecho por el administrador (celular sin batería, sin señal, etc.). */
function marcarManual(dniAdmin, dniTrabajador, tipo, fecha, hora, motivo) {
  const admin = buscarTrabajador_(dniAdmin);
  if (!admin || admin.perfil !== 'ADMIN') return { ok: false, msg: 'No autorizado.' };
  if (!motivo || String(motivo).trim().length < 5) {
    return { ok: false, msg: 'El motivo es obligatorio (queda registrado en la bitácora).' };
  }

  const t = buscarTrabajador_(dniTrabajador);
  if (!t) return { ok: false, msg: 'DNI no registrado.' };

  SpreadsheetApp.getActiveSpreadsheet().getSheetByName(H_MARCAJES).appendRow([
    Utilities.getUuid().slice(0, 8), new Date(), "'" + t.dni, t.nombre, tipo,
    fecha, hora, '', '', '', 'SIN DATO', 'MANUAL', admin.nombre, motivo
  ]);

  bitacora_(dniAdmin, 'MARCAJE_MANUAL', t.nombre + ' ' + tipo + ' ' + fecha + ' ' + hora + ' — ' + motivo);
  return { ok: true, msg: 'Registro manual guardado.' };
}


// ═════════════════════════════════════════════════════════════
// 5. REPORTES
// ═════════════════════════════════════════════════════════════

/** Consolida marcajes por trabajador y día, con cálculo de sobretiempo. */
function reporte(dniAdmin, desde, hasta) {
  const admin = buscarTrabajador_(dniAdmin);
  if (!admin || admin.perfil !== 'ADMIN') return { ok: false, msg: 'No autorizado.' };

  const cfg   = leerConfig_();
  const filas = datosMarcajes_();
  const map   = {};

  filas.forEach(function (f) {
    if (f.fecha < desde || f.fecha > hasta) return;
    const k = f.dni + '|' + f.fecha;
    if (!map[k]) map[k] = { dni: f.dni, nombre: f.nombre, fecha: f.fecha,
                            entrada: '', salida: '', ubicEntrada: '', ubicSalida: '', obs: [] };
    const r = map[k];
    if (f.tipo === 'ENTRADA') {
      r.entrada = f.hora;
      r.ubicEntrada = f.lat ? f.lat + ',' + f.lng : '';
      if (f.dentro === 'NO') r.obs.push('entrada fuera del radio');
      if (f.origen === 'MANUAL') r.obs.push('entrada manual');
    } else {
      r.salida = f.hora;
      r.ubicSalida = f.lat ? f.lat + ',' + f.lng : '';
      if (f.origen === 'MANUAL') r.obs.push('salida manual');
    }
  });

  const jornadaMin    = Number(cfg.jornada_horas || 8) * 60;
  const refrigerioMin = Number(cfg.refrigerio_min || 0);

  const detalle = Object.keys(map).map(function (k) {
    const r = map[k];
    r.permanencia = '';
    r.efectivo    = '';
    r.sobretiempo = '';

    if (r.entrada && r.salida) {
      const min = minutosEntre_(r.entrada, r.salida);
      const efectivo = Math.max(0, min - refrigerioMin);
      r.permanencia = fmtMin_(min);
      r.efectivo    = fmtMin_(efectivo);
      r.sobretiempo = efectivo > jornadaMin ? fmtMin_(efectivo - jornadaMin) : '00:00';
    } else if (r.entrada && !r.salida) {
      r.obs.push('sin salida');
    }

    const tarde = r.entrada ? tardanzaMin_(r.entrada, cfg) : 0;
    if (tarde > 0) r.obs.push('tardanza ' + tarde + ' min');
    r.observaciones = r.obs.join('; ');
    return r;
  }).sort(function (a, b) {
    return a.fecha === b.fecha ? a.nombre.localeCompare(b.nombre) : a.fecha.localeCompare(b.fecha);
  });

  return { ok: true, empresa: cfg.razon_social, ruc: cfg.ruc, desde: desde, hasta: hasta, detalle: detalle };
}

/** Marcajes propios del trabajador — derecho de acceso del art. 5. */
function misMarcas(dni, desde, hasta) {
  const r = datosMarcajes_().filter(function (f) {
    return f.dni === String(dni) && f.fecha >= desde && f.fecha <= hasta;
  });
  return { ok: true, detalle: r };
}


// ═════════════════════════════════════════════════════════════
// 6. RESUMEN DIARIO POR CORREO  (activar disparador — ver INSTALACION.md)
// ═════════════════════════════════════════════════════════════

function resumenDiario() {
  const cfg = leerConfig_();
  if (!cfg.correo_resumen) return;

  const ayer  = new Date(Date.now() - 24 * 60 * 60 * 1000);
  const fecha = Utilities.formatDate(ayer, TZ, 'yyyy-MM-dd');

  const admin = trabajadores_().filter(function (t) { return t.perfil === 'ADMIN'; })[0];
  const rep   = reporte(admin ? admin.dni : '', fecha, fecha);
  if (!rep.ok) return;

  const debenMarcar = trabajadores_().filter(function (t) { return t.activo === 'SI' && t.marca === 'SI'; });
  const marcaron    = {};
  rep.detalle.forEach(function (r) { marcaron[r.dni] = r; });

  const faltaron = debenMarcar.filter(function (t) { return !marcaron[t.dni]; });

  let html = '<div style="font-family:Arial,sans-serif;font-size:14px;color:#17211D">' +
    '<h2 style="font-weight:normal">Asistencia del ' + fecha + '</h2>' +
    '<p><strong>' + rep.detalle.length + '</strong> de <strong>' + debenMarcar.length + '</strong> trabajadores registraron marcaje.</p>' +
    '<table cellpadding="6" cellspacing="0" border="0" style="border-collapse:collapse;font-size:13px">' +
    '<tr style="background:#E8F0EE"><th align="left">Trabajador</th><th>Entrada</th><th>Salida</th>' +
    '<th>Efectivo</th><th>Sobretiempo</th><th align="left">Observaciones</th></tr>';

  rep.detalle.forEach(function (r, i) {
    html += '<tr style="background:' + (i % 2 ? '#F6F7F3' : '#FFFFFF') + '">' +
      '<td>' + r.nombre + '</td><td align="center">' + (r.entrada || '—') + '</td>' +
      '<td align="center">' + (r.salida || '—') + '</td>' +
      '<td align="center">' + (r.efectivo || '—') + '</td>' +
      '<td align="center">' + (r.sobretiempo || '—') + '</td>' +
      '<td style="color:#9A5B12">' + (r.observaciones || '') + '</td></tr>';
  });
  html += '</table>';

  if (faltaron.length) {
    html += '<h3 style="color:#9E3521;font-weight:normal">Sin marcaje (' + faltaron.length + ')</h3><ul>';
    faltaron.forEach(function (t) { html += '<li>' + t.nombre + '</li>'; });
    html += '</ul>';
  }

  html += '<p style="color:#7C8A84;font-size:12px;margin-top:20px">' +
          (cfg.razon_social || '') + ' — RUC ' + cfg.ruc + '<br>' +
          'Mensaje automático del sistema de control de asistencia.</p></div>';

  MailApp.sendEmail({
    to: cfg.correo_resumen,
    subject: 'Asistencia ' + fecha + ' — ' + rep.detalle.length + '/' + debenMarcar.length +
             (faltaron.length ? ' (' + faltaron.length + ' sin marcar)' : ''),
    htmlBody: html
  });
}

/** Crea el disparador diario de 7:00 a.m. Ejecutar una vez. */
function activarResumenDiario() {
  ScriptApp.getProjectTriggers().forEach(function (t) {
    if (t.getHandlerFunction() === 'resumenDiario') ScriptApp.deleteTrigger(t);
  });
  ScriptApp.newTrigger('resumenDiario').timeBased().atHour(7).everyDays(1).inTimezone(TZ).create();
  SpreadsheetApp.getUi().alert('Resumen diario activado: llegará todos los días a las 7:00 a.m.');
}


// ═════════════════════════════════════════════════════════════
// 7. UTILIDADES
// ═════════════════════════════════════════════════════════════

function leerConfig_() {
  const h = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(H_CONFIG);
  const v = h.getRange(2, 1, Math.max(1, h.getLastRow() - 1), 2).getValues();
  const c = {};
  v.forEach(function (f) { if (f[0]) c[String(f[0]).trim()] = String(f[1]).trim(); });
  return c;
}

function trabajadores_() {
  const h = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(H_TRABAJADORES);
  if (h.getLastRow() < 2) return [];
  return h.getRange(2, 1, h.getLastRow() - 1, 11).getValues().map(function (f, i) {
    return {
      fila: i + 2,
      dni: String(f[0]).replace(/^'/, '').trim(),
      nombre: f[1], cargo: f[2], area: f[3], correo: f[4],
      modalidad: String(f[5]).toUpperCase(),
      marca: String(f[6]).toUpperCase(),
      pinHash: f[7], salt: f[8],
      activo: String(f[9]).toUpperCase(),
      perfil: String(f[10]).toUpperCase()
    };
  });
}

function buscarTrabajador_(dni) {
  dni = String(dni).replace(/^'/, '').trim();
  return trabajadores_().filter(function (t) { return t.dni === dni; })[0] || null;
}

function datosMarcajes_() {
  const h = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(H_MARCAJES);
  if (h.getLastRow() < 2) return [];
  return h.getRange(2, 1, h.getLastRow() - 1, 14).getValues().map(function (f) {
    return {
      dni: String(f[2]).replace(/^'/, '').trim(),
      nombre: f[3], tipo: f[4],
      fecha: (f[5] instanceof Date) ? Utilities.formatDate(f[5], TZ, 'yyyy-MM-dd') : String(f[5]),
      hora:  (f[6] instanceof Date) ? Utilities.formatDate(f[6], TZ, 'HH:mm:ss')   : String(f[6]),
      lat: f[7], lng: f[8], precision: f[9], dentro: f[10], origen: f[11], motivo: f[13]
    };
  });
}

function estadoDelDia_(dni) {
  const hoy = Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd');
  const r = { fecha: hoy, entrada: '', salida: '' };
  datosMarcajes_().forEach(function (f) {
    if (f.dni !== String(dni) || f.fecha !== hoy) return;
    if (f.tipo === 'ENTRADA') r.entrada = f.hora.slice(0, 5);
    if (f.tipo === 'SALIDA')  r.salida  = f.hora.slice(0, 5);
  });
  return r;
}

/** Distancia entre dos coordenadas, en metros (fórmula de Haversine). */
function distanciaMetros_(lat1, lng1, lat2, lng2) {
  const R = 6371000, rad = Math.PI / 180;
  const dLat = (lat2 - lat1) * rad, dLng = (lng2 - lng1) * rad;
  const a = Math.sin(dLat / 2) * Math.sin(dLat / 2) +
            Math.cos(lat1 * rad) * Math.cos(lat2 * rad) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function minutosEntre_(h1, h2) {
  const a = h1.split(':'), b = h2.split(':');
  return (Number(b[0]) * 60 + Number(b[1])) - (Number(a[0]) * 60 + Number(a[1]));
}

function fmtMin_(m) {
  const s = m < 0 ? '-' : '';
  m = Math.abs(m);
  return s + ('0' + Math.floor(m / 60)).slice(-2) + ':' + ('0' + (m % 60)).slice(-2);
}

function tardanzaMin_(hora, cfg) {
  const t = minutosEntre_(cfg.hora_entrada || '08:30', hora.slice(0, 5));
  return Math.max(0, t - Number(cfg.tolerancia_min || 0));
}

function evaluarTardanza_(fecha, cfg) {
  const hora = Utilities.formatDate(fecha, TZ, 'HH:mm');
  const t = tardanzaMin_(hora, cfg);
  return t > 0 ? 'Registrado con ' + t + ' minutos de tardanza.' : '';
}

function bitacora_(usuario, accion, detalle) {
  try {
    SpreadsheetApp.getActiveSpreadsheet().getSheetByName(H_BITACORA)
      .appendRow([new Date(), usuario, accion, detalle]);
  } catch (e) { /* la bitácora nunca debe romper la operación */ }
}
