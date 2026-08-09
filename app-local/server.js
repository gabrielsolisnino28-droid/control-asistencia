/*
 * Control de Asistencia — versión local portable
 * ------------------------------------------------
 * Servidor web sin dependencias externas (solo Node.js puro).
 * Los trabajadores marcan su ENTRADA desde su celular por el WiFi
 * de la oficina, con su DNI y su clave (PIN).
 * Todos los datos viven en la carpeta ./datos como archivos CSV
 * (se abren en Excel y son de "solo-agregar", como exige la ley).
 *
 * Para traspasar a otra PC: copiar toda la carpeta. Nada más.
 *
 * Alcance actual: SOLO registro de ENTRADA.
 */

'use strict';

const http = require('http');
const fs = require('fs');
const path = require('path');
const os = require('os');

// -------------------------------------------------------------------------
// Ubicación de los datos: SIEMPRE junto al programa. Al copiar la carpeta,
// los datos viajan con ella.
// -------------------------------------------------------------------------
let ES_EXE = false;
try { ES_EXE = require('node:sea').isSea(); } catch { ES_EXE = false; }
const BASE_DIR = ES_EXE ? path.dirname(process.execPath) : __dirname;
const DATA_DIR = path.join(BASE_DIR, 'datos');
const F_CONFIG = path.join(DATA_DIR, 'config.json');
const F_TRAB = path.join(DATA_DIR, 'trabajadores.csv');
const F_MARC = path.join(DATA_DIR, 'marcajes.csv');
const F_BITA = path.join(DATA_DIR, 'bitacora.csv');

const PORT = Number(process.env.PORT) || 8080;

