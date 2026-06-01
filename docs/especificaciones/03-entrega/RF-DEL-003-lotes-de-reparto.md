# RF-DEL-003: Agrupación de pedidos en lotes de reparto

| Campo | Valor |
|-------|-------|
| **Módulo** | Entrega y Logística |
| **Estado en origen** | ✅ Real |
| **Origen legado** | SRV `Server.py` acciones `add_to_new_cluster` (L693-720) y `add_to_cluster` (L722-746); estructura viva `DELIVERY_LOTES` (= `delivery_lote` en Redis) `{clave_lote: [id_pedidos]}` con **índice inverso** `DELIVERY_LOTES_MATRIX` (`id_pedido → clave_lote`) regenerado por `utils.generate_matrix` (utils.py L140) y limpiado en borrado por `utils.sacar_de_cluster` (utils.py L147); rehidratado con `get_from_redis('delivery_lote')` (L230) y difundido en `get_all` (L412). KIT y APP renderizan los lotes con su clave abreviada (`L1`, `L2`, …) |
| **Prioridad** | Media |
| **Depende de** | RF-PED-003 (estados del pedido), RF-DEL-001 (modalidad a domicilio / costo de envío), RF-DEL-004 (asignación de repartidor), RF-PED-005 (eliminación libera el lote), RF-PED-007 (sincronización en tiempo real), RF-USR-001 (sesión) |

## 1. Propósito
Permitir agrupar varios pedidos de entrega a domicilio en un **lote de reparto** para que un mismo
repartidor los lleve juntos en una sola salida, optimizando viajes cuando los destinos son cercanos o
salen al mismo tiempo. Sirve al encargado de despacho/logística para coordinar tandas de reparto.

## 2. Actores
- **Administrador / Encargado de despacho:** crea lotes y agrega pedidos a un lote existente. Actor principal.
- **Cajero/Vendedor:** puede agrupar pedidos según la operación del negocio.
- **Repartidor:** consume el lote (ve los pedidos agrupados) al salir a repartir.
- **Sistema:** mantiene la estructura de lotes en el estado vivo de la jornada, regenera el índice
  inverso y difunde los cambios a todas las terminales (back-office, KIT, APP).

(Ver roles en `referencia/reglas-de-negocio-transversales.md`, RN-ROL-1..4.)

## 3. Historias de usuario
- **Como** encargado de despacho **quiero** agrupar varios pedidos cercanos en un lote **para** que un
  repartidor los entregue en un solo viaje.
- **Como** encargado **quiero** agregar un pedido a un lote ya iniciado **para** sumar entregas que
  van en la misma dirección sin crear otra tanda.
- **Como** repartidor **quiero** ver los pedidos de mi lote juntos y con un nombre corto reconocible
  **para** organizar la ruta de entrega.

## 4. Comportamiento funcional

El estado de lotes vive como estructura en tiempo real (no es una tabla): un diccionario
`{clave_lote: [id_pedido, …]}` más un **índice inverso** que mapea cada `id_pedido` a la `clave_lote`
en la que está. Ver `referencia/modelo-de-dominio.md` → "Lote de reparto (`delivery_lote`)". El origen
expone **dos** acciones de usuario sobre esta estructura: crear un lote nuevo (`add_to_new_cluster`) y
agregar a un lote existente (`add_to_cluster`).

**Flujo A — crear un lote nuevo con un pedido (`add_to_new_cluster`):**
1. El encargado selecciona un pedido de entrega a domicilio.
2. Dispara "crear lote nuevo".
3. El sistema:
   - Genera una **clave de lote** nueva: si no hay lotes, `L1`; si ya existen, toma la última clave y
     la incrementa (`L` + (número de la última clave + 1)) — ver RN-4.
   - Si el pedido ya estaba en otro lote, lo **retira** de ese lote antes de crear el nuevo (RN-2).
   - Crea la entrada `delivery_lote[clave] = [id_pedido]`.
   - **Regenera** el índice inverso (`generate_matrix`) y persiste la estructura (RN-3).
   - **Difunde** el cambio a todas las terminales (RF-PED-007, vía `let_to_know`): el pedido se
     muestra como parte de ese lote en back-office, KIT y APP.

