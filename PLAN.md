# Plan de implementación — Control de asistencia digital

**Empresa:** (por definir)
**Fecha:** 29 de julio de 2026
**Situación actual:** registro de asistencia en hojas de papel, llenado a mano
**Objetivo:** reemplazarlo por un registro digital que cumpla la ley peruana

---

## 1. Resumen ejecutivo

Vas a tener una aplicación web propia donde cada trabajador marca entrada y salida desde su celular. Los datos caen automáticamente en una hoja de Google que funciona como base de datos, y tú ves reportes, exportas a Excel y recibes un resumen diario por correo.

| | |
|---|---|
| **Costo de software** | S/ 0 — todo con herramientas gratuitas de Google |
| **Costo de equipos** | S/ 0 — cada quien usa su celular |
| **Tiempo hasta tener el sistema andando** | 1 día |
| **Tiempo hasta reemplazar el papel del todo** | 3 a 4 semanas (con periodo de prueba) |
| **Lo que tú haces** | Dar clics siguiendo instrucciones, y decidir reglas del negocio |
| **Lo que yo hago** | Escribir todo el código y guiarte paso a paso |

**No necesitas saber programación.** Yo escribo el código; tú copias, pegas y das clic donde te indique. Cada paso viene con qué debes ver en pantalla si salió bien.

---

## 2. Lo que exige la ley (esto no es opcional)

Perú regula el registro de asistencia con el **D.S. 004-2006-TR**. Cumplirlo es lo que separa un sistema útil de uno que te genera una multa en una inspección de SUNAFIL.

### 2.1 Datos mínimos obligatorios (artículo 2)

El registro debe contener **siempre**:

1. Nombre o razón social del empleador
2. **RUC del empleador**
3. Nombre y **número de documento de identidad** de cada trabajador
4. Fecha, **hora y minutos** de ingreso y salida
5. Horas y minutos de permanencia **fuera de la jornada** (sobretiempo)

> ⚠️ El sistema del video **no registra RUC ni DNI, y no calcula sobretiempo**. Tal cual, no cumple la ley. Esto lo corrijo en el diseño.

### 2.2 Otras obligaciones

| Obligación | Qué significa en la práctica |
|---|---|
| **Registro permanente** | No se puede dejar de registrar ningún día laborado |
| **Soporte digital permitido** | Sí, la ley lo acepta expresamente — no exige biométrico ni tarjetas |
| **Protegido contra adulteración** | Nadie debe poder editar marcajes pasados sin dejar rastro |
| **Conservar 5 años** | Desde su generación (art. 6, modificado por D.S. 011-2006-TR) |
| **Disponible a pedido** | Del trabajador (sus propios datos), del sindicato y de la autoridad |
| **Exhibir en lugar visible** | El horario de trabajo vigente, el refrigerio y los tiempos de tolerancia |

### 2.3 Quiénes NO marcan (artículo 3)

Están exceptuados:
- Personal de **dirección**
- Quienes **no están sujetos a fiscalización inmediata**
- Quienes prestan **servicios intermitentes** durante el día

**Acción tuya:** define por escrito quién de tu planilla entra en estas categorías, antes de arrancar.

### 2.4 Protección de datos personales (Ley 29733)

La ubicación GPS **es un dato personal**. Desde el 30 de marzo de 2025 rige el nuevo reglamento (**D.S. 016-2024-JUS**), que convirtió en **infracción grave** no informar al trabajador sobre el tratamiento de sus datos.

Tres reglas que seguiremos:

1. **Capturar ubicación solo en el instante del marcaje** — nunca seguimiento continuo
2. **Informar por escrito** qué se recoge, para qué y por cuánto tiempo
3. **Recoger consentimiento firmado**, especialmente porque usarán su celular personal

Te entrego los modelos de ambos documentos (aviso y consentimiento) como parte del proyecto.

---

## 3. Decisiones de diseño para tu caso

Según lo que me dijiste: **de 1 a 10 trabajadores, personal mixto (local y campo), todos con smartphone propio, Gmail gratuito**.

### 3.1 El Gmail gratuito te alcanza — pero cambiando una cosa

Apps Script en cuenta gratuita permite **100 correos por día**.

| Enfoque | Correos diarios | Veredicto |
|---|---|---|
| Notificar cada marcaje (como el video) | 10 personas × 2 marcas × 2 supervisores = **40** | Funciona, pero satura el buzón y no deja margen |
| **Resumen diario + alertas por excepción** | **1 a 3** | ✅ Recomendado |

**Propuesta:** un solo correo cada mañana con el consolidado del día anterior (quién marcó, a qué hora, quién faltó), más alertas inmediatas **solo** cuando algo se sale de lo normal: tardanza, falta, o marcaje fuera de la zona esperada.

Así el correo vuelve a ser señal en vez de ruido, y te queda margen de sobra si la empresa crece.

### 3.2 Sin contraseñas: entrada con su propia cuenta de Google

