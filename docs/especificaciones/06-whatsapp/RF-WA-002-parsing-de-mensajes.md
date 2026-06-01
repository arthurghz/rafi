# RF-WA-002: Parsing de mensajes (nombre, RUC, teléfono, ubicación)

| Campo | Valor |
|-------|-------|
| **Módulo** | Mensajería / Notificaciones (WA) |
| **Estado en origen** | ✅ Real |
| **Origen legado** | SYS `libs/selenium1.py` clase `WhatsappControl`: `get_name`, `find_ruc`, `find_phone`, `find_location` (extracción de datos del chat) |
| **Prioridad** | Media |
| **Depende de** | RF-WA-001 (conexión y sesión de mensajería), RF-CLI-003 (consulta de RUC), RF-CLI-004 (normalización de teléfono), RF-DEL-008 (captura de ubicación) |

## 1. Propósito
Extraer automáticamente del contenido de un chat de mensajería los datos del cliente necesarios para
armar un pedido —**nombre, RUC, teléfono y ubicación**— de modo que el operador no tenga que
transcribirlos a mano. Reduce errores de tipeo y acelera la toma de pedidos que llegan por WhatsApp.

## 2. Actores
- **Sistema (servicio de parsing)**: lee el texto del chat y reconoce las entidades. Actor automático
  principal.
- **Operador / Cajero**: recibe los datos detectados, los revisa y confirma o corrige antes de usarlos
  en el pedido (ver RF-WA-003). Roles según `referencia/reglas-de-negocio-transversales.md` (RN-ROL-x).
- **Cliente (mensajería)**: escribe en el chat su nombre, su RUC, su teléfono y comparte su ubicación;
  no interactúa con rafi directamente.

## 3. Historias de usuario
- **Como** cajero **quiero** que el sistema reconozca solo el RUC, el teléfono y la ubicación que el
  cliente escribió en el chat **para** no copiarlos a mano al cargar el pedido.
- **Como** cajero **quiero** que el nombre del contacto se proponga automáticamente **para** identificar
  al cliente sin buscarlo.
- **Como** negocio **quiero** que los datos dudosos queden marcados **para** revisarlos antes de
  facturar o despachar.

## 4. Comportamiento funcional
El servicio recibe el contexto del chat (nombre del contacto + texto de los mensajes del cliente) y
devuelve un objeto con los campos detectados. Para cada campo:

1. **Nombre.** Toma la primera línea con más de un carácter del encabezado del contacto como valor por
   defecto de `nombre_cliente`. Si ese valor es un número (empieza con `+`, contacto no agendado), el
   número pasa a ser el teléfono y el nombre real se intenta recuperar del panel de datos del contacto
   (en el origen, líneas marcadas con `~`); si no hay nombre, queda `SIN NOMBRE`.
2. **RUC.** Primero elimina del texto separadores (espacios, puntos, guiones, guiones bajos) y luego
   busca **secuencias de exactamente 8 dígitos** que no formen parte de un número mayor. Descarta las
   que empiezan por `0` o `+` (para no confundir con teléfonos), elimina duplicados y normaliza cada
   una al formato canónico `XXXXXXXX-X` (8 dígitos + guion + último dígito como verificador). Devuelve
   una **lista** de RUC candidatos.
3. **Teléfono.** Busca patrones de número telefónico en el texto del panel de contacto (admite prefijo
   internacional `+595`, paréntesis, espacios, puntos y guiones como separadores) y toma la primera
   coincidencia. Caso especial: si el nombre del contacto en la cabecera **empieza con `+`**, ese valor
   se usa directamente como teléfono y el nombre real se busca aparte (ver paso 1).
4. **Ubicación.** Recorre los enlaces del chat y conserva los que apuntan a un **enlace de mapa** (en el
   origen, los que contienen el dominio del servicio de mapas), devolviendo por cada uno la URL y la
   imagen de previsualización. Devuelve una **lista** de ubicaciones compartidas.
5. El sistema arma el objeto de datos del cliente con los campos detectados; los no reconocidos quedan
   vacíos. Lo entrega al flujo de creación de pedido desde chat (RF-WA-003) para confirmación del
   operador.

> El parsing **no valida ni persiste** por sí mismo: es reconocimiento de patrones sobre texto libre.
> La validación dura del RUC (RF-CLI-003) y la normalización canónica del teléfono (RF-CLI-004) ocurren
> aguas abajo; la resolución de zona de cobertura a partir de la ubicación ocurre en entrega (RN-DEL-x,
> RF-DEL-008).

## 5. Reglas de negocio
- **RN-1 — Fuente del nombre.** `nombre_cliente` por defecto = primera línea con más de un carácter del
  encabezado del contacto. Si ese valor empieza con `+` (es un número), se usa como teléfono y el nombre
  se recupera del panel del contacto; si no hay, `SIN NOMBRE`. El operador puede sobrescribirlo.
