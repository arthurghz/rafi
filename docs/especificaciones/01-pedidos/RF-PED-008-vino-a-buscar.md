# RF-PED-008: "Vino a buscar" (cliente retira en local)

| Campo | Valor |
|-------|-------|
| **Módulo** | Pedidos |
| **Estado en origen** | ✅ Real |
| **Origen legado** | SRV `Server.py` acción `vino_a_buscar` (~750-758): escribe la estructura viva `VINO_A_BUSCAR[id_pedidos] = user` en Redis y reenvía el mensaje al emisor; APP `lib/providers/socket_provider.dart` (`vino_a_buscar`, ~273-291) emite el evento y marca `busca=true` localmente; el flag `busca` se reconstruye al cargar desde `src['buscan']`; filtro/vista "marcados" (En frente) en `lib/screens/listaPedidos.dart` y `socket_provider.dart` (`where(pedido.busca)`) |
| **Prioridad** | Media |
| **Depende de** | RF-PED-003 (estados), RF-PED-007 (tiempo real), RF-USR-001 (sesión), RF-USR-004 (trazabilidad de autor), RF-PED-001 (creación), RF-COC-001 (display de preparación) |

## 1. Propósito
Permitir señalar, en tiempo real, que **el cliente ya está físicamente en el local esperando para
retirar su pedido**, para que el personal de mostrador y el área de preparación prioricen y entreguen
ese pedido cuanto antes. Resuelve la situación cotidiana del cliente que "vino a buscar" mientras su
pedido todavía está en producción.

## 2. Actores
- **Cajero/Vendedor (mostrador)**: detecta que el cliente llegó y marca "vino a buscar". Actor principal.
- **Atención al cliente / Repartidor**: cualquier usuario con sesión puede registrar la presencia del
  cliente; queda asociado como quien tomó la marca.
- **Área de preparación**: consume la señal para priorizar y dar visibilidad al pedido.
- **Sistema**: persiste la marca en el estado vivo de la jornada, registra quién la generó y la pone
  a disposición de las terminales.

(Ver roles en `referencia/reglas-de-negocio-transversales.md`, sección 2 — RN-ROL-1..4.)

## 3. Historias de usuario
- **Como** cajero **quiero** marcar que el cliente ya está en el local **para** que preparación sepa
  que ese pedido es prioridad de entrega inmediata.
- **Como** área de preparación / mostrador **quiero** ver resaltados o filtrados los pedidos cuyo
  cliente ya llegó **para** terminarlos y entregarlos antes que los que aún no fueron a buscar.
- **Como** personal de mostrador **quiero** una vista filtrada de "clientes presentes esperando"
  **para** no perder de vista a quién hay que atender al instante.

## 4. Comportamiento funcional
Flujo principal (marcar que el cliente vino a buscar):

1. Un pedido existe y está en curso (típicamente `estado=1`, en alguna etapa del pipeline de
   preparación; ver RN-EST-1/2). La modalidad usual es **retiro en local**, pero la marca puede
   aplicarse a cualquier pedido cuyo cliente se presente (ver RN-6).
2. El cliente llega al local. Un usuario autenticado (mostrador / atención) selecciona el pedido y
   activa la acción **"Vino a buscar"**.
3. El cliente envía la acción de tiempo real `vino_a_buscar` con `{id_pedidos, user, token}`
   (RF-PED-007).
4. El servidor registra la marca en el estado vivo de la jornada:
   `vino_a_buscar[id_pedido] = usuario` (en el origen, en Redis; ver RN-1 y RN-2), y devuelve el
   evento. El cliente que marcó pone localmente `busca = verdadero` sobre ese pedido (actualización
   optimista).
5. **En mostrador / preparación:** los pedidos cuyo `id` figura en la estructura viva se consideran
   "cliente presente". La app deriva `busca = (id ∈ vino_a_buscar)` al cargar los pedidos
   (`src['buscan']`), y ofrece una **vista filtrada de "marcados"** (la vista "En frente": sólo
   pedidos con `busca = verdadero`), opcionalmente combinada con la búsqueda por texto.
6. **Cierre del ciclo:** cuando el pedido se entrega/finaliza (RF-PED-003) deja de ser relevante; la
   estructura viva se vacía por completo en el cierre de jornada (RF-CFG-004, ver RN-3 y sección 7).

> En el origen la difusión a *todas* las terminales no está garantizada por esta acción (ver
> sección 11): el servidor sólo reenvía el evento al emisor y persiste el dato; las demás terminales
> ven la marca al recargar (`get_all`/`buscan`). rafi debería difundir el evento como cualquier otro
> cambio de tiempo real (RF-PED-007).