**Flujo B — agregar un pedido a un lote existente (`add_to_cluster`):**
1. El encargado elige un pedido y un **lote destino** existente (identificado por su clave).
2. Dispara "agregar a lote".
3. El sistema:
   - Si el pedido ya está en otro lote, lo **retira** de su lote actual (RN-2): un pedido pertenece a
     un solo lote a la vez.
   - Agrega `id_pedido` a `delivery_lote[clave_destino]` (si la clave no existiera, en el origen la
     crea con ese pedido — ver §11, RN-5).
   - Regenera el índice inverso y persiste la estructura.
   - Difunde el cambio a las terminales.

**Liberación implícita:** no hay una acción de usuario dedicada a "quitar del lote". Un pedido sale
de su lote (a) al re-agruparlo en otro lote (RN-2) o (b) al **eliminarse el pedido** (RF-PED-005) o
procesarse desde el bot, casos que invocan `utils.sacar_de_cluster` para retirarlo de su lote actual.

**Visualización (KIT / APP):** los pedidos de un mismo lote se muestran agrupados, identificados por
su **clave abreviada** (`L1`, `L2`, …) para que sea reconocible de un vistazo en pantallas pequeñas.
La agrupación es visual: cada pedido conserva su número, cliente y dirección.

**Despacho del lote:** al asignarse el lote a un repartidor (RF-DEL-004) y salir a reparto, los
pedidos del lote pasan al flujo de tránsito (RF-PED-003, `estado=2`). La asignación de repartidor y
el envío de datos al repartidor por mensajería se especifican en RF-DEL-004 y RF-WA-003.

## 5. Reglas de negocio
- **RN-1:** Un **lote** es un conjunto de pedidos de entrega a domicilio agrupados para salir juntos:
  `delivery_lote = {clave_lote: [id_pedido, …]}`.
- **RN-2:** Un pedido pertenece **a lo sumo a un lote a la vez**. Antes de agregarlo a un lote (nuevo
  o existente), si ya figura en otro, se lo **retira** del anterior usando el índice inverso para
  localizarlo.
- **RN-3:** El sistema mantiene un **índice inverso** `id_pedido → clave_lote` (`DELIVERY_LOTES_MATRIX`)
  para resolver a qué lote pertenece un pedido (usado por la verificación de RN-2). En el origen se
  **regenera por completo** tras cada cambio (`generate_matrix`).
- **RN-4:** La **clave de lote** es un identificador secuencial con prefijo `L`: el primero es `L1` y
  cada nuevo lote toma `L` + (número de la última clave existente + 1). (En rafi la clave puede ser
  cualquier identificador opaco; el prefijo `L` es sólo una convención de presentación, RN-7.)
- **RN-5:** Crear un lote (`add_to_new_cluster`) deja el pedido como primer y único integrante.
  Agregar a un lote (`add_to_cluster`) espera una clave **existente**; en el origen, si la clave no
  existe, la crea con ese pedido (comportamiento a endurecer — ver §11).
- **RN-6:** Sólo deben agruparse pedidos cuya **modalidad sea entrega a domicilio** (RF-DEL-001);
  retiro en local y consumo en el local no participan de lotes de reparto.
- **RN-7:** El nombre mostrado del lote en las terminales es su **clave abreviada** (`L1`, `L2`, …),
  forma de presentación derivada de la clave interna usada para indexar.
- **RN-8:** Todo cambio en la estructura de lotes se **difunde en tiempo real** a todas las terminales
  (RF-PED-007): el origen lo hace con `send_to` (al emisor) + `let_to_know` (a los demás). El estado
  vigente también se entrega al reconectar dentro de `get_all` (campo `delivery_lote`).
- **RN-9:** La estructura de lotes es **estado vivo de la jornada**: se reinicia con el cierre de día
  (RF-CFG-004, `set_to_redis('delivery_lote', {})`), igual que el resto del estado operativo.
- **RN-10:** Un pedido se libera de su lote sin acción de usuario dedicada cuando se **elimina**
  (RF-PED-005) o se procesa desde el bot, vía `utils.sacar_de_cluster` (RN-2 aplicada al borrado).