// -------------------------------------------------------------------------
// Utilidades CSV (mínimas, sin librerías)
// -------------------------------------------------------------------------
// Separador de columnas: punto y coma, como espera Excel en español (Perú).
const SEP = ';';
function csvEscape(v) {
  const s = String(v == null ? '' : v);
  if (/["\n;]/.test(s)) return '"' + s.replace(/"/g, '""') + '"';
  return s;
}
function csvLine(arr) { return arr.map(csvEscape).join(SEP) + '\n'; }

function parseCsv(text) {
  const rows = [];
  let field = '', row = [], inQ = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (inQ) {
      if (c === '"') {
        if (text[i + 1] === '"') { field += '"'; i++; }
        else inQ = false;
      } else field += c;
    } else {
      if (c === '"') inQ = true;
      else if (c === SEP) { row.push(field); field = ''; }
      else if (c === '\n') { row.push(field); rows.push(row); row = []; field = ''; }
      else if (c === '\r') { /* ignorar */ }
      else field += c;
    }
  }
  if (field.length || row.length) { row.push(field); rows.push(row); }
  return rows.filter(r => r.length && !(r.length === 1 && r[0] === ''));
}

function readCsvObjects(file) {
  if (!fs.existsSync(file)) return [];
  let raw = fs.readFileSync(file, 'utf8');
  if (raw.charCodeAt(0) === 0xFEFF) raw = raw.slice(1); // quitar BOM si existe
  const rows = parseCsv(raw);
  if (rows.length < 1) return [];
  const head = rows[0];
  return rows.slice(1).map(r => {
    const o = {};
    head.forEach((h, i) => { o[h] = r[i] != null ? r[i] : ''; });
    return o;
  });
}

// -------------------------------------------------------------------------
// Fecha/hora local (zona horaria de la PC)
// -------------------------------------------------------------------------
function ahora() {
  const d = new Date();
  const p = n => String(n).padStart(2, '0');
  return {
    fecha: `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`,
    hora: `${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`,
    iso: d.toISOString(),
  };
}
function hhmmAMin(s) { const [h, m] = String(s || '0:0').split(':').map(Number); return (h || 0) * 60 + (m || 0); }

// -------------------------------------------------------------------------
// Datos por defecto (primera ejecución)
// -------------------------------------------------------------------------
const CONFIG_DEFAULT = {
  razon_social: '(MI EMPRESA S.A.C.)',
  ruc: '00000000000',
  pin_admin: '1234',
  jornada_entrada: '08:30',
  tolerancia_min: 10,
  puerto: PORT,
};

const TRAB_SEED = [];  // sin datos: agrega trabajadores desde el panel /admin

const BOM = '﻿';
function writeCsv(file, content) { fs.writeFileSync(file, BOM + content, 'utf8'); }

function inicializarDatos() {
  if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
  if (!fs.existsSync(F_CONFIG)) fs.writeFileSync(F_CONFIG, JSON.stringify(CONFIG_DEFAULT, null, 2), 'utf8');
  if (!fs.existsSync(F_TRAB)) {
    let out = csvLine(['n', 'dni', 'apellidos_nombres', 'cargo', 'area', 'pin', 'activo', 'exceptuado']);
    TRAB_SEED.forEach(r => { out += csvLine(r); });
    writeCsv(F_TRAB, out);
  }
  if (!fs.existsSync(F_MARC)) writeCsv(F_MARC, csvLine(['id', 'fecha', 'hora', 'timestamp_iso', 'dni', 'apellidos_nombres', 'tipo', 'origen', 'motivo', 'registrado_por']));
  if (!fs.existsSync(F_BITA)) writeCsv(F_BITA, csvLine(['timestamp_iso', 'accion', 'detalle', 'usuario']));
}

function getConfig() {
  try { return { ...CONFIG_DEFAULT, ...JSON.parse(fs.readFileSync(F_CONFIG, 'utf8')) }; }
  catch { return { ...CONFIG_DEFAULT }; }
}

// Excel borra los ceros de adelante al guardar (01234567 -> 1234567).
// Como el DNI peruano tiene 8 dígitos y el PIN 4, los rellenamos de vuelta.
function normDni(s) { s = String(s == null ? '' : s).trim(); return (/^\d+$/.test(s) && s.length < 8) ? s.padStart(8, '0') : s; }
function normPin(s) { s = String(s == null ? '' : s).trim(); return (/^\d+$/.test(s) && s.length < 4) ? s.padStart(4, '0') : s; }

function getTrabajadores() {
  return readCsvObjects(F_TRAB).map(t => ({ ...t, dni: normDni(t.dni), pin: normPin(t.pin) }));
}

const COLS_TRAB = ['n', 'dni', 'apellidos_nombres', 'cargo', 'area', 'pin', 'activo', 'exceptuado'];
function guardarTrabajadores(list) {
  let out = csvLine(COLS_TRAB);
  list.forEach(t => out += csvLine(COLS_TRAB.map(c => t[c] != null ? t[c] : '')));
  writeCsv(F_TRAB, out);
}
// Agrega o actualiza un trabajador (por DNI). Devuelve {ok} o {ok:false,error}.
function guardarTrabajador(d) {
  const dni = normDni(d.dni);
  if (!/^\d{8}$/.test(dni)) return { ok: false, error: 'El DNI debe tener 8 dígitos.' };
  if (!String(d.apellidos_nombres || '').trim()) return { ok: false, error: 'Falta el nombre.' };
  const list = getTrabajadores();
  const idx = list.findIndex(x => x.dni === dni);
  const rawPin = d.pin == null ? '' : String(d.pin).trim();
  let pin;
  if (idx >= 0 && (rawPin === '' || rawPin === 'MANTENER')) pin = list[idx].pin; // conservar clave actual
  else if (rawPin === '' || rawPin === 'MANTENER') pin = dni.slice(-4);          // nuevo sin clave -> últimos 4
  else pin = normPin(rawPin);
  const reg = {
    n: idx >= 0 ? list[idx].n : String(Math.max(0, ...list.map(x => Number(x.n) || 0)) + 1),
    dni, apellidos_nombres: String(d.apellidos_nombres).trim().toUpperCase(),
    cargo: d.cargo || '', area: d.area || '', pin,
    activo: d.activo == null
      ? (idx >= 0 ? list[idx].activo : 'SI')                    // al editar sin enviar 'activo' -> conservar estado
      : (String(d.activo).toUpperCase() === 'NO' ? 'NO' : 'SI'),
    exceptuado: (d.exceptuado || 'NO').toUpperCase() === 'SI' ? 'SI' : 'NO',
  };
  if (idx >= 0) list[idx] = reg; else list.push(reg);
  guardarTrabajadores(list);
  appendBitacora(idx >= 0 ? 'trabajador_editado' : 'trabajador_agregado', `${reg.dni} ${reg.apellidos_nombres} activo=${reg.activo}`, 'admin');
  return { ok: true, trabajador: reg };
}
// Elimina un trabajador de la lista (sus marcajes pasados se conservan).
function eliminarTrabajador(dniEntrada) {
  const dni = normDni(dniEntrada);
  const list = getTrabajadores();
  const t = list.find(x => x.dni === dni);
  if (!t) return { ok: false, error: 'No se encontró ese DNI.' };
  guardarTrabajadores(list.filter(x => x.dni !== dni));
  appendBitacora('trabajador_eliminado', `${t.dni} ${t.apellidos_nombres}`, 'admin');
  return { ok: true, nombre: t.apellidos_nombres };
}
function getMarcajes() { return readCsvObjects(F_MARC); }

function appendMarcaje(m) {
  fs.appendFileSync(F_MARC, csvLine([m.id, m.fecha, m.hora, m.timestamp_iso, m.dni, m.apellidos_nombres, m.tipo, m.origen, m.motivo || '', m.registrado_por || '']), 'utf8');
}
function appendBitacora(accion, detalle, usuario) {
  fs.appendFileSync(F_BITA, csvLine([new Date().toISOString(), accion, detalle, usuario || '']), 'utf8');
}

// -------------------------------------------------------------------------
// Lógica de negocio — SOLO ENTRADA
// -------------------------------------------------------------------------
function entradasDelDia(dni, fecha) {
  return getMarcajes().filter(m => m.dni === dni && m.fecha === fecha && m.tipo === 'entrada');
}

function registrarEntrada({ dni, pin, origen, motivo, registrado_por }) {
  const t = getTrabajadores().find(x => x.dni === normDni(dni));
  if (!t) return { ok: false, error: 'DNI no encontrado. Verifica el número.' };
  if ((t.activo || '').toUpperCase() !== 'SI') return { ok: false, error: 'Trabajador inactivo. Avisa al administrador.' };

  if (origen === 'app') {
    if (normPin(pin) !== normPin(t.pin)) return { ok: false, error: 'Clave (PIN) incorrecta.' };
    if ((t.exceptuado || '').toUpperCase() === 'SI') return { ok: false, error: 'Estás exceptuado de marcar asistencia (personal de dirección, art. 3).' };
  }

  const n = ahora();
  if (origen === 'app' && entradasDelDia(t.dni, n.fecha).length > 0) {
    return { ok: false, error: 'Ya marcaste tu ENTRADA hoy.' };
  }

  // ¿Llegó tarde? (según jornada + tolerancia)
  const cfg = getConfig();
  const limite = hhmmAMin(cfg.jornada_entrada) + Number(cfg.tolerancia_min || 0);
  const tarde = hhmmAMin(n.hora.slice(0, 5)) > limite;

  const m = {
    id: 'M' + Date.now() + Math.floor(Math.random() * 1000),
    fecha: n.fecha, hora: n.hora, timestamp_iso: n.iso,
    dni: t.dni, apellidos_nombres: t.apellidos_nombres,
    tipo: 'entrada', origen, motivo: motivo || '', registrado_por: registrado_por || '',
  };
  appendMarcaje(m);
  if (origen === 'manual') appendBitacora('entrada_manual', `${t.apellidos_nombres} ${n.fecha} ${n.hora} — ${motivo}`, registrado_por);

  return { ok: true, nombre: t.apellidos_nombres, fecha: n.fecha, hora: n.hora, tarde };
}

// Reporte mensual (solo entradas)
function reporteMensual(mes) { // mes = 'YYYY-MM'
  const cfg = getConfig();
  const limite = hhmmAMin(cfg.jornada_entrada) + Number(cfg.tolerancia_min || 0);
  const trab = getTrabajadores().filter(t => (t.activo || '').toUpperCase() === 'SI' && (t.exceptuado || '').toUpperCase() !== 'SI');
  const marc = getMarcajes().filter(m => m.tipo === 'entrada' && m.fecha.startsWith(mes));

  const resumen = trab.map(t => {
    const suyos = marc.filter(m => m.dni === t.dni).sort((a, b) => a.fecha.localeCompare(b.fecha));
    const tardanzas = suyos.filter(m => hhmmAMin(m.hora.slice(0, 5)) > limite).length;
    return {
      dni: t.dni, apellidos_nombres: t.apellidos_nombres,
      dias: suyos.length, tardanzas,
      detalle: suyos.map(m => ({ fecha: m.fecha, hora: m.hora, tarde: hhmmAMin(m.hora.slice(0, 5)) > limite, origen: m.origen })),
    };
  });
  return { mes, jornada_entrada: cfg.jornada_entrada, tolerancia_min: cfg.tolerancia_min, resumen };
}

// -------------------------------------------------------------------------
// HTTP helpers
// -------------------------------------------------------------------------
function send(res, code, body, type = 'text/html; charset=utf-8') {
  res.writeHead(code, { 'Content-Type': type, 'Cache-Control': 'no-store' });
  res.end(body);
}
function sendJson(res, code, obj) { send(res, code, JSON.stringify(obj), 'application/json; charset=utf-8'); }
function readBody(req) {
  return new Promise((resolve) => {
    let b = ''; req.on('data', c => { b += c; if (b.length > 1e6) req.destroy(); });
    req.on('end', () => { try { resolve(JSON.parse(b || '{}')); } catch { resolve({}); } });
  });
}
function checkAdmin(req) {
  const pin = (req.headers['x-admin-pin'] || '').toString();
  return pin && pin === String(getConfig().pin_admin);
}
function localIPs() {
  const nets = os.networkInterfaces(); const out = [];
  for (const name of Object.keys(nets)) for (const ni of nets[name] || []) if (ni.family === 'IPv4' && !ni.internal) out.push(ni.address);
  return out;
}

// -------------------------------------------------------------------------
// Servidor
// -------------------------------------------------------------------------
inicializarDatos();

const server = http.createServer(async (req, res) => {
  const u = new URL(req.url, 'http://localhost');
  const p = u.pathname;
  try {
    if (p === '/' && req.method === 'GET') return send(res, 200, PAGINA_MARCAR());
    if (p === '/admin' && req.method === 'GET') return send(res, 200, PAGINA_ADMIN());

    if (p === '/api/marcar' && req.method === 'POST') {
      const b = await readBody(req);
      const r = registrarEntrada({ dni: b.dni, pin: b.pin, origen: 'app' });
      return sendJson(res, r.ok ? 200 : 400, r);
    }

    if (p.startsWith('/api/admin/')) {
      if (!checkAdmin(req)) return sendJson(res, 401, { ok: false, error: 'Clave de administrador incorrecta.' });

      if (p === '/api/admin/marcajes' && req.method === 'GET') {
        const fecha = u.searchParams.get('fecha') || ahora().fecha;
        return sendJson(res, 200, { ok: true, fecha, marcajes: getMarcajes().filter(m => m.fecha === fecha && m.tipo === 'entrada') });
      }
      if (p === '/api/admin/reporte' && req.method === 'GET') {
        const mes = u.searchParams.get('mes') || ahora().fecha.slice(0, 7);
        return sendJson(res, 200, { ok: true, ...reporteMensual(mes) });
      }
      if (p === '/api/admin/reporte.csv' && req.method === 'GET') {
        const mes = u.searchParams.get('mes') || ahora().fecha.slice(0, 7);
        const rep = reporteMensual(mes);
        let csv = csvLine(['DNI', 'Trabajador', 'Fecha', 'Hora entrada', 'Estado', 'Origen']);
        rep.resumen.forEach(r => r.detalle.forEach(d => {
          csv += csvLine([r.dni, r.apellidos_nombres, d.fecha, d.hora, d.tarde ? 'TARDE' : 'A tiempo', d.origen]);
        }));
        res.writeHead(200, { 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': `attachment; filename="reporte_${mes}.csv"` });
        return res.end(BOM + csv);
      }
      if (p === '/api/admin/trabajadores' && req.method === 'GET') {
        const lista = getTrabajadores().map(t => ({
          dni: t.dni, apellidos_nombres: t.apellidos_nombres, cargo: t.cargo, area: t.area,
          activo: t.activo, exceptuado: t.exceptuado,
        }));
        return sendJson(res, 200, { ok: true, trabajadores: lista });
      }
      if (p === '/api/admin/trabajador' && req.method === 'POST') {
        const b = await readBody(req);
        return sendJson(res, 200, guardarTrabajador(b));
      }
      if (p === '/api/admin/trabajador/eliminar' && req.method === 'POST') {
        const b = await readBody(req);
        return sendJson(res, 200, eliminarTrabajador(b.dni));
      }
      if (p === '/api/admin/manual' && req.method === 'POST') {
        const b = await readBody(req);
        if (!b.motivo) return sendJson(res, 400, { ok: false, error: 'El motivo es obligatorio.' });
        const r = registrarEntrada({ dni: b.dni, origen: 'manual', motivo: b.motivo, registrado_por: 'admin' });
        return sendJson(res, r.ok ? 200 : 400, r);
      }
      if (p === '/api/admin/exportar' && req.method === 'GET') {
        res.writeHead(200, { 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': 'attachment; filename="marcajes.csv"' });
        let raw = fs.readFileSync(F_MARC, 'utf8');
        if (raw.charCodeAt(0) === 0xFEFF) raw = raw.slice(1);
        return res.end(BOM + raw);
      }
    }
    return send(res, 404, 'No encontrado');
  } catch (e) {
    return sendJson(res, 500, { ok: false, error: 'Error interno: ' + e.message });
  }
});

const puerto = Number(getConfig().puerto) || PORT;
server.listen(puerto, '0.0.0.0', () => {
  const ips = localIPs();
  console.log('\n============================================================');
  console.log('   CONTROL DE ASISTENCIA — funcionando  (solo ENTRADA)');
  console.log('============================================================');
  console.log('\n  En ESTA computadora abre:   http://localhost:' + puerto);
  console.log('\n  En los CELULARES (mismo WiFi) abre alguna de estas:');
  if (ips.length) ips.forEach(ip => console.log('        http://' + ip + ':' + puerto));
  else console.log('        (no se detectó red — conecta el WiFi)');
  console.log('\n  Panel de administrador:     /admin');
  console.log('  Datos guardados en:         ' + DATA_DIR);
  console.log('\n  Para APAGAR: cierra esta ventana.');
  console.log('============================================================\n');
});

// -------------------------------------------------------------------------
// Páginas HTML
// -------------------------------------------------------------------------
function baseCSS() {
  return `
  *{box-sizing:border-box;margin:0;padding:0}
  body{font-family:system-ui,-apple-system,Segoe UI,Roboto,sans-serif;background:#0f172a;color:#e2e8f0;min-height:100vh;padding:16px}
  .card{max-width:440px;margin:24px auto;background:#1e293b;border-radius:16px;padding:24px;box-shadow:0 10px 40px rgba(0,0,0,.4)}
  h1{font-size:22px;margin-bottom:4px;text-align:center}
  h2{font-size:17px;margin:26px 0 6px}
  .sub{text-align:center;color:#94a3b8;font-size:13px;margin-bottom:20px}
  label{display:block;font-size:13px;color:#94a3b8;margin:12px 0 6px}
  input,select{width:100%;padding:14px;font-size:18px;border-radius:10px;border:1px solid #334155;background:#0f172a;color:#fff}
  input:focus,select:focus{outline:none;border-color:#38bdf8}
  .row{display:flex;gap:10px;margin-top:18px}
  button{flex:1;padding:16px;font-size:17px;font-weight:600;border:none;border-radius:10px;cursor:pointer;color:#fff}
  .entrada{background:#16a34a}.neutro{background:#334155}.danger{background:#b91c1c}
  button:active{transform:scale(.98)}
  .msg{margin-top:18px;padding:14px;border-radius:10px;font-size:15px;text-align:center;display:none;white-space:pre-line}
  .ok{background:#065f46;color:#d1fae5}.err{background:#7f1d1d;color:#fee2e2}.warn{background:#78350f;color:#fed7aa}
  .info{background:#0f172a;border:1px solid #334155;border-radius:10px;padding:12px;margin-top:14px;font-size:14px}
  table{width:100%;border-collapse:collapse;font-size:13px;margin-top:14px}
  th,td{padding:8px;border-bottom:1px solid #334155;text-align:left}
  th{color:#94a3b8;font-weight:600}
  .tag{font-size:11px;padding:2px 8px;border-radius:20px}
  .t-ok{background:#065f46;color:#d1fae5}.t-late{background:#78350f;color:#fed7aa}
  a{color:#38bdf8}
  `;
}

function PAGINA_MARCAR() {
  return `<!doctype html><html lang="es"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Control de Asistencia</title><style>${baseCSS()}</style></head><body>
<div class="card">
  <h1>🕒 Marcar Entrada</h1>
  <div class="sub">Registra tu llegada</div>
  <label>Tu DNI</label>
  <input id="dni" inputmode="numeric" maxlength="8" placeholder="Ej. 12345678" autocomplete="off">
  <label>Tu clave (4 dígitos)</label>
  <input id="pin" inputmode="numeric" maxlength="4" type="password" placeholder="••••" autocomplete="off">
  <div class="row">
    <button class="entrada" onclick="marcar()">✅ MARCAR ENTRADA</button>
  </div>
  <div id="msg" class="msg"></div>
  <div class="info" style="text-align:center">Tu clave inicial son los últimos 4 dígitos de tu DNI.</div>
</div>
<script>
async function marcar(){
  const dni=document.getElementById('dni').value.trim();
  const pin=document.getElementById('pin').value.trim();
  if(!dni||!pin){return show('err','Escribe tu DNI y tu clave.');}
  try{
    const r=await fetch('/api/marcar',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({dni,pin})});
    const d=await r.json();
    if(d.ok){
      show(d.tarde?'warn':'ok','✅ '+d.nombre+'\\nEntrada registrada a las '+d.hora+(d.tarde?'\\n⚠ Marcaste TARDE':''));
      document.getElementById('dni').value='';document.getElementById('pin').value='';
    } else show('err',d.error||'No se pudo registrar.');
  }catch(e){show('err','No hay conexión con el servidor.');}
}
function show(cls,t){const m=document.getElementById('msg');m.className='msg '+cls;m.style.display='block';m.textContent=t;}
</script></body></html>`;
}

function PAGINA_ADMIN() {
  return `<!doctype html><html lang="es"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Admin — Control de Asistencia</title><style>${baseCSS()}
.card{max-width:900px}</style></head><body>
<div class="card" id="login">
  <h1>🔒 Panel de administrador</h1>
  <label>Clave de administrador</label>
  <input id="apin" type="password" inputmode="numeric" placeholder="••••">
  <div class="row"><button class="neutro" onclick="entrar()">Entrar</button></div>
  <div id="lmsg" class="msg"></div>
</div>
<div class="card" id="panel" style="display:none">
  <h1>📋 Entradas del día</h1>
  <div class="row">
    <input type="date" id="fecha" onchange="cargar()">
    <button class="neutro" onclick="exportarTodo()">⬇ Exportar todo</button>
  </div>
  <div id="tabla"></div>

  <h2>📅 Reporte mensual</h2>
  <div class="sub" style="text-align:left">Días marcados y tardanzas de cada trabajador.</div>
  <div class="row">
    <input type="month" id="mes" onchange="reporte()">
    <button class="neutro" onclick="exportarReporte()">⬇ Exportar reporte</button>
  </div>
  <div id="rep"></div>

  <h2>👥 Trabajadores</h2>
  <div class="sub" style="text-align:left">Gestiona aquí (no edites el Excel: se come los ceros). El programa guarda todo correcto.</div>
  <div id="trab"></div>
  <div class="info">
    <strong>Agregar / editar trabajador</strong> (si el DNI ya existe, lo actualiza)
    <label>DNI (8 dígitos)</label><input id="tdni" inputmode="numeric" maxlength="8">
    <label>Apellidos y nombres</label><input id="tnom">
    <label>Cargo</label><input id="tcargo" placeholder="Ej. Asesor">
    <label>Área</label><input id="tarea" placeholder="Ej. Creditos">
    <label>Clave (4 dígitos — vacío = últimos 4 del DNI)</label><input id="tpin" inputmode="numeric" maxlength="4">
    <label style="display:flex;gap:8px;align-items:center;margin-top:12px"><input type="checkbox" id="texc" style="width:auto"> Exceptuado de marcar (dirección, art. 3)</label>
    <div class="row"><button class="neutro" onclick="guardarTrab()">Guardar trabajador</button></div>
    <div id="tmsg" class="msg"></div>
  </div>

  <h2>✍ Registro manual</h2>
  <div class="sub" style="text-align:left">Cuando alguien no pudo marcar (sin batería, sin señal). Queda en bitácora.</div>
  <label>DNI</label><input id="mdni" inputmode="numeric" maxlength="8">
  <label>Motivo (obligatorio)</label><input id="mmotivo" placeholder="Ej. celular sin batería">
  <div class="row"><button class="neutro" onclick="manual()">Registrar entrada manual</button></div>
  <div id="mmsg" class="msg"></div>
</div>
<script>
let PIN='';
function H(){return {'Content-Type':'application/json','X-Admin-Pin':PIN};}
async function entrar(){
  PIN=document.getElementById('apin').value.trim();
  const l=document.getElementById('lmsg');
  let r;
  try { r=await fetch('/api/admin/marcajes',{headers:{'X-Admin-Pin':PIN}}); }
  catch(e){ l.className='msg err';l.style.display='block';l.textContent='No hay conexión con el programa. ¿Está abierta la ventana negra (INICIAR.bat)?';return; }
  if(r.status===401){l.className='msg err';l.style.display='block';l.textContent='Clave incorrecta.';return;}
  document.getElementById('login').style.display='none';
  document.getElementById('panel').style.display='block';
  const hoy=new Date().toISOString().slice(0,10);
  document.getElementById('fecha').value=hoy;
  document.getElementById('mes').value=hoy.slice(0,7);
  cargar();reporte();trabajadores();
}
let TRAB={};
function esc(s){return String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));}
async function trabajadores(){
  const r=await fetch('/api/admin/trabajadores',{headers:{'X-Admin-Pin':PIN}});
  const d=await r.json();
  TRAB={};
  let h='<table><tr><th>DNI</th><th>Trabajador</th><th>Cargo</th><th>Activo</th><th>Excep.</th><th></th></tr>';
  d.trabajadores.forEach(t=>{
    TRAB[t.dni]=t;                                  // guardamos la fila completa para editar/togglear sin re-consultar
    const act=t.activo==='SI';
    h+='<tr><td>'+esc(t.dni)+'</td><td>'+esc(t.apellidos_nombres)+'</td><td>'+esc(t.cargo||'')+'</td>'
      +'<td>'+(act?'<span class="tag t-ok">SI</span>':'<span class="tag t-late">NO</span>')+'</td>'
      +'<td>'+(t.exceptuado==='SI'?'SI':'')+'</td>'
      +'<td><button class="neutro" style="padding:6px 10px;font-size:12px" onclick="toggleTrab(\\''+esc(t.dni)+'\\')">'+(act?'Desactivar':'Activar')+'</button> '
      +'<button class="neutro" style="padding:6px 10px;font-size:12px" onclick="editar(\\''+esc(t.dni)+'\\')">Editar</button> '
      +'<button class="danger" style="padding:6px 10px;font-size:12px" onclick="eliminarTrab(\\''+esc(t.dni)+'\\')">Eliminar</button></td></tr>';
  });
  h+='</table>';document.getElementById('trab').innerHTML=h;
}
function editar(dni){
  const t=TRAB[dni];if(!t)return;
  document.getElementById('tdni').value=t.dni;document.getElementById('tnom').value=t.apellidos_nombres;
  document.getElementById('tcargo').value=t.cargo||'';document.getElementById('tarea').value=t.area||'';
  document.getElementById('texc').checked=t.exceptuado==='SI';document.getElementById('tpin').value='';
  document.getElementById('tdni').scrollIntoView({behavior:'smooth'});
}
async function toggleTrab(dni){
  const t=TRAB[dni];if(!t)return;                   // usamos los datos ya cargados, sin round trip extra
  const activo=t.activo==='SI'?'NO':'SI';
  await fetch('/api/admin/trabajador',{method:'POST',headers:H(),body:JSON.stringify({dni:t.dni,apellidos_nombres:t.apellidos_nombres,cargo:t.cargo,area:t.area,activo:activo,exceptuado:t.exceptuado,pin:'MANTENER'})});
  trabajadores();
}
async function eliminarTrab(dni){
  const t=TRAB[dni];if(!t)return;
  if(!confirm('¿Eliminar a '+t.apellidos_nombres+'?\\n\\nSus marcajes ya registrados se conservan. Esta acción no se puede deshacer.'))return;
  const r=await fetch('/api/admin/trabajador/eliminar',{method:'POST',headers:H(),body:JSON.stringify({dni:t.dni})});
  const d=await r.json();
  if(d.ok){trabajadores();reporte();}else alert(d.error||'No se pudo eliminar.');
}
async function guardarTrab(){
  const body={
    dni:document.getElementById('tdni').value.trim(),
    apellidos_nombres:document.getElementById('tnom').value.trim(),
    cargo:document.getElementById('tcargo').value.trim(),
    area:document.getElementById('tarea').value.trim(),
    pin:document.getElementById('tpin').value.trim(),
    exceptuado:document.getElementById('texc').checked?'SI':'NO',
  };
  const r=await fetch('/api/admin/trabajador',{method:'POST',headers:H(),body:JSON.stringify(body)});
  const d=await r.json();const m=document.getElementById('tmsg');m.style.display='block';
  m.className='msg '+(d.ok?'ok':'err');m.textContent=d.ok?('Guardado: '+d.trabajador.apellidos_nombres):d.error;
  if(d.ok){['tdni','tnom','tcargo','tarea','tpin'].forEach(i=>document.getElementById(i).value='');document.getElementById('texc').checked=false;trabajadores();reporte();}
}
async function cargar(){
  const f=document.getElementById('fecha').value;
  const r=await fetch('/api/admin/marcajes?fecha='+f,{headers:{'X-Admin-Pin':PIN}});
  const d=await r.json();
  let h='<table><tr><th>Hora</th><th>Trabajador</th><th>Origen</th><th>Motivo</th></tr>';
  if(!d.marcajes.length)h+='<tr><td colspan=4 style="color:#94a3b8">Sin entradas este día.</td></tr>';
  d.marcajes.forEach(m=>{h+='<tr><td>'+m.hora+'</td><td>'+m.apellidos_nombres+'</td><td>'+m.origen+'</td><td>'+(m.motivo||'')+'</td></tr>';});
  h+='</table>';document.getElementById('tabla').innerHTML=h;
}
async function reporte(){
  const mes=document.getElementById('mes').value;if(!mes)return;
  const r=await fetch('/api/admin/reporte?mes='+mes,{headers:{'X-Admin-Pin':PIN}});
  const d=await r.json();
  let h='<div class="sub" style="text-align:left">Entrada esperada: '+d.jornada_entrada+' + '+d.tolerancia_min+' min de tolerancia</div>';
  h+='<table><tr><th>Trabajador</th><th>Días marcados</th><th>Tardanzas</th></tr>';
  d.resumen.forEach(x=>{h+='<tr><td>'+x.apellidos_nombres+'</td><td>'+x.dias+'</td><td>'+(x.tardanzas>0?'<span class="tag t-late">'+x.tardanzas+'</span>':'<span class="tag t-ok">0</span>')+'</td></tr>';});
  h+='</table>';document.getElementById('rep').innerHTML=h;
}
function exportarTodo(){fetch('/api/admin/exportar',{headers:{'X-Admin-Pin':PIN}}).then(r=>r.blob()).then(b=>dl(b,'marcajes.csv'));}
function exportarReporte(){const mes=document.getElementById('mes').value;fetch('/api/admin/reporte.csv?mes='+mes,{headers:{'X-Admin-Pin':PIN}}).then(r=>r.blob()).then(b=>dl(b,'reporte_'+mes+'.csv'));}
function dl(b,name){const a=document.createElement('a');a.href=URL.createObjectURL(b);a.download=name;a.click();}
async function manual(){
  const body={dni:document.getElementById('mdni').value.trim(),motivo:document.getElementById('mmotivo').value.trim()};
  const r=await fetch('/api/admin/manual',{method:'POST',headers:H(),body:JSON.stringify(body)});
  const d=await r.json();const m=document.getElementById('mmsg');m.style.display='block';
  m.className='msg '+(d.ok?'ok':'err');m.textContent=d.ok?('Registrado: '+d.nombre+' entrada '+d.hora):d.error;
  if(d.ok){document.getElementById('mdni').value='';document.getElementById('mmotivo').value='';cargar();reporte();}
}
</script></body></html>`;
}