## 5. Reglas de negocio
- **RN-1:** Marcar "vino a buscar" registra, en el estado vivo de la jornada, la entrada
  `vino_a_buscar[id_pedido] = usuario` (ver `referencia/modelo-de-dominio.md` → Estructuras
  operativas). El flag `busca` del pedido es una **vista derivada** de esta estructura
  (`busca = (id ∈ vino_a_buscar)`), no un dato persistido por sí mismo en el origen.
- **RN-2:** La marca registra **quién la generó** (el `user` autenticado que disparó la acción). Esto
  alimenta la trazabilidad por persona (RN-ROL-3, RF-USR-004).
- **RN-3:** "Vino a buscar" es **estado vivo de la jornada**, no un estado persistente del flujo del
  pedido. No reemplaza ni altera la máquina de estados (RN-EST-1..6): convive con la etapa de
  preparación vigente. Se limpia por completo en el cierre de jornada (RF-CFG-004).
- **RN-4:** La marca **prioriza la visibilidad** del pedido (resaltado y/o vista filtrada en
  mostrador/preparación), pero **no fuerza** un salto de etapa del pipeline (eso es RF-COC-002) ni
  cambia la prioridad numérica del pedido (eso es RF-PED-009).
- **RN-5:** La acción es **idempotente**: marcar dos veces el mismo pedido sobrescribe la entrada
  `{id_pedido: usuario}` con el último usuario; no crea duplicados.
- **RN-6:** La marca es **independiente de la modalidad de entrega**: aunque su uso natural es la
  modalidad **retiro en local**, puede aplicarse a cualquier pedido cuyo cliente se presente. No se
  cablea a un valor fijo de modalidad.
- **RN-7:** Toda invocación va acompañada de `user` + `token` válidos (RN-SES-4); sólo usuarios
  autenticados pueden marcar.
- **RN-8:** La acción de negocio equivalente en el protocolo del origen es `vino_a_buscar` (ver
  `referencia/reglas-de-negocio-transversales.md`, sección 8).

## 6. Datos y entidades
Estado vivo (no tabla): **`vino_a_buscar`** = `{ id_pedido: usuario }` — registro de qué pedidos
tienen al cliente presente y quién lo marcó (ver `referencia/modelo-de-dominio.md` → Estructuras
operativas; en el origen vivía en Redis y se reinicia con el cierre de jornada, RF-CFG-004).

Sobre **Pedido**: la bandera **`busca`** (bool; ver `referencia/modelo-de-dominio.md` → Pedido) es la
proyección de esa estructura sobre cada pedido. Lee `id_pedidos`, `cliente`, modalidad (`para`) y la
etapa de preparación para presentar el pedido en las vistas.

No crea ni modifica ítems, precios ni clientes.

## 7. Estados y transiciones
"Vino a buscar" **no es** una transición de la máquina de estados del pedido (RN-3). El pedido
conserva su `estado` y su etapa de preparación; sólo se enciende la marca en la estructura viva (y,
en consecuencia, su `busca` derivado).

- **Encendido:** alta/sobrescritura de `vino_a_buscar[id_pedido] = usuario` ⇒ `busca` deriva a
  verdadero para ese pedido.
- **Apagado (cierre de jornada):** la estructura viva se vacía (`set_to_redis('vino_a_buscar', {})`,
  RF-CFG-004) ⇒ ningún pedido queda marcado.

Ver la máquina de estados transversal en `referencia/reglas-de-negocio-transversales.md`, sección 1
(RN-EST-1..6); esta funcionalidad es **ortogonal** a ella.

## 8. Casos borde y manejo de errores
- **Pedido inexistente o ya finalizado:** el origen **no valida** la existencia del pedido antes de
  registrar la entrada; puede crear una entrada viva huérfana. rafi debería validar (no marcar
  pedidos inexistentes o ya finalizados).
- **Doble marca / reenvío:** idempotente (RN-5); no genera duplicados.
- **Marca por error:** el origen **no ofrece desmarcar** (no existe la acción inversa); la marca sólo
  se limpia con el cierre de jornada. rafi debería permitir desmarcar (revertir) con un usuario
  autorizado.
- **Pedido eliminado mientras está marcado:** el origen **no libera** la entrada en `vino_a_buscar`
  al eliminar el pedido (RF-PED-005); queda colgada hasta el cierre de jornada. rafi debe limpiarla.
- **Sin sesión válida:** la acción debe rechazarse si falta `user`/`token` (RN-7).
- **Cierre de jornada:** al reiniciar la jornada (RF-CFG-004) la estructura viva se vacía; ningún
  pedido conserva la marca del día anterior.
