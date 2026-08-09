# Control de Asistencia

Sistema de **registro digital de asistencia** para pequeñas empresas, diseñado para
cumplir la normativa laboral peruana (**D.S. 004-2006-TR**) y la protección de datos
personales (**Ley 29733**). Reemplaza el cuaderno de firmas en papel: cada trabajador
marca su entrada desde el celular y el administrador ve reportes y tardanzas.

> ⚠️ **Este repositorio no contiene ningún dato real.** Los nombres, DNI, RUC,
> dirección y coordenadas que aparecen son **ejemplos ficticios**. Los datos reales
> (personas y empresa) están protegidos por la Ley 29733 y quedan fuera del repo
> (ver `.gitignore`). Configúralos localmente a partir de las plantillas `*.example`.

## Dos versiones

El repo incluye dos implementaciones del mismo sistema; elige una según tu caso.

### 1. Versión local (`ControlAsistencia/`) — recomendada para empezar
Servidor **Node.js** que corre en una PC de la oficina. Los trabajadores marcan
entrada desde el celular conectados al **mismo WiFi**, con su **DNI + PIN**.

- **Requisito:** [Node.js](https://nodejs.org) instalado (o coloca un `node.exe`
  portátil junto al `server.js` — no se incluye en el repo por su tamaño).
- **Arrancar:** `node server.js` (o doble clic en `INICIAR.bat`).
- **Panel admin:** `http://localhost:8080/admin` (PIN inicial `1234`).
- **Configuración:** copia `datos/config.example.json` a `datos/config.json` y edítalo
  (razón social, RUC, jornada, tolerancia). Los trabajadores se cargan desde el panel.
- Guía completa para el usuario final en [`ControlAsistencia/LEEME.txt`](ControlAsistencia/LEEME.txt).

### 2. Versión Google (`app/`) — sin servidor propio
**Google Apps Script + Google Sheets** como base de datos. Los trabajadores marcan
con su cuenta de Google; el dueño recibe un resumen diario por correo.

- Instalación paso a paso en [`app/INSTALACION.md`](app/INSTALACION.md).
- Código en [`app/Codigo.gs`](app/Codigo.gs), interfaz en `app/Index.html`.

## Qué cumple de la ley

- Datos obligatorios del art. 2 (RUC, DNI, fecha/hora de ingreso).
- Registro **solo-agregar** + bitácora de cambios (protección contra adulteración).
- Cálculo de tardanza según jornada + tolerancia.
- Captura de ubicación **solo en el instante del marcaje** (nunca seguimiento continuo).
- Excepción de marcaje para personal de dirección (art. 3).

El plan completo con el sustento legal está en [`PLAN.md`](PLAN.md).

## Aviso

Este software se ofrece tal cual, como ayuda de planificación; **no es asesoría legal**.
Antes de desplegarlo, valida el aviso de privacidad y el consentimiento de los
trabajadores con un abogado laboralista.
