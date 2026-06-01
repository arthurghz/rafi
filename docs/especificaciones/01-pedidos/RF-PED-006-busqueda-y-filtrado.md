# RF-PED-006: Búsqueda y filtrado de pedidos

| Campo | Valor |
|---|---|
| **Módulo** | 01-pedidos |
| **Estado en origen** | ✅ Real |
| **Origen legado** | `sglg-system/main.py` (`buscador`, ~1132-1200, manejador `Ctrl+F`); `sglg-app/.../providers/socket_provider.dart` (`getPedidosFiltered`, ~52-66) + `sglg-app/.../screens/listaPedidos.dart` (campo de búsqueda y toggle "En frente") |
| **Prioridad** | Media |
| **Depende de** | RF-PED-001 (creación de pedido), RF-PED-002 (listado/tablero de pedidos) |

---

## 1. Resumen

Permite localizar pedidos dentro del listado activo mediante un cuadro de búsqueda de texto libre y filtros rápidos, sin recargar ni consultar el servidor: el filtrado se aplica en cliente sobre el conjunto de pedidos ya cargado en pantalla.

La búsqueda es **textual, parcial y sin distinción de mayúsculas/minúsculas (case-insensitive)**, y opera sobre los datos identificatorios del pedido. **El alcance de los campos difiere entre superficies en el origen** (deuda a unificar, §11):

- **Escritorio (caja/recepción):** el buscador filtra únicamente por **nombre del cliente** y dentro de la **pestaña/estado actualmente seleccionado** del tablero. Internamente compila el término como expresión regular y, además, **trata los espacios como un OR**: `"juan ana"` localiza pedidos cuyo nombre contenga `"juan"` **o** `"ana"`.
- **App móvil (reparto/operación):** el filtro retiene los pedidos cuyo **nombre del cliente o dirección** contengan el término (subcadena, case-insensitive).

Se complementa con un **filtro de despacho** ("En frente" / retiro en local) que restringe el resultado a los pedidos marcados como retiro/consumo en local.

Los criterios son **combinables**: el texto buscado y el filtro de despacho se aplican en conjunto (AND lógico), reduciendo progresivamente la lista visible.

En rafi esta capacidad se generaliza a un **filtrado configurable de pedidos** aplicable a cualquier negocio gastronómico, conservando la inmediatez (filtrado en cliente) y agregando los huecos que el origen no cubre (ver §11).

---

## 2. Actores

- **Cajero / Recepcionista:** busca un pedido por nombre o dirección para consultarlo, modificarlo o cobrarlo. (rol RN-ROL-1)
- **Operador de mostrador:** filtra los pedidos "en frente" (retiro/consumo en local) para atender la cola del mostrador. (rol RN-ROL-1)
- **Repartidor / Operador móvil:** desde la app, busca el pedido a entregar por nombre del cliente o por dirección. (rol RN-ROL-3)
- **Encargado / Supervisor:** usa la búsqueda para auditar o localizar un pedido puntual durante el turno. (rol RN-ROL-2)

Ver matriz completa de roles y permisos en `referencia/reglas-de-negocio-transversales.md` (RN-ROL-1…RN-ROL-n).

---

## 3. Precondiciones

- PRE-1: Existe una sesión de turno abierta y el usuario está autenticado con un rol con permiso de visualización de pedidos (RN-SES-1, RN-ROL-1).
- PRE-2: El listado/tablero de pedidos (RF-PED-002) ya está cargado en pantalla; la búsqueda opera sobre ese conjunto en memoria, no dispara una consulta nueva al servidor.
- PRE-3: Cada pedido en el conjunto posee, como mínimo, los campos sobre los que se filtra: nombre de cliente, dirección de entrega y la marca de tipo de despacho (entrega a domicilio vs. en frente / retiro en local).

---

## 4. Flujo principal

### 4.1 Búsqueda por texto (escritorio)

1. El usuario, situado en el tablero de pedidos, invoca el buscador mediante el atajo de teclado (`Ctrl+F` en el origen) o el campo de búsqueda visible.
2. El sistema muestra un cuadro de entrada de texto vacío con el foco activo.
3. El usuario escribe un término (fragmento del nombre del cliente).
4. A cada cambio del término, el sistema **recalcula la lista visible en cliente**: conserva los pedidos de la **pestaña/estado actual** cuyo nombre de cliente contenga el término (comparación parcial, case-insensitive). Los **espacios se interpretan como OR** (RN-3): cada palabra es una alternativa de coincidencia.
5. La lista resultante se muestra conforme al orden vigente del tablero (RF-PED-002); el conteo visible se actualiza.
6. Al limpiar el término (o al cambiar de pestaña, que limpia el cuadro en el origen), se restaura la lista completa de esa pestaña (sujeta a los demás filtros activos).

