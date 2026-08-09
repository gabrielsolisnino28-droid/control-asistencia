# Instalación paso a paso

No necesitas saber programación. Son 8 pasos, unos 30 minutos.
Cada paso dice **qué debes ver** si salió bien.

---

## Antes de empezar

Necesitas la **cuenta Gmail de la empresa** ya creada. No uses tu cuenta
personal: quien sea dueño de esa cuenta es dueño del registro de asistencia,
y si esa persona se va de la empresa, el registro se va con ella.

Todos los pasos se hacen **desde esa cuenta**.

---

## Paso 1 — Crear la hoja

1. Entra a [drive.google.com](https://drive.google.com) con la cuenta de la empresa
2. **Nuevo → Carpeta** → nómbrala `Control de asistencia`
3. Entra a la carpeta → **Nuevo → Hojas de cálculo de Google**
4. Arriba a la izquierda, donde dice *Hoja de cálculo sin título*, escribe:
   `Control de asistencia laboral`

✅ **Debes ver:** una hoja vacía con ese nombre.

---

## Paso 2 — Abrir el editor de código

1. Menú **Extensiones → Apps Script**
2. Se abre una pestaña nueva
3. Arriba a la izquierda, donde dice *Proyecto sin título*, escribe:
   `Control de asistencia` → **Cambiar nombre**

✅ **Debes ver:** un archivo llamado `Código.gs` con unas líneas de ejemplo.

---

## Paso 3 — Pegar el código principal

1. Selecciona **todo** el contenido de `Código.gs` y bórralo
2. Abre el archivo `Codigo.gs` que te entregué
3. Copia **todo** su contenido y pégalo ahí
4. Clic en el ícono de **guardar** (💾)

✅ **Debes ver:** el código pegado, sin ningún subrayado rojo.

---

## Paso 4 — Crear la pantalla

1. En el panel izquierdo, junto a *Archivos*, clic en **+** → **HTML**
2. Nómbralo exactamente **`Index`** — con I mayúscula, sin `.html`
3. Borra todo lo que aparezca por defecto
4. Abre el archivo `Index.html` que te entregué, copia todo y pégalo
5. **Guardar** (💾)

✅ **Debes ver:** dos archivos en el panel izquierdo: `Código.gs` e `Index.html`.

---

## Paso 5 — Crear la estructura

1. Arriba, en el desplegable de funciones, elige **`configurarSistema`**
2. Clic en **Ejecutar**
3. La primera vez pedirá permisos:
   - **Revisar permisos** → elige la cuenta de la empresa
   - Aparecerá *Google no ha verificado esta aplicación* → **Configuración avanzada**
   - Abajo: **Ir a Control de asistencia (no seguro)**
   - **Permitir**

> Ese aviso es normal: sale porque la aplicación es tuya y no está publicada
> en la tienda de Google. Tú eres el autor.

✅ **Debes ver:** un mensaje de confirmación, y al volver a la hoja, cuatro
pestañas nuevas: `Marcajes`, `Trabajadores`, `Configuracion`, `Bitacora`,
con los 12 trabajadores ya cargados.

---

## Paso 6 — Completar la configuración

Las coordenadas del local **ya vienen cargadas**. Ve a la pestaña
**`Configuracion`** y llena solo estas dos:

| Clave | Qué poner |
|---|---|
| `razon_social` | El nombre exacto de la empresa según SUNAT |
| `correo_resumen` | Correo del gerente, que recibe el resumen diario |

### Verifica las coordenadas antes de seguir

El local quedó registrado en `-12.0464000, -77.0428000`. Confirma que el punto
cae sobre tu puerta:

1. Abre [este enlace](https://www.google.com/maps?q=-12.0464000,-77.0428000)
2. Cambia a vista satélite
3. El marcador debe caer sobre el local, no en la calle ni en la manzana vecina

Si está corrido, haz **clic derecho** sobre la puerta real, copia las
coordenadas y reemplázalas en `lat_local` y `lng_local` (por separado,
sin la coma).

> El radio por defecto es de **150 metros**, y además se le suma el margen de
> error que reporte cada celular. Si en el piloto ves rechazos injustos, sube
> `radio_m`; si alguien marca desde su casa a la vuelta, bájalo.

---

## Paso 7 — Publicar la aplicación

1. Arriba a la derecha: **Implementar → Nueva implementación**
2. Clic en el engranaje ⚙ junto a *Seleccionar tipo* → **Aplicación web**
3. Llena así:

| Campo | Valor |
|---|---|
| Descripción | `Control de asistencia v1` |
| Ejecutar como | **Yo** (la cuenta de la empresa) |
| Quién tiene acceso | **Cualquier usuario** |

4. **Implementar** → autoriza si lo pide
5. Copia la **URL de la aplicación web**

✅ **Debes ver:** una dirección larga que termina en `/exec`. **Esa** es la que
compartes con los trabajadores.

> ⚠️ **No compartas nunca la dirección de la hoja de cálculo.** Solo la que
> termina en `/exec`. La hoja se queda privada: la aplicación escribe en ella
> con tus permisos, así que no necesitas compartirla con nadie.

---

## Paso 8 — Activar el resumen diario

1. Vuelve a Apps Script
2. En el desplegable de funciones elige **`activarResumenDiario`**
3. **Ejecutar**

✅ **Debes ver:** confirmación de que llegará todos los días a las 7:00 a.m.
con el consolidado del día anterior.

---

## Probar antes de repartir

1. Abre la URL `/exec` en tu celular
2. Ingresa con tu DNI `12345678` y PIN `5678` (los últimos 4 dígitos)
3. Como gerente estás exceptuado de marcar (art. 3), así que verás el aviso
   correspondiente
4. Para probar el marcaje, ingresa con el DNI de un asesor y su PIN

**Prueba también los casos que fallan**, que son los que importan:

- Bloquear el permiso de ubicación → debe explicar cómo restablecerlo
- Marcar entrada dos veces → debe rechazarla
- Marcar salida sin haber marcado entrada → debe rechazarla
- Marcar desde tu casa → debe rechazar la entrada por estar fuera del radio

---

## PIN inicial de cada trabajador

Son los **últimos 4 dígitos de su DNI**. Cada uno debe cambiarlo apenas
ingrese, desde el botón *Cambiar PIN*.

| Trabajador | DNI | PIN inicial |
|---|---|---|
| APELLIDOS NOMBRES EJEMPLO 1 | 00000001 | 0001 |
| APELLIDOS NOMBRES EJEMPLO 2 | 00000002 | 0002 |

> Los nombres y DNI de arriba son de ejemplo. Carga los reales desde
> la pestana `Trabajadores` (o el panel `/admin` en la version local).

---

## Registro manual (cuando alguien no puede marcar)

Celular sin batería, sin señal, GPS que no engancha: pasa. Para esos casos
existe `marcarManual`, que **exige un motivo** y deja rastro en la bitácora.

Por ahora se ejecuta desde Apps Script. Si lo vas a usar seguido, dime y le
armo pantalla propia dentro de la app.

---

## Mantenimiento

| Cuándo | Qué hacer |
|---|---|
| Diario | Revisar el correo del resumen |
| Mensual | Exportar el mes a PDF y guardarlo (**Archivo → Descargar → PDF**) |
| Semanal | Verificar que existe copia de la hoja (**Archivo → Crear una copia**) |
| Anual | Archivar el año y conservarlo **5 años** (art. 6) |

---

## Si algo falla

| Síntoma | Causa probable | Solución |
|---|---|---|
| «No se pudo obtener tu ubicación» | GPS apagado o permiso denegado | Activar GPS; candado en la barra → Permisos → Restablecer |
| «Estás a N metros del local» | Fuera del radio, o GPS impreciso | Si es correcto, subir `radio_m` en `Configuracion` |
| No llega el resumen | Falta `correo_resumen`, o no se activó el disparador | Revisar Paso 6 y Paso 8 |
| «Google no ha verificado esta aplicación» | Normal en apps propias | Configuración avanzada → Ir a… → Permitir |
| La app no carga tras cambiar el código | Falta desplegar la nueva versión | Implementar → Gestionar → ✏️ → Versión: Nueva → Implementar |
