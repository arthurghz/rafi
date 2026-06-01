# RF-CLI-001: Ficha de cliente (alta/edición)

| Campo | Valor |
|-------|-------|
| **Módulo** | Clientes |
| **Estado en origen** | ✅ Real |
| **Origen legado** | SRV `Server.py` acción `new_c` (alta/edición de cliente, ~617-650), `get_clients` (listado, ~414-423), `delete_c` (borrado, ~798-809, ROTO); modelo `models.py:Clientes` (~149-161). SYS `main.py` (pestañas de alta/edición/eliminación de cliente, ~1795-1849), `libs/pedidoTemplate.py:edit_cliente`/`edit_cliente_`/`delete_client` (~122-193), `libs/client.py:get_clients` (~225) |
| **Prioridad** | Alta |
| **Depende de** | RF-USR-001 (sesión), RF-CLI-002 (búsqueda de clientes), RF-CLI-004 (normalización de teléfono); usado por RF-PED-001 |

## 1. Propósito
Registrar, consultar y editar la ficha de un cliente del negocio gastronómico (nombre, teléfono, RUC
y dirección), para reutilizar esos datos al cargar pedidos, contactar al cliente y emitir comprobantes
con datos fiscales. Es la base de datos de contactos sobre la que se apoyan la toma de pedidos
(RF-PED-001), el seguimiento por WhatsApp y la facturación.

## 2. Actores
- **Cajero/Vendedor**: da de alta y edita fichas de cliente durante o antes de la toma de un pedido.
- **Administrador**: ABM completo, incluida la depuración (borrado) de registros.
- **Sistema**: valida, persiste y devuelve el identificador del cliente; difunde el alta/edición a las
  demás terminales.

(Ver roles en `referencia/reglas-de-negocio-transversales.md`.)

## 3. Historias de usuario
- **Como** cajero **quiero** guardar los datos de un cliente nuevo **para** no volver a pedírselos en
  el próximo pedido.
- **Como** cajero **quiero** corregir el teléfono o la dirección de un cliente **para** que el reparto
  y el contacto sean correctos.
- **Como** administrador **quiero** eliminar fichas erróneas o duplicadas **para** mantener la base de
  clientes limpia.

## 4. Comportamiento funcional
Flujo principal (alta):

1. El actor abre la pantalla de gestión de clientes (requiere sesión válida, RF-USR-001).
2. Ingresa los datos de la ficha: **nombre**, **teléfono**, **RUC** (opcional) y **dirección**.
3. Confirma. El sistema crea un registro nuevo y devuelve su **identificador** generado, dejando la
   ficha disponible para asociarla a un pedido (RF-PED-001) y difundiéndola a las demás terminales.

Flujo de edición:

1. El actor selecciona una ficha existente; el formulario se precarga con sus datos.
2. Modifica los campos y confirma.
3. El sistema localiza la ficha **por su identificador** y reemplaza los cuatro campos editables.

En el sistema de origen, el alta y la edición conviven en **una misma acción** (`new_c`): si llega sin
identificador (`id_clientes == None`) crea; si llega con identificador, actualiza esa ficha. Existe
además captura "al vuelo" durante la toma de pedido: pueden cargarse datos mínimos (nombre y teléfono)
y completarse luego (ver RF-PED-001).

## 5. Reglas de negocio
- **RN-1:** Una ficha de cliente se compone de **nombre, teléfono, RUC (opcional) y dirección** (ver
  entidad Cliente en `referencia/modelo-de-dominio.md`).
- **RN-2:** El teléfono es el principal medio de contacto y seguimiento; **debería ser obligatorio**
  (el origen lo permite vacío; ver sección 11). Se normaliza a +595 (RF-CLI-004).
- **RN-3:** El RUC es **opcional** y sólo se exige cuando el pedido se factura con datos fiscales
  (RN-FAC-1); puede autocompletarse vía consulta turuc (RF-CLI-003).