### 4.2 Búsqueda por texto (app móvil)

1. El operador abre la lista de pedidos en la app.
2. Escribe un término en el campo de búsqueda.
3. `getPedidosFiltered` (origen, `socket_provider.dart`) recorre la lista cargada y retiene los pedidos cuyo **nombre** o **dirección** contengan el término (case-insensitive, coincidencia parcial). Si el toggle "En frente" está activo, primero restringe a los pedidos con `busca = true` y luego aplica el texto. La vista se actualiza de forma reactiva.

### 4.3 Filtro de despacho "En frente" / retiro en local

1. El usuario activa el toggle "En frente" (retiro/consumo en local).
2. El sistema restringe la lista a los pedidos marcados como retiro/consumo en local (en el origen, el toggle equivale a filtrar por la marca `busca = true`).
3. Si además hay un término de texto activo, ambos criterios se aplican en conjunto (AND): el resultado son los pedidos "en frente" cuyo nombre o dirección coinciden con el texto.

### 4.4 Combinación y limpieza

1. Texto + filtro de despacho son combinables y acumulativos.
2. Al desactivar el toggle y vaciar el texto, la lista vuelve al estado completo del tablero.

---

## 5. Flujos alternativos y de excepción

- **A1 — Sin coincidencias:** si ningún pedido satisface los criterios, la lista queda vacía y el sistema muestra un estado vacío explícito ("Sin resultados"), no un error.
- **A2 — Término con espacios o acentos:** el origen hace una comparación de subcadena directa (case-insensitive) sin normalizar acentos ni recortar espacios; un término con acento o espacio extra puede no coincidir (ver deuda en §11, RF-rafi a mejorar).
- **A3 — Lista no cargada aún:** si el tablero todavía no terminó de cargar (PRE-2 no cumplida), la búsqueda opera sobre el conjunto parcial disponible; al completar la carga el filtro se reaplica.
- **E1 — Pedido sin nombre o sin dirección:** los campos nulos/vacíos simplemente no producen coincidencia para ese pedido en el criterio correspondiente; no se genera excepción.
- **E2 — Cambio de turno / cierre de sesión:** al cerrar el turno (RN-SES) el conjunto de pedidos se reinicia; cualquier filtro activo se descarta junto con la lista.

---

## 6. Reglas de negocio

- **RN-1 (Filtrado en cliente):** la búsqueda y los filtros se resuelven sobre el conjunto de pedidos ya cargado en memoria; no disparan una consulta al servidor por cada pulsación. Es instantánea y funciona aun con conectividad degradada una vez cargada la lista.
- **RN-2 (Campos de búsqueda textual):** el conjunto de campos depende de la superficie en el origen. **App:** nombre del cliente **o** dirección de entrega (coincidencia en cualquiera incluye el pedido). **Escritorio:** sólo nombre del cliente. rafi debe **unificar** ambos comportamientos en un único conjunto de campos configurable (§11).
- **RN-3 (Coincidencia parcial):** se busca por subcadena ("contiene"), no por igualdad exacta ni por prefijo. `"mar"` localiza "María" y "Del Mar". En el escritorio, el término se compila como expresión regular y **los espacios se interpretan como OR** (`"juan ana"` → `"juan"` OR `"ana"`); en la app es subcadena literal.
- **RN-4 (Insensible a mayúsculas):** la comparación es case-insensitive; `"MARÍA"`, `"maría"` y `"MaRía"` son equivalentes (el escritorio lo logra pasando término y dato a mayúsculas).
- **RN-5 (Filtro de despacho "en frente"):** el toggle restringe el resultado a los pedidos de retiro/consumo en local (marca de despacho local; en origen `busca = true`). Es independiente del término de texto.
- **RN-6 (Combinabilidad / AND entre criterios):** cuando hay texto y filtro de despacho activos simultáneamente, el resultado es la intersección (AND); en el origen (app) primero se aplica el filtro `busca` y luego el texto. El OR de RN-2/RN-3 aplica sólo dentro del criterio textual.
- **RN-7 (Alcance por pestaña/estado — escritorio):** el buscador de escritorio sólo considera los pedidos de la **pestaña/estado seleccionado** (`estado == posicion_tabla`: en espera / despacho / entregado). Cambiar de pestaña limpia el término de búsqueda.
- **RN-8 (Orden preservado):** el filtrado no reordena; respeta el orden vigente del tablero de pedidos (RF-PED-002). Filtrar es ocultar, no reordenar.
- **RN-9 (Reversibilidad):** limpiar el texto y/o desactivar los filtros restaura inmediatamente el conjunto completo, sin recargar datos.
- **RN-10 (Alcance al turno actual):** la búsqueda opera sobre los pedidos del turno/sesión vigente cargados en pantalla; no consulta el histórico de turnos anteriores (RN-SES). La búsqueda histórica es un hueco a cubrir en rafi (§11).