- **RN-2 — Patrón de RUC.** Tras limpiar separadores del texto, se reconocen secuencias de **exactamente
  8 dígitos** (no embebidas en un número mayor). Se descartan las que empiezan con `0` o `+`, se eliminan
  duplicados y se normaliza cada una a `XXXXXXXX-X` (8 dígitos + guion + último dígito como verificador).
  El resultado es una **lista** de candidatos.
- **RN-3 — Validación delegada.** El parsing entrega el RUC con la forma correcta pero **sin validar** el
  dígito verificador (turuc). La validación tributaria y la razón social corresponden a RF-CLI-003 /
  RN-FAC-x; aquí el RUC es un dato a confirmar.
- **RN-4 — Patrón de teléfono.** Se reconoce un número con prefijo internacional opcional (`+595`),
  separadores y agrupaciones de dígitos; se toma la **primera coincidencia**. La reconciliación a una
  forma canónica única (+595) se delega a RF-CLI-004.
- **RN-5 — Patrón de ubicación.** Se reconoce como ubicación todo **enlace de mapa** presente en el chat;
  se devuelve la URL (y su imagen de previsualización) como referencia de entrega (`ubicacion_maps`).
- **RN-6 — Listas y primera coincidencia.** RUC y ubicación se devuelven como **listas** (sin
  duplicados); para nombre y teléfono se toma la **primera coincidencia**. Coincidencias múltiples no se
  concatenan; las descartadas se reportan como conflicto para revisión.
- **RN-7 — Tolerancia a datos parciales.** El parsing nunca aborta por falta de un campo: devuelve los
  detectados y deja vacíos los no reconocidos. La obligatoriedad se evalúa al crear el pedido
  (RF-WA-003 / RF-PED-001), no aquí.
- **RN-8 — La ubicación no determina cobertura.** El parsing solo extrae la referencia geográfica; la
  asignación a una **zona de cobertura configurable** y su costo de envío se resuelven en entrega
  (RN-DEL-x).
- **RN-9 — No persiste.** El resultado es una propuesta para confirmación del operador; no escribe datos
  de cliente ni de pedido hasta confirmarse.

## 6. Datos y entidades
Entrada: nombre del contacto del chat + texto de los mensajes del cliente.

Salida (propuesta de datos de **Cliente** que precarga la cabecera de **Pedido**, ver
`referencia/modelo-de-dominio.md`):

| Campo | Origen del valor | Notas |
|-------|------------------|-------|
| `nombre` / `cliente` | Cabecera del contacto (RN-1) | Editable por el operador. |
| `ruc` | Lista de RUC `XXXXXXXX-X` (RN-2) | Validez por RF-CLI-003 / RN-FAC-x. |
| `telefono` | Primer número detectado (RN-4) | Canon a +595 por RF-CLI-004. |
| `ubicacion_maps` | Lista de enlaces de mapa (RN-5) | Zona/costo por RN-DEL-x. |
| `conflictos[]` | Coincidencias múltiples / datos dudosos (RN-6) | Para revisión del operador. |

No interviene moneda ni montos; los Guaraníes (Gs) entran más adelante en el pedido.

## 7. Estados y transiciones
No aplica. El parsing no cambia estados del pedido; produce datos que alimentan la creación del pedido
(RF-WA-003), donde sí se fija el estado inicial (RN-EST-1).

## 8. Casos borde y manejo de errores
- **Campo ausente:** el patrón no aparece ⇒ el campo se devuelve vacío y el servicio continúa (RN-7).
- **RUC con separadores** (p. ej. `8001234.5-6` o `800 12345`): se limpian los separadores antes de
  buscar la secuencia de 8 dígitos, y se normaliza a `XXXXXXXX-X` (RN-2).
- **RUC con forma válida pero dígito verificador inválido:** se devuelve y se marca como dudoso; la
  verificación dura es de RF-CLI-003 (RN-3).
- **Secuencia de 8 dígitos que empieza con `0` o `+`:** se descarta como RUC (probable teléfono) (RN-2).
- **Varios RUC en el chat:** se devuelven todos (sin duplicados) como lista; el operador elige (RN-6).
- **Contacto no agendado (cabecera es un número):** el número se usa como teléfono y el nombre se intenta
  recuperar del panel; si falta, `SIN NOMBRE` (RN-1).
- **Coincidencias múltiples de teléfono:** se toma la primera; las demás van a `conflictos[]` (RN-6).
- **Ubicación descrita en texto pero sin enlace de mapa:** `ubicacion_maps` queda vacío; el texto se
  conserva como referencia de dirección para el operador (RN-5).
- **Falso positivo numérico:** una secuencia numérica que casualmente cumple el patrón de RUC/teléfono
  puede detectarse por error; por eso el resultado siempre es propuesta editable, nunca dato definitivo
  (RN-9).

## 9. Criterios de aceptación
- [ ] DADO un chat cuyo contacto se llama "COMERCIO X", CUANDO se ejecuta el parsing, ENTONCES
      `nombre_cliente` = "COMERCIO X" (RN-1).