- **RN-4:** El alta devuelve el **identificador único** del cliente creado, para asociarlo de inmediato
  a un pedido (RF-PED-001).
- **RN-5:** La edición localiza la ficha **por su identificador** y reemplaza la totalidad de los
  campos editables (nombre, teléfono, RUC, dirección).
- **RN-6:** El listado de clientes se devuelve ordenado por nombre (el origen `get_clients` ordena por
  nombre **descendente** `Clientes.nombre.desc()`; rafi debería usar ascendente por defecto, ver
  sección 11).
- **RN-7:** Sólo los roles con permiso (Administrador y Cajero, ver RN-ROL-4) pueden crear/editar
  fichas; el borrado debería restringirse al Administrador (ver sección 11).
- **RN-8:** El borrado de una ficha **no debe romper la integridad referencial** con los pedidos
  asociados: rafi debe optar por borrado lógico o impedir el borrado si hay pedidos (ver sección 11).

## 6. Datos y entidades
Escribe y lee la entidad **Cliente** (`models.py:Clientes`, tabla `clientes`). Campos del origen:
`id_clientes` (PK), `nombre`, `ruc` (nullable), `telefono` (nullable), `direccion` (nullable). Ver
`referencia/modelo-de-dominio.md`.

- **Obligatorios (recomendado en rafi):** nombre, teléfono. **Opcionales:** RUC, dirección.
- **Relación:** el pedido referencia al cliente al crearse (RF-PED-001); el origen guarda el nombre
  desnormalizado en `Pedidos.cliente` además de poder usar la ficha.
- **Faltantes a agregar en rafi:** marca de tiempo de alta, zona de cobertura asociada (RN-DEL-x),
  dirección estructurada y soporte de múltiples direcciones por cliente.

## 7. Estados y transiciones
La ficha de cliente **no tiene máquina de estados** (a diferencia del pedido). Si rafi adopta borrado
lógico (RN-8), el único estado relevante sería **activo / dado de baja**. No aplica el ciclo de vida de
pedidos (RF-PED-003).

## 8. Casos borde y manejo de errores
- **Edición de ficha inexistente:** si el identificador no corresponde a ningún cliente, la
  actualización no afecta filas; el sistema debe informar "no encontrado" y **no** reportar éxito (en
  el origen no se distingue del éxito; ver sección 11).
- **Datos mínimos faltantes:** sin nombre o sin teléfono, rechazar con mensaje de validación (el origen
  no valida; ver sección 11).
- **Cliente duplicado:** ante un teléfono ya existente, advertir y ofrecer reutilizar la ficha (el
  origen permite duplicados; ver sección 11).
- **RUC con formato inválido:** rechazar o normalizar antes de usarlo en facturación (RN-FAC-1).
- **Error de persistencia / desconexión:** responder con estado de error; la UI no debe dar por
  exitosa la operación.

## 9. Criterios de aceptación
- [ ] DADO nombre y teléfono válidos, CUANDO el actor confirma el alta, ENTONCES se crea la ficha y se
      devuelve su identificador único.
- [ ] DADO una ficha existente, CUANDO el actor edita sus campos y confirma, ENTONCES se actualiza esa
      ficha por su identificador y se conservan sus relaciones con pedidos.
- [ ] DADO un alta sin teléfono, CUANDO se intenta confirmar, ENTONCES el sistema lo rechaza con
      mensaje de validación (RN-2).
- [ ] DADO el listado de clientes, CUANDO se consulta, ENTONCES se devuelve ordenado por nombre de
      forma consistente (RN-6).
- [ ] DADO un cliente con identificador válido, CUANDO un administrador solicita su borrado, ENTONCES
      se elimina (o se marca inactivo) **el registro correcto**, sin afectar otros ni dejar pedidos
      huérfanos (RN-8).
- [ ] DADO una edición sobre un identificador inexistente, CUANDO se confirma, ENTONCES el sistema
      informa "no encontrado" y no reporta éxito.

