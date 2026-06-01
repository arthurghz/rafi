# RF-PED-005: Eliminación de pedido

| Campo | Valor |
|-------|-------|
| **Módulo** | Pedidos |
| **Estado en origen** | ✅ Real |
| **Origen legado** | SRV `Server.py` acción `delete_p` (~775-790: borrado físico por lista de ids con `session.delete` + difusión vía `send_to`/`let_to_know`), registrada como acción de socket (`Server.py:189`); SYS `main.py` `funcion_eliminar`/`delete_product1` (~3236-3249, 3484-3485: envío de `{type:'delete_p', id_pedidos:[...]}`); consumidores del evento: SYS `libs/client.py:delete_p` (~282), KIT `client.py:delete_p` (~264), APP `socket_provider.dart` caso `'delete_p'`→`eliminarPedido` (~223) |
| **Prioridad** | Media |
| **Depende de** | RF-PED-001 (creación), RF-PED-003 (estados/anulación), RF-USR-001 (sesión), RF-REP-001 (lotes de reparto), RF-PED-007 (tiempo real) |

## 1. Propósito
Permitir que un operador autorizado elimine uno o varios pedidos del sistema —pensado para limpiar
pedidos creados por error o duplicados— y difundir el cambio a todas las terminales para que
desaparezcan de la operación. Como un pedido eliminado puede seguir referenciado en un **lote de
reparto**, la eliminación también debe retirarlo del lote (en el origen esto **no** ocurre: ver
sección 11). No sustituye a la **anulación** (RF-PED-003, RN-EST-5), que da de baja un pedido legítimo
conservando su trazabilidad.

## 2. Actores
- **Administrador**: elimina pedidos individuales o en lote. Actor principal.
- **Cajero/Vendedor**: según política, puede eliminar pedidos de su turno antes de que avancen a
  reparto (en el origen el control de permiso no existe; ver sección 11).
- **Sistema**: ejecuta el borrado, actualiza los lotes de reparto y **difunde** el evento de
  eliminación a mostrador, estaciones de preparación y app móvil.

(Ver roles en `referencia/reglas-de-negocio-transversales.md`.)

## 3. Historias de usuario
- **Como** administrador **quiero** eliminar un pedido cargado por error **para** que no contamine la
  cola de preparación ni los reportes.
- **Como** cajero **quiero** seleccionar varios pedidos duplicados y borrarlos de una vez **para** no
  hacerlo uno por uno.
- **Como** estación de preparación **quiero** que el pedido eliminado desaparezca al instante de mi
  vista **para** no producir algo que ya no existe.

## 4. Comportamiento funcional
Flujo principal (eliminación de uno o varios pedidos):

1. El operador selecciona uno o más pedidos en una vista de gestión y solicita **eliminar** (en el
   origen: tecla Suprimir o botón sobre la tabla de pedidos).
2. El sistema solicita **confirmación explícita** indicando la cantidad de pedidos a eliminar (RN-6).
3. El operador confirma.
4. El cliente envía la solicitud de eliminación con la **lista de identificadores** de pedido
   (`id_pedidos: [...]`). En el origen, el cliente ya quita los pedidos de su tabla local **antes** de
   recibir respuesta del servidor (eliminación optimista).
5. El sistema **borra del repositorio** todos los pedidos cuyos id figuran en la lista (borrado físico:
   en el origen, `session.delete` por cada id; ver RN-1 y sección 11).
6. El sistema **debería retirar esos id de todos los lotes de reparto** que los contuvieran (RN-4),
   para que no queden como entregas fantasma. **En el origen este paso no existe** (ver sección 11).
7. El sistema **difunde en tiempo real** (RF-PED-007) el evento de eliminación con la lista de id
   afectados a las terminales suscritas (mostrador, estaciones, app móvil) — en el origen vía `send_to`
   (al emisor) y `let_to_know` (a los demás).
8. Cada vista receptora **quita las filas/tarjetas** de los pedidos eliminados de su pantalla
   (`eliminarPedido`).

Variante — **eliminación de pedido rápido de mostrador**: en el origen es un camino aparte
(`delete_pedido_calle`) sobre la estructura de pedidos de retiro; ver RF-PED-002 / RF-PED-010.

## 5. Reglas de negocio
- **RN-1:** La eliminación es un **borrado definitivo**: el pedido deja de existir y no es recuperable.
  Difiere de la **anulación** (RN-EST-5), que conserva el registro. Para una baja con histórico, usar
  RF-PED-003, no eliminar.