## 6. Datos y entidades
Lee/escribe la **estructura operativa Lote de reparto (`delivery_lote`)**: `{clave_lote: [id_pedido]}`
más el índice inverso `id_pedido → clave_lote`. Ver `referencia/modelo-de-dominio.md` → "Estructuras
operativas (estado vivo de la jornada)". En el origen vive en Redis (`set_to_redis`/`get_from_redis`)
y se rehidrata al iniciar el servidor.

Lee del **Pedido** (`Pedidos`): `id_pedidos`, modalidad (`para`, para validar RN-6), `cliente` y
`ubicacion`/`ubicacion_maps` (para mostrar en la vista agrupada), `asignado` (al despachar el lote,
RF-DEL-004). **No modifica campos persistidos del pedido**: la pertenencia a un lote es estado vivo,
no una columna del pedido.

Campos mínimos para operar: `id_pedido` válido; para `add_to_cluster`, una `clave_lote` (`key`)
destino.

## 7. Estados y transiciones
Esta funcionalidad **no** cambia por sí misma el `estado` ni la etapa de preparación
(`estado_cocina`) del pedido: sólo administra su pertenencia a un lote (estado vivo). El cambio de
`estado` a "en tránsito" (`estado=2`) ocurre al despachar el lote/repartidor (RF-DEL-004 +
RF-PED-003, RN-EST-5). La pertenencia a lote evoluciona así:

- Sin lote → en lote nuevo (`add_to_new_cluster`).
- En lote A → en lote B (`add_to_cluster` / `add_to_new_cluster`, retirando de A por RN-2).
- En lote → sin lote (al eliminarse el pedido vía `sacar_de_cluster`, RN-10; o al cierre de jornada, RN-9).

## 8. Casos borde y manejo de errores
- **Pedido ya en un lote:** al agregarlo a otro, se lo retira del anterior (RN-2); no debe quedar en
  dos listas a la vez.
- **Índice inverso obsoleto:** en el origen `generate_matrix` **sólo agrega/sobrescribe** entradas y
  nunca borra las viejas; un id retirado de un lote puede quedar apuntando a su lote anterior en el
  índice hasta que se lo vuelva a indexar. rafi debe reconstruir el índice de forma consistente (§11).
- **Clave de lote inexistente en `add_to_cluster`:** el origen la crea silenciosamente; debería
  rechazarse o tratarse explícitamente como lote nuevo (RN-5, §11).
- **Pedido inexistente / ya finalizado:** el origen no lo valida; rafi debe impedir agruparlo.
- **Pedido que no es a domicilio:** el origen no valida la modalidad; rafi debe exigir RN-6.
- **Lote vacío:** si se retira el último pedido de un lote (vía `sacar_de_cluster`), la entrada del
  lote puede quedar vacía; el origen no la elimina (§11). rafi debe eliminar el lote vacío.
- **Concurrencia:** dos encargados agregando el mismo pedido a lotes distintos casi a la vez — la
  última operación gana, pero la invariante "un pedido en un solo lote" debe preservarse con el índice
  inverso como fuente de verdad.
- **Desconexión / reinicio del servidor:** al vivir en Redis, los lotes sobreviven a un reinicio del
  proceso y se rehidratan (`get_from_redis`); el cierre de jornada los limpia por diseño (RN-9).

## 9. Criterios de aceptación
- [ ] DADO un pedido a domicilio sin lote, CUANDO se crea un lote nuevo con él, ENTONCES existe
      `delivery_lote[clave] = [id_pedido]` con clave `L1` (o `L`+correlativo) y el índice inverso
      apunta `id_pedido → clave` (RN-3, RN-4).
- [ ] DADO un lote existente, CUANDO se agrega un pedido a domicilio, ENTONCES el `id_pedido` queda en
      la lista de ese lote y el índice inverso se actualiza.
- [ ] DADO un pedido que ya está en el lote A, CUANDO se lo agrega al lote B, ENTONCES queda sólo en B
      y deja de estar en A (RN-2).