El video guarda las contraseñas **en texto plano** dentro de la hoja. Cualquiera que abra el archivo las ve todas.

Como tus 10 trabajadores ya tienen celular con Gmail, hay una salida mejor: **que entren con su cuenta de Google**. El sistema reconoce el correo y lo cruza con la lista autorizada.

Ventajas:
- No hay contraseñas que crear, guardar, olvidar ni robar
- Nadie puede marcar por otro (tendría que entregar su cuenta Google completa)
- Si alguien sale de la empresa, lo quitas de la lista y listo

Para quien no tenga cuenta Google, dejo un método alternativo con contraseña **cifrada** (nunca en texto plano).

### 3.3 Personal mixto: dos reglas distintas

| Grupo | Cómo marca | Qué se valida |
|---|---|---|
| **Local** | Desde su celular al llegar | Que esté dentro del radio del local (ej. 150 m). Si no, queda marcado para tu revisión |
| **Campo** | Desde donde esté | Se guarda la ubicación y se muestra en el mapa, sin bloquear |

Esto se configura por trabajador, sin tocar código.

### 3.4 El GPS: qué esperar de verdad

Hay que ser honesto sobre esta herramienta:

- **Es falsificable.** Existen apps de *ubicación simulada* fáciles de instalar. Sirve como registro de buena fe, no como prueba judicial.
- **La precisión varía.** En interiores o con mala señal puede errar 50 metros o más. Por eso guardaremos también el **margen de error** que reporta el celular, y marcaremos como dudosos los registros imprecisos en vez de rechazarlos.
- **En laptops no hay GPS.** La ubicación se estima por WiFi e IP y puede fallar por kilómetros. El video se equivoca en esto.

El valor real está en el **conjunto**: hora exacta, ubicación aproximada y registro inalterable. No en la coordenada aislada.

---

## 4. Cómo funciona (sin jerga)

```
  Celular del trabajador
          │  marca entrada/salida
          ▼
  Aplicación web  ──────►  Hoja de Google (base de datos)
  (Apps Script)                    │
          │                        ├── Marcajes (nunca se edita)
          │                        ├── Trabajadores
          │                        ├── Configuración
          ▼                        └── Bitácora de cambios
  Correo diario al dueño
```

Tres piezas, todas gratuitas:

1. **Hoja de Google** — la base de datos donde vive todo
2. **Apps Script** — el programa que corre dentro de esa hoja (es Google quien lo aloja; no pagas servidor)
3. **La app web** — un enlace que abres en el navegador del celular

---

## 5. Los seis arreglos sobre el sistema del video

El tutorial sirve como punto de partida, pero tiene fallas que en una empresa real se pagan caro.

| # | Problema en el video | Cómo lo resolvemos |
|---|---|---|
| 1 | Manda compartir la hoja como **"cualquiera con el enlace → Editor"**: quien consiga la URL borra o altera toda tu base de datos | La hoja queda **privada**. La app corre con permisos del dueño y escribe igual |
| 2 | **Contraseñas en texto plano** a la vista de cualquiera | Ingreso con cuenta de Google; sin contraseñas que robar |
| 3 | **No registra RUC ni DNI** → incumple el art. 2 | Ambos campos, obligatorios desde el diseño |
| 4 | **No calcula sobretiempo** → incumple el art. 2 | Cálculo automático de horas extras según la jornada pactada |
| 5 | **Los marcajes se pueden editar** sin dejar rastro | Hoja de marcajes de solo-agregar + bitácora de toda corrección (quién, cuándo, por qué) |
| 6 | **Sin respaldos ni plan de retención** | Copia automática semanal + archivo anual, para cumplir los 5 años |

---

## 6. Plan por fases

### Fase 0 — Preparación *(tú, 2 a 3 horas)*

Nada de esto es técnico, pero sin esto el sistema no sirve.

- [ ] Reunir **RUC** de la empresa y **razón social** exacta
- [ ] Lista de trabajadores: nombre completo, **DNI**, cargo, área, correo Gmail
- [ ] Definir quién está **exceptuado** de marcar (art. 3)
- [ ] Definir **horario de trabajo**, refrigerio y **tolerancia** (ej. 10 min)
- [ ] Dirección exacta del local (para el radio de validación)
- [ ] Decidir quién recibe el resumen diario
- [ ] Crear una **cuenta Gmail de la empresa** — no uses tu cuenta personal

> La cuenta que crea el sistema es la dueña de todo. Si mañana esa persona se va de la empresa, el registro se va con ella. Debe ser una cuenta institucional.

### Fase 1 — Construcción *(yo + tú, 1 día)*

- [ ] Crear la hoja con su estructura
- [ ] Instalar el código (yo lo escribo, tú pegas)
- [ ] Configurar datos de empresa, horarios y ubicación del local
- [ ] Cargar los trabajadores
- [ ] Publicar la app y obtener el enlace
- [ ] Probar tú mismo: marcar, ver el registro, exportar

### Fase 2 — Piloto *(1 semana)*

Aquí es donde se descubren los problemas reales.