- **Desconexión / pérdida de tiempo real:** la marca persiste en el estado de la jornada; al recargar
  (`get_all`), las terminales reconstruyen `busca` desde `vino_a_buscar` (RF-PED-007).

## 9. Criterios de aceptación
- [ ] DADO un pedido vigente y un usuario autenticado, CUANDO dispara "Vino a buscar", ENTONCES queda
      registrada la entrada `vino_a_buscar[id_pedido] = usuario` y el pedido aparece como marcado
      (`busca` derivado a verdadero).
- [ ] DADO un pedido marcado, ENTONCES aparece en la vista filtrada de "clientes presentes
      esperando" (sólo `busca = verdadero`), combinable con la búsqueda por nombre/dirección.
- [ ] DADO un pedido ya marcado, CUANDO se marca otra vez, ENTONCES no se duplica la entrada y queda
      el último usuario (idempotencia, RN-5).
- [ ] DADO el cierre de jornada, ENTONCES la estructura viva queda vacía y ningún pedido conserva la
      marca "vino a buscar".
- [ ] DADO un intento de marcar sin sesión válida (`user`+`token`), ENTONCES el sistema lo rechaza.
- [ ] DADO un cliente que recarga sus pedidos, ENTONCES `busca` se reconstruye correctamente desde la
      estructura viva (RF-PED-007).
- [ ] (rafi) DADO un pedido marcado por error, CUANDO un usuario autorizado lo desmarca, ENTONCES la
      entrada se elimina y el pedido deja de figurar como cliente presente.
- [ ] (rafi) DADO un pedido marcado que se elimina o finaliza, ENTONCES su entrada en la estructura
      viva se libera.

## 10. Fuera de alcance
- Avance de etapas de preparación → RF-COC-002. Cambio de prioridad numérica del pedido → RF-PED-009.
- Ciclo de vida y máquina de estados → RF-PED-003.
- Pedidos rápidos de mostrador (registro y gestión del retiro como tal) → RF-PED-010.
- Mecanismo de difusión en tiempo real → RF-PED-007.
- Alertas sonoras de nuevas solicitudes → RF-COC-004.

## 11. Notas de migración / diferencias con el origen
- **Fuente de verdad duplicada y derivada.** En el origen no existe un campo persistido que diga "el
  cliente vino": el servidor sólo guarda `vino_a_buscar = {id: usuario}` en Redis y cada cliente
  **deriva** `busca` con `containsKey(id)`. rafi debería tener **una sola representación** de la
  presencia del cliente (con autor y timestamp) y derivar las vistas de ahí.
- **No hay difusión real.** La acción `vino_a_buscar` (`Server.py` ~750-758) sólo hace
  `send_to(message, socket)` (responde al emisor) y persiste en Redis; **no** llama a un broadcast
  tipo `let_to_know`/`send_all`. Las demás terminales recién ven la marca al recargar (`get_all` →
  `buscan`). rafi debería difundir el evento como cualquier otro cambio de tiempo real (RF-PED-007).
- **Sin timestamp.** El origen guarda sólo `{id: usuario}`. Añadir la hora de llegada permitiría
  medir el tiempo de espera del cliente presente (insumo para reportes de tiempos, RF-COC-005).
- **Sin desmarcar.** No existe acción inversa; una marca errónea sólo se borra al cierre de jornada.
  rafi debería permitir revertir la marca.
- **Sin limpieza al eliminar/finalizar.** Eliminar (RF-PED-005) o finalizar el pedido **no** libera
  su entrada en `vino_a_buscar`; queda colgada. rafi debe garantizar la limpieza.
- **Sin validación de existencia.** El origen registra la entrada sin verificar que el pedido exista
  ni esté vigente; puede crear entradas huérfanas. rafi debería validar.
- **Código muerto en el origen.** En el servidor se arma un `JSON` local con la entrada y **no se
  usa**; en la app el `case 'vino_a_buscar'` del receptor está comentado. Limpiar al migrar.
- **Vista "En frente" cableada.** El filtro "marcados" de la app está atado al flag `busca`; en rafi
  debe ser una vista derivada de la señal de presencia, reutilizable por cualquier estación
  (RF-COC-003).
- **Persistencia/rehidratación.** La marca dependía de que la estructura viviera en memoria (Redis);
  rafi debe definir su persistencia y su rehidratación tras reconexión/reinicio (RF-PED-007,
  RF-CFG-004). La migración planteada en el origen apuntaba a una tabla `pickup_notifications`.