- [ ] DADO un cambio en la estructura de lotes, ENTONCES todas las terminales (back-office, KIT, APP)
      reflejan la nueva agrupación en tiempo real y al reconectar la reciben en `get_all` (RN-8).
- [ ] DADO un lote, ENTONCES las terminales lo muestran con su clave abreviada (`L1`, `L2`, …) (RN-7).
- [ ] DADO el cierre de jornada, ENTONCES la estructura de lotes queda vacía (RN-9).
- [ ] DADO un pedido agrupado que se elimina (RF-PED-005), ENTONCES queda fuera de su lote (RN-10).
- [ ] (rafi) DADO `add_to_cluster` con una clave de lote inexistente, ENTONCES la operación se rechaza
      (no crea lotes fantasma) — RN-5.
- [ ] (rafi) DADO un pedido cuya modalidad no es a domicilio, CUANDO se intenta agruparlo, ENTONCES se
      impide (RN-6).

## 10. Fuera de alcance
- Asignación de repartidor al lote/pedido y notificación → RF-DEL-004, RF-WA-003.
- Cálculo de costo/zona de envío → RF-DEL-001, RF-DEL-002.
- Cambio de `estado` a tránsito/finalizado → RF-PED-003.
- Estimación de demora/ETA del lote → RF-DEL-007.
- Eliminación del pedido (que de paso lo libera del lote) → RF-PED-005.
- Ruteo/optimización del recorrido entre destinos del lote (no existe en el origen) → decisión de producto.

## 11. Notas de migración / diferencias con el origen
- **Sin acción de "quitar del lote".** El origen no expone al usuario una operación para retirar un
  pedido de su lote: sólo se retira implícitamente al re-agruparlo o al eliminar el pedido
  (`sacar_de_cluster`). rafi debería ofrecer una acción explícita de "quitar de lote".
- **Índice inverso que no se limpia.** `generate_matrix` (utils.py L140) sólo **agrega/sobrescribe**
  `matrix[id] = lote`; nunca borra entradas de ids que ya no están en ningún lote. El índice inverso
  puede quedar **obsoleto** (un id apuntando a un lote del que ya fue removido) hasta la próxima
  re-indexación. rafi debe derivar el índice de una **única fuente de verdad** (relación pedido↔lote)
  o reconstruirlo desde cero en cada cambio, garantizando la invariante de RN-2.
- **`add_to_cluster` crea lotes fantasma.** Si la `key` destino no existe, el `try/except KeyError`
  la crea con el pedido en vez de rechazar: agregar a un lote inexistente termina creando uno nuevo
  con clave arbitraria. rafi debe validar que la clave exista (RN-5).
- **Tipo de respuesta incorrecto.** `add_to_cluster` (L744) responde con `type: 'add_to_new_cluster'`
  (no con su propio tipo), a diferencia de `add_to_new_cluster` que reenvía `message['type']`. Los
  clientes no distinguen "creó lote" de "agregó a lote" por el tipo del evento. rafi debe emitir
  eventos de tipo correcto y distinguible.
- **Sin validaciones de dominio.** No se valida existencia/vigencia del pedido ni que su modalidad sea
  a domicilio (RN-6) antes de agruparlo; rafi debe exigirlas a nivel de dominio, no por disciplina del operador.
- **Lotes vacíos no se eliminan.** Tras retirar el último pedido de un lote, la entrada vacía
  persiste. rafi debería eliminar el lote vacío automáticamente.
- **Generación de clave frágil.** La clave se calcula desde la *última* clave del dict
  (`list(...)[-1]`), asumiendo orden de inserción y formato `L<n>`; es sensible a borrados intermedios
  y a la representación. rafi debería usar un generador de id robusto e independiente de la presentación.
- **Estado vivo acoplado a Redis.** La estructura vive en Redis y la persistencia a archivo JSON está
  comentada. rafi debe definir explícitamente persistencia y rehidratación del lote (entidad o caché)
  y conservar la limpieza por cierre de jornada (RN-9, RF-CFG-004).
- **Nombre abreviado duplicado en clientes.** La forma corta del lote se arma en KIT y APP por
  separado; centralizarla como derivación de la clave (RN-7) en vez de re-implementarla por cliente.