> Los valores y catálogos transversales (tipos de despacho, estados, roles, sesión) se definen en `referencia/reglas-de-negocio-transversales.md`: tipos/estados de despacho (RN-DEL-x, RN-EST-x), roles (RN-ROL-x), sesión/turno (RN-SES-x). No se duplican aquí.

---

## 7. Datos y modelo

Campos del pedido involucrados en el filtrado (ver `referencia/modelo-de-dominio.md`, entidad **Pedido**):

| Campo | Uso en la búsqueda |
|---|---|
| `cliente.nombre` | Criterio textual en ambas superficies (RN-2, RN-3, RN-4) |
| `entrega.direccion` | Criterio textual sólo en la app del origen (RN-2) |
| `estado` del pedido (pestaña) | Acota la búsqueda de escritorio a la pestaña activa (RN-7) |
| marca de tipo de despacho (domicilio / en frente-retiro local; origen `busca`) | Filtro de despacho (RN-5) |
| orden de listado | Preservado tras filtrar (RN-8) |

No introduce entidades ni campos nuevos: consume los ya definidos por RF-PED-001 / RF-PED-002 y la entidad **Pedido** del modelo de dominio.

---

## 8. Interfaz de usuario

- **Escritorio:** cuadro de búsqueda accesible por atajo de teclado (`Ctrl+F` en origen) y/o visible en la barra del tablero; foco automático al abrir; actualización del resultado a medida que se escribe (filtrado incremental). Toggle/control para "En frente" (retiro local).
- **App móvil:** campo de búsqueda en la cabecera de la lista de pedidos; actualización reactiva; toggle "En frente".
- **Estado vacío:** mensaje "Sin resultados" cuando ningún pedido coincide (A1).
- **Indicador de filtro activo:** debe ser evidente que la lista está filtrada (p. ej. conteo "N de M") y ofrecer una acción de limpieza rápida (RN-9). En el origen este indicador es débil/ausente (§11).

---

## 9. Integraciones

No requiere integraciones externas. Opera íntegramente en cliente sobre datos locales en memoria. No invoca Bancard, WhatsApp, ni servicios de RUC/turuc (ver `referencia/reglas-de-negocio-transversales.md`, RN-INT-x). Es independiente del canal de origen del pedido.

---

## 10. Criterios de aceptación

- **CA-1 (texto por nombre):** DADO un tablero con un pedido de cliente "María González", CUANDO el usuario busca `"mar"`, ENTONCES ese pedido aparece en la lista filtrada. (RN-2, RN-3)
- **CA-2 (texto por dirección, app):** DADO un pedido con dirección "Av. España 123", CUANDO el usuario busca `"españa"` en la app, ENTONCES el pedido aparece. (RN-2)
- **CA-3 (case-insensitive):** DADO un pedido de "María", CUANDO el usuario busca `"MARÍA"` o `"maría"`, ENTONCES en ambos casos el pedido aparece. (RN-4)
- **CA-4 (espacios como OR, escritorio):** DADO pedidos de "JUAN" y de "ANA", CUANDO en escritorio se busca `"juan ana"`, ENTONCES aparecen ambos pedidos. (RN-3)
- **CA-5 (alcance por pestaña, escritorio):** DADO un pedido "JUAN" en la pestaña "Entregado" y otro "JUAN" en "En espera", CUANDO se busca `"juan"` estando en "En espera", ENTONCES sólo aparece el de "En espera". (RN-7)
- **CA-6 (sin coincidencias):** DADO un término que no coincide con ningún pedido, ENTONCES la lista queda vacía con estado "Sin resultados", sin error. (A1)
- **CA-7 (filtro en frente):** DADO un conjunto con pedidos de domicilio y de retiro local, CUANDO el usuario activa "En frente", ENTONCES sólo se muestran los de retiro/consumo en local. (RN-5)
- **CA-8 (combinación AND):** DADO el filtro "En frente" activo y el término `"juan"`, ENTONCES se muestran únicamente los pedidos en frente cuyo nombre (o dirección, en app) contienen `"juan"`. (RN-6)
- **CA-9 (orden preservado):** DADO un orden de tablero establecido, CUANDO se filtra, ENTONCES los pedidos visibles conservan el orden previo. (RN-8)
- **CA-10 (reversibilidad):** DADO un filtro activo, CUANDO el usuario limpia el texto y desactiva el toggle, ENTONCES se restaura la lista completa sin recargar. (RN-9)
- **CA-11 (sin llamada al servidor):** DADO un conjunto cargado, CUANDO el usuario escribe en el buscador, ENTONCES no se realiza ninguna consulta al servidor por carácter. (RN-1)
- **CA-12 (alcance al turno):** DADO un pedido de un turno anterior ya cerrado, CUANDO el usuario busca su nombre, ENTONCES no aparece, porque la búsqueda sólo abarca el turno vigente cargado. (RN-10)