- [ ] DADO un mensaje con `80012345`, CUANDO se ejecuta el parsing, ENTONCES `ruc` contiene
      `80012345-X` normalizado a `XXXXXXXX-X` (RN-2).
- [ ] DADO un mensaje con `800.123.45` u otros separadores, ENTONCES se limpian y se reconoce el RUC de
      8 dígitos (RN-2).
- [ ] DADO una secuencia de 8 dígitos que empieza con `0`, ENTONCES NO se reconoce como RUC (RN-2).
- [ ] DADO un RUC con dígito verificador inválido, ENTONCES se devuelve y se marca como dudoso para
      validar en RF-CLI-003, sin bloquear (RN-3).
- [ ] DADO un mensaje con `+595981123456`, ENTONCES `telefono` se reconoce como número válido (RN-4).
- [ ] DADO un contacto cuya cabecera es `+595981...`, ENTONCES ese valor se usa como teléfono y el nombre
      se busca aparte (RN-1, RN-4).
- [ ] DADO un mensaje con un enlace de mapa, ENTONCES `ubicacion_maps` contiene la URL del enlace (RN-5).
- [ ] DADO un texto sin RUC, teléfono ni ubicación, ENTONCES esos campos quedan vacíos/lista vacía y el
      servicio no falla (RN-7).
- [ ] DADO un texto con dos teléfonos distintos, ENTONCES `telefono` toma el primero y el segundo aparece
      en `conflictos[]` (RN-6).
- [ ] DADO cualquier resultado de parsing, ENTONCES ningún dato se persiste hasta que el operador
      confirma en el pedido (RN-9).

## 10. Fuera de alcance
- Conexión, sesión y comandos de la mensajería → RF-WA-001.
- Armado y confirmación del pedido a partir de los datos detectados → RF-WA-003.
- Consulta de razón social y validación tributaria del RUC → RF-CLI-003 (RN-FAC-x).
- Normalización canónica del teléfono a +595 → RF-CLI-004.
- Resolución de zona de cobertura y costo a partir de la ubicación → RF-DEL-001 / RF-DEL-008.
- Avisos de estado al cliente → RF-WA-004.

## 11. Notas de migración / diferencias con el origen
- **Acoplamiento al DOM de WhatsApp Web.** En el origen (`selenium1.py :: WhatsappControl`) la
  extracción del nombre se hace scrapeando nodos del DOM vía Selenium (`get_name` busca
  `//header//span[@dir="auto"]`), lo que se rompe ante cualquier cambio de maquetado de WhatsApp Web.
  rafi debe **aislar el parsing como servicio puro** que recibe texto + nombre de contacto, independiente
  de la fuente (scraping, API oficial de WhatsApp o carga manual), para que sea testeable sin navegador.
  Nota: RF-WA-001 documenta que el bot productivo usa `whatsapp-web.js` (Puppeteer); este módulo
  Selenium es un camino paralelo/legado a unificar.
- **Patrones cableados en código.** Los reconocedores de RUC, teléfono y ubicación son **expresiones
  regulares fijas** dentro de la clase de scraping. rafi debe externalizarlos como configuración (rango
  de dígitos del RUC, prefijos telefónicos, longitud nacional, dominios de enlaces de mapa aceptados)
  para soportar otros formatos sin tocar código.
- **Regex de RUC frágil.** El patrón del origen (`(?<!\d)\d{8}(?!\d)` tras limpiar separadores) asume
  **exactamente 8 dígitos** de raíz y toma el último dígito como verificador, lo que ignora RUC de
  longitud distinta y captura falsos positivos (cualquier bloque de 8 dígitos del chat). rafi debe
  parametrizar la longitud y, sobre todo, separar **detección** (esta spec) de **validación** del dígito
  verificador (RF-CLI-003 / RN-FAC-x), propagando el estado "dudoso" hasta la UI.
- **Regex de teléfono muy laxa.** El patrón del origen es genérico (`(?:\+\d{1,3})?...\d{1,4}[\s.-]?...`)
  y puede coincidir con casi cualquier secuencia de dígitos, devolviendo la cruda. rafi debe restringirlo
  al formato paraguayo y guardar **una sola forma canónica** (RF-CLI-004) para evitar duplicar clientes
  por formato.
- **Ubicación atada a un proveedor.** El origen solo conserva enlaces que contienen `maps.google.com` y
  devuelve `[href, img_src]`. rafi debe aceptar **cualquier proveedor de mapas configurable** y extraer
  también el par `lat,lon` cuando esté disponible (RF-DEL-008), no solo la URL.
- **Sin manejo de conflictos en el origen.** El código toma siempre la primera coincidencia sin reportar
  ambigüedad. rafi introduce `conflictos[]` para no perder información ni decidir en silencio (RN-6).
- **Código posiblemente muerto / no integrado.** `WhatsappControl` vive como utilidad de scraping en el
  back-office (SYS); su integración real con el flujo de pedidos depende de RF-WA-001/003. En rafi conviene
  decidir explícitamente si se conserva esta vía o se reemplaza por el bot oficial.