- **RN-2:** La operación recibe una **lista de identificadores** (`id_pedidos`) y debe procesar varios
  pedidos en una sola operación (lote).
- **RN-3:** La operación **debe ser idempotente**: eliminar un id ya inexistente no debe producir error
  ni afectar a los demás id de la lista. (En el origen **no** lo es: la búsqueda usa `.one()` y lanza
  excepción si el id no existe; ver sección 11.)
- **RN-4:** Al eliminar un pedido, debe **removérselo de todo lote de reparto** que lo referencie
  (RN-DEL-x), evitando entregas fantasma. (En el origen este paso **no se ejecuta**; ver sección 11.)
- **RN-5:** Tras eliminar, el sistema debe **difundir** los id eliminados a todas las terminales para
  mantener la consistencia visual (RN-INT-1, RF-PED-007).
- **RN-6:** La eliminación requiere **confirmación explícita** del operador antes de ejecutarse.
- **RN-7:** Sólo roles autorizados pueden eliminar; el sistema debe **verificar el permiso y la sesión**
  (RN-SES-4, RN-ROL-3/4) antes de borrar. (En el origen esta verificación no existe: sección 11.)
- **RN-8:** Un pedido que ya está en un **lote de reparto en curso** (repartidor en camino) no debería
  eliminarse directamente; debe primero retirarse del recorrido o anularse (ver caso borde, sección 8).
- **RN-9:** Toda eliminación debería registrar **quién** la ejecutó y **cuándo** (auditoría), aun cuando
  el registro del pedido desaparezca. (El origen recibe `user` en el mensaje pero **no** lo persiste.)
- **RN-10:** El borrado del pedido y de sus **ítems** debe ser **atómico** (todo o nada). En el origen
  el `commit` ocurre por cada id dentro del bucle, de modo que un fallo a mitad de lista deja un borrado
  parcial; rafi debe usar una transacción única por operación.

## 6. Datos y entidades
Escribe (borra): **Pedido** y sus **Ítems**. Actualiza: **Lote de reparto** (retira las referencias a
los pedidos eliminados). Ver `referencia/modelo-de-dominio.md`.

| Dato | Notas |
|------|-------|
| `id_pedidos` (lista) | Entrada de la operación; uno o varios pedidos a eliminar. |
| `user` | Llega en el mensaje del origen pero no se persiste; base de la auditoría propuesta (RN-9). |
| `Pedido` (`Pedidos`) | Se localiza por `id_pedidos` y se borra físicamente; arrastra sus **Ítems** (`Detallespedido`). |
| Lote de reparto (`delivery_lote`) | De aquí deben retirarse los id eliminados (RN-4); el origen no lo toca. |
| `eliminado_por` / `eliminado_en` | **Campos nuevos propuestos** para auditoría (RN-9); no existen en el origen. |

## 7. Estados y transiciones
La eliminación **no es una transición del pipeline** (RN-EST-x): es la salida del pedido del sistema.
Difiere de los estados terminales (Finalizado, RN-EST) y de la **anulación** (RN-EST-5), que permanecen
registrados. La anulación es la baja con trazabilidad; la eliminación elimina el registro por completo.
Ver RF-PED-003.

## 8. Casos borde y manejo de errores
- **Pedido inexistente o ya eliminado:** rafi debe ignorar los id sin pedido sin error (RN-3). **En el
  origen esto rompe:** la consulta `.one()` lanza excepción y la operación falla; además, como ya hubo
  `commit` por id, los pedidos previos quedan borrados a medias (sección 11).
- **Selección vacía:** si no hay pedidos seleccionados, el sistema debe avisar y no enviar la solicitud.
- **Pedido ya en un lote de reparto en curso (caso borde clave):** el pedido eliminado **queda
  referenciado en su lote** porque el origen no lo retira (RN-4 incumplida) → entrega fantasma para el
  repartidor. Aun corrigiendo RN-4, rafi debe aplicar RN-8: bloquear la eliminación directa de pedidos
  en un lote ya en camino y exigir retirarlos del recorrido o anularlos primero.
- **Operador sin permiso/sesión vencida:** debe rechazarse (RN-7); en el origen no se valida (sección 11).
- **Fallo de difusión:** la eliminación ya quedó persistida; las vistas se reconcilian en el próximo
  refresco (degradación elegante). El cliente del origen ya borró su fila localmente (optimista), por lo
  que puede divergir si el servidor falla.
- **Efectos colaterales (caja, comisiones de reparto, stock):** el borrado físico no los revierte; ver
  sección 11.