## 10. Fuera de alcance
- Búsqueda y filtrado de clientes → RF-CLI-002.
- Consulta de RUC online (razón social) → RF-CLI-003.
- Normalización de teléfono (+595) y de texto → RF-CLI-004.
- Uso del cliente al crear/editar un pedido → RF-PED-001 / RF-PED-004.
- Facturación electrónica fiscal (SIFEN) → fuera del origen (Aspiracional).

## 11. Notas de migración / diferencias con SGLG
- **Bug crítico de borrado (`delete_c`, Server.py ~798-808) — el cliente seleccionado normalmente NO
  se elimina.** La acción itera `for x in lista` sobre `message['id_clientes']`, pero el back-office
  (`main.py:eliminar_clientes`, ~1805-1810) envía como `id_clientes` el resultado de
  `self.tabla_cli.selection()`: los **identificadores de fila del widget de tabla (Tkinter), no los
  `id_clientes` reales** de la base. El `DELETE FROM clientes WHERE id_clientes = <iid_de_UI>` no
  coincide con ningún registro real (o con uno equivocado), pero la respuesta igual devuelve
  `state: 200`. Además la consulta se arma por **interpolación de string** (`f"...= {x}"`), con riesgo
  de **inyección SQL** y sin manejo de error. La variante de back-office
  (`pedidoTemplate.delete_client`) borra por coincidencia de los cuatro campos de texto (frágil: puede
  borrar varios o ninguno) y tampoco contempla integridad referencial. rafi debe reimplementar el
  borrado con el **identificador real**, **parámetros ligados**, respuesta que **refleje filas
  afectadas**, transacción atómica e integridad referencial (RN-8: borrado lógico o impedir si hay
  pedidos).
- **Alta y edición unificadas en `new_c`:** el servidor decide crear o editar según `id_clientes`. Las
  dos vías usan ORM atómico (correcto), pero conviene **separar** "crear" de "editar" en rafi (como en
  RF-PED-001).
- **Edición duplicada y por valores antiguos en el back-office:** `pedidoTemplate.edit_cliente` y
  `edit_cliente_` son casi idénticas (código duplicado/muerto); la primera arma el `WHERE` por
  coincidencia exacta de los **cuatro valores anteriores** (no por id), por lo que falla si algún dato
  ya cambió y puede afectar varias filas. Editar **por identificador**.
- **Orden de listado contraintuitivo:** `get_clients` ordena por nombre **descendente**; rafi debería
  usar ascendente por defecto y permitir configurarlo (RN-6).
- **Sin validación de entrada:** alta y edición persisten los cuatro campos sin validar obligatoriedad
  ni formato (nombre/teléfono vacíos, RUC sin formato). Validar en backend (RN-2, RN-3).
- **Sin deduplicación:** no hay control de clientes repetidos por teléfono; normalizar teléfono
  (RF-CLI-004) y detectar duplicados.
- **La edición no distingue "no encontrado":** un `UPDATE` sin filas afectadas igual reporta éxito;
  inspeccionar filas afectadas.
- **Edición acoplada a la UI y en hilos sueltos:** la edición vive en `pedidoTemplate.py` mezclada con
  la plantilla de pedido y se dispara en hilos (`edit_cliente_thread`) sin manejo de error ni
  confirmación. Separar la lógica de cliente del armado de pedido y hacerla transaccional.
- **Modelo de datos pobre:** la tabla `clientes` sólo guarda `nombre`, `ruc`, `telefono`, `direccion`;
  agregar marca de tiempo de alta, zona de cobertura (RN-DEL-x), dirección estructurada y múltiples
  direcciones.
- **Sin control de roles a nivel de servicio:** las acciones de cliente no verifican rol; restringir
  alta/edición y borrado por rol (RN-7, RN-ROL-4).
- **UI legada de escritorio:** el origen sólo tiene una UI de escritorio (Tkinter, `sglg-system`)
  acoplada al flujo de pedido; rafi debe rediseñar la ficha como pantalla propia.