- [ ] Elegir **2 o 3 personas** (una de local, una de campo)
- [ ] **Mantener el papel en paralelo** — esta semana es la red de seguridad
- [ ] Cada día: comparar papel contra sistema y anotar diferencias
- [ ] Recoger quejas: ¿el celular viejo lo carga? ¿el GPS demora? ¿hay señal?
- [ ] Ajustar el radio de validación con datos reales

### Fase 3 — Despliegue *(1 semana)*

- [ ] Entregar el **aviso de privacidad** y recoger el **consentimiento firmado** de cada uno
- [ ] Capacitación de 15 minutos con todo el personal
- [ ] Guía de una página, impresa y pegada en el local
- [ ] **Exhibir el horario, refrigerio y tolerancia** en lugar visible (obligación legal)
- [ ] Fijar y comunicar la **fecha de corte** del papel
- [ ] Primera semana completa en digital, con papel de respaldo

### Fase 4 — Operación *(permanente)*

- [ ] Revisar el resumen diario
- [ ] Cierre mensual: exportar a PDF y guardar
- [ ] Verificar el respaldo semanal
- [ ] Archivo anual, conservando **5 años**
- [ ] Guardar el papel viejo — también corre su plazo de 5 años

---

## 7. Riesgos y cómo los cubrimos

| Riesgo | Probabilidad | Plan |
|---|---|---|
| Un trabajador sin batería o sin señal | **Alta** | Registro manual del supervisor, con motivo obligatorio y rastro en bitácora |
| Alguien falsifica su ubicación | Media | Guardar precisión; revisar patrones raros. Ninguna solución de este tipo lo evita del todo |
| La cuenta de Google se pierde o bloquea | Baja / impacto alto | Cuenta institucional + respaldo semanal fuera de Drive |
| Rechazo del personal | **Alta** | Explicar antes que imponer: no es vigilancia, es reemplazar el cuaderno. El piloto ayuda |
| Google cambia o descontinúa algo | Baja | Exportaciones periódicas: tus datos siempre salen en Excel |
| Crecer más allá de 20 empleados | Media | Sheets empieza a quedar corto. Ahí toca migrar; el diseño lo contempla |

---

## 8. Costos

| Concepto | Costo |
|---|---|
| Google Sheets + Apps Script | **S/ 0** |
| Cuenta Gmail de empresa | **S/ 0** |
| Equipos (celular propio) | **S/ 0** |
| **Total para arrancar** | **S/ 0** |

Opcionales, más adelante:

| Concepto | Costo referencial | Cuándo conviene |
|---|---|---|
| Google Workspace | ~US$ 7 por usuario/mes | Si pasas de 20 empleados o quieres dominio propio |
| Tablet fija en el local | S/ 400 – 800 | Si aparece personal sin smartphone |

**Nota sobre el celular personal:** si exiges marcar desde su equipo, evalúa con tu contador o abogado laboral si corresponde alguna asignación por el uso de datos móviles. Es un punto que suele pasarse por alto.

---

## 9. Lo que necesito de ti para empezar

Para pasar a la Fase 1, mándame:

1. **Razón social y RUC**
2. **Lista de trabajadores** — nombre, DNI, cargo, área, correo Gmail
3. **Horario**: entrada, salida, refrigerio, tolerancia
4. **Dirección del local** y quiénes son de campo
5. **Correo de la cuenta institucional** que creaste
6. **Quién recibe** el resumen diario

Con eso genero el código ya configurado con tus datos, y solo tendrás que copiar y pegar siguiendo las instrucciones.

---

## Fuentes

- [D.S. 004-2006-TR — Disposiciones sobre el registro de control de asistencia (LP Derecho)](https://lpderecho.pe/disposiciones-registro-control-asistencia-salida-regimen-laboral-privada-decreto-supremo-004-2006-tr/)
- [Guía de requisitos del D.S. 004-2006-TR](https://iteriastudio.com/guias/ds-004-2006-tr-registro-asistencia/)
- [D.S. 004-2006-TR — Sociedad Nacional de Industrias](https://sni.org.pe/dictan-disposiciones-sobre-el-registro-de-control-de-asistencia-y-de-salida-en-el-regimen-laboral-de-la-actividad-privada-d-s-n-004-2006-tr/)
- [Ley 29733 — Protección de Datos Personales (actualizada)](https://lpderecho.pe/ley-proteccion-datos-personales-ley-29733-actualizada/)
- [Aplicación de la Ley de Protección de Datos a la geolocalización](https://lpderecho.pe/como-aplica-ley-proteccion-datos-personales-geolocalizacion/)
- [Reformas en protección de datos y su impacto laboral — Garrigues](https://www.garrigues.com/en_GB/new/data-protection-evolving-regulation-latin-america-and-their-impact-labor-relations)

> **Aviso:** este documento resume normativa pública con fines de planificación. No es asesoría legal. Antes del despliegue, valida el aviso de privacidad y el consentimiento con un abogado laboralista.