## 9. Criterios de aceptación
- [ ] DADO un operador autorizado, CUANDO confirma la eliminación de un pedido existente, ENTONCES el
      pedido deja de existir y desaparece de todas las terminales sin recargar.
- [ ] DADO una selección de varios pedidos, CUANDO se confirma la eliminación en lote, ENTONCES todos
      se eliminan en una sola operación.
- [ ] DADO un pedido que pertenece a un lote de reparto, CUANDO se elimina, ENTONCES su referencia se
      retira del lote y no queda como entrega pendiente.
- [ ] DADO una lista con un id inexistente, CUANDO se ejecuta la eliminación, ENTONCES la operación no
      falla y los id válidos sí se eliminan (corrige el `.one()` del origen, RN-3).
- [ ] DADO una lista de varios id, CUANDO uno falla a mitad, ENTONCES no queda ningún borrado parcial
      (transacción atómica, RN-10).
- [ ] DADO una eliminación completada, ENTONCES se difunde la lista de id eliminados a las demás vistas.
- [ ] DADO un operador sin permiso de eliminación o sin sesión válida, CUANDO intenta eliminar,
      ENTONCES el sistema rechaza la operación.
- [ ] DADO un pedido en un lote de reparto en curso, CUANDO se intenta eliminarlo directamente,
      ENTONCES el sistema lo impide y sugiere retirarlo del recorrido o anularlo (RN-8).

## 10. Fuera de alcance
- Baja comercial con histórico → **anulación**, RF-PED-003 (RN-EST-5).
- Edición de un pedido existente → RF-PED-004.
- Eliminación de pedidos rápidos de mostrador → RF-PED-002 / RF-PED-010.
- Gestión y armado de lotes de reparto → RF-REP-001.
- Protocolo de difusión en tiempo real → RF-PED-007 / `referencia` (RN-INT-1).

## 11. Notas de migración / diferencias con el origen
- **No se retira el pedido de los lotes de reparto (bug):** pese a la intención de diseño, `delete_p`
  **sólo** hace `session.delete` del pedido y difunde; **nunca** toca `delivery_lote`. Un pedido borrado
  que estaba en un lote queda como **referencia colgante** → entrega fantasma. rafi debe implementar
  RN-4 de verdad (retirar el id de todo lote) y, además, RN-8 (bloquear si el lote está en curso).
- **No es idempotente — `.one()` revienta:** la búsqueda `Pedidos.id_pedidos == x).one()` lanza
  excepción si el id no existe (o si está duplicado). Una lista con un solo id inválido **aborta toda la
  operación**. rafi debe usar borrado tolerante a faltantes (RN-3).
- **Sin atomicidad:** el `session.commit()` está **dentro** del bucle (uno por id), así que un fallo a
  mitad de lista deja un borrado parcial e inconsistente. rafi debe envolver la operación en una única
  transacción (RN-10).
- **Borrado físico sin control de acceso:** `delete_p` borra directamente con los id recibidos por
  socket, **sin verificar rol ni sesión** del solicitante (recibe `user` pero no lo valida). rafi debe
  imponer RN-7 en el servidor, no sólo ocultar el botón en el cliente.
- **Eliminar vs. anular:** el origen ofrece el borrado físico como única vía de baja, lo que destruye
  trazabilidad y descuadra los consolidados de turno (RN-SES-3). rafi debe **reservar la eliminación
  para errores/duplicados** y empujar la **anulación con histórico** (RF-PED-003, RN-EST-5) como camino
  normal de baja.
- **Sin auditoría:** `user` llega en el mensaje pero **no** se persiste; al borrar el registro se pierde
  todo rastro de quién/cuándo. rafi debe persistir auditoría (RN-9) en una bitácora separada.
- **Sin confirmación garantizada y eliminación optimista:** el cliente del origen quita la fila de su
  tabla **antes** de la respuesta del servidor (`funcion_eliminar` borra local y luego dispara el envío
  en un hilo). Si el servidor falla, la vista diverge. rafi debe confirmar contra el servidor y exigir
  confirmación explícita del operador (RN-6).
- **Sin reversa de efectos contables/stock:** si el pedido ya impactó caja, comisiones o stock, el
  borrado físico no los revierte. rafi debe definir las compensaciones al eliminar (o preferir anular).
- **Acoplamiento de transporte:** la operación es un handler de socket sin contrato de respuesta (sólo
  `state:200`). rafi debería exponerla con autorización, validación de entrada y un resultado útil
  (cuántos se eliminaron, cuáles se ignoraron). El disparo desde un hilo de UI (`delete_product1`) es un
  patrón a reemplazar por una operación de dominio.