---

## 11. Notas de migración

**Comportamiento real verificado en el origen (según código):**
- Escritorio (`sglg-system/main.py`, método `buscador`, ~1132-1200): manejador de `Ctrl+F` que filtra el tablero en cliente; **sólo** busca por `pedido.cliente` (nombre), **acotado a la pestaña/estado activo** (`estado == posicion_tabla`). Pasa el término a mayúsculas, **reemplaza espacios por `|`** y lo compila como regex (`re.compile`), de modo que los espacios actúan como OR. Cambiar de pestaña limpia el cuadro (`busqueda_lista.delete`).
- App (`socket_provider.dart`, `getPedidosFiltered`, ~52-66): filtra por nombre **o** dirección, case-insensitive; el toggle "En frente" filtra primero por la marca `busca = true` y luego aplica el texto. La UI (campo y toggle) vive en `listaPedidos.dart`.

**Deuda técnica / huecos a corregir en rafi:**
1. **Conjuntos de campos divergentes entre superficies:** escritorio busca sólo por nombre; la app por nombre o dirección. rafi debe **unificar** la semántica en un único conjunto de campos de búsqueda configurable (RN-2).
2. **Regex sin escapar (riesgo en escritorio):** el escritorio compila el término del usuario directamente como expresión regular; caracteres especiales (`(`, `[`, `*`, `+`…) pueden romper la búsqueda o producir coincidencias inesperadas. rafi debe escapar la entrada o usar comparación de subcadena literal con una semántica de OR explícita y segura.
3. **Búsqueda sólo en turno vigente:** el origen filtra exclusivamente sobre la lista en memoria del turno actual; no existe búsqueda en el histórico. rafi debería ofrecer una búsqueda histórica (por servidor, con paginación) además del filtrado en cliente — ver RF-PED-002 y un futuro requerimiento de consulta histórica.
4. **Número mágico de despacho:** el toggle "En frente" se ata a una bandera booleana `busca` con semántica poco clara y acoplada al rubro original. rafi debe modelarlo como **tipo de despacho configurable** (domicilio / retiro en local / consumo en local), referenciando RN-DEL-x, en lugar de un booleano cableado.
5. **Sin normalización de texto:** la comparación no recorta espacios ni normaliza acentos (A2). rafi debería normalizar (trim + plegado de acentos/diacríticos) para que `"maria"` coincida con `"María"`.
6. **Campos de búsqueda limitados:** rafi debería permitir **campos de búsqueda configurables** (p. ej. número de pedido, teléfono del cliente, RUC) según el negocio.
7. **Indicador de filtro débil:** no hay un indicador claro de "lista filtrada" ni un botón de limpieza universal en escritorio; conviene estandarizarlo (§8).
8. **Lógica duplicada entre superficies:** escritorio (Python) y app (Dart) reimplementan el filtrado por separado, con criterios distintos y riesgo de divergencia. rafi debería centralizar la semántica de búsqueda (mismas reglas RN-2…RN-7) en una capa compartida o documentada como contrato único.
9. **Filtro de estado parcial:** el escritorio sólo segmenta por la pestaña de estado general (en espera / despacho / entregado), no por **etapa de preparación** (RN-EST-x del pipeline configurable). rafi debería incorporar filtros por estado y por etapa como complemento natural de esta funcionalidad.
