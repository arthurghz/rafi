# RF-DEL-005: Solicitud de ubicación al repartidor vía mensajería

| Campo | Valor |
|-------|-------|
| **Módulo** | Entrega y Logística |
| **Estado en origen** | ✅ Real |
| **Origen legado** | SRV `Server.py` acción `get_location` (~líneas 914-1020): valida al repartidor por teléfono, valida modalidad domicilio y que el pedido/lote esté listo, arma el mensaje de despacho (enlace de mapa, teléfono, factura, avisos e ítems pertinentes), setea `estado=2`, etapa de despacho y `asignado`; soporta lote |
| **Prioridad** | Alta |
| **Depende de** | RF-USR-004 (asignación/trazabilidad), RF-DEL-004 (asignación de repartidor), RF-DEL-003 (lotes de reparto), RF-DEL-008 (ubicación/enlace de mapa), RF-WA-001 (bot de mensajería), RF-WA-003 (envío de datos al repartidor), RF-PED-003 (estados), RF-PED-007 (tiempo real) |

## 1. Propósito
Permitir que un **repartidor**, desde el canal de mensajería, solicite la información de despacho de
un pedido (o de un **lote** de pedidos) listo para salir y, en el mismo acto, quede registrado como
responsable del reparto. El sistema responde con todos los datos que el repartidor necesita para
llegar al cliente (ubicación, teléfono, monto, observaciones de entrega y los ítems pertinentes) y
marca el pedido como **despachado** y asignado a ese repartidor.

## 2. Actores
- **Repartidor (`DELIVERY`)**: solicita la ubicación/datos de un pedido o lote. Actor principal; se
  identifica por su **número de teléfono** ante la mensajería (RN-ROL-3, RN-1).
- **Servicio / Bot de mensajería (`BOT`)**: recibe el comando del repartidor y reenvía la respuesta
  (RF-WA-001/003).
- **Sistema**: valida elegibilidad, arma el mensaje de despacho, cambia el estado del pedido a
  despachado, registra al repartidor como `asignado` y difunde el cambio a las demás terminales.

(Ver roles en `referencia/reglas-de-negocio-transversales.md`.)

## 3. Historias de usuario
- **Como** repartidor **quiero** pedir desde mi teléfono los datos de un pedido listo **para** salir a
  entregarlo sin tener que volver al local ni llamar.
- **Como** repartidor **quiero** recibir el enlace de mapa, el teléfono del cliente, el monto a cobrar
  y las observaciones de entrega **para** llegar y cobrar correctamente.
- **Como** local **quiero** que al entregarle los datos al repartidor el pedido quede automáticamente
  marcado como despachado y a su nombre **para** mantener la trazabilidad sin pasos manuales.
- **Como** repartidor de varios pedidos **quiero** pedir un **lote** completo **para** recibir de una
  sola vez los datos de todos los pedidos que llevo juntos.

## 4. Comportamiento funcional
Flujo principal (solicitud de un pedido individual):

1. El repartidor envía, por la mensajería, una solicitud que identifica un pedido (su número/id),
   recibida por el bot (RF-WA-001) y traducida a la acción de negocio.
2. **Identificación del solicitante:** el sistema resuelve al repartidor a partir del **teléfono**
   emisor del mensaje. Si el teléfono no corresponde a un usuario con rol de reparto, la solicitud se
   rechaza (RN-1).
3. **Validación de elegibilidad del pedido:**
   - El pedido debe existir y tener modalidad **entrega a domicilio** (RN-2).
   - El pedido debe estar **listo para despacho**: haber alcanzado la etapa del pipeline marcada como
     "listo" (RN-3, RN-EST-4). Si no, se responde que aún no está listo y **no** se cambia su estado.
4. **Armado del mensaje de despacho:** el sistema compone un mensaje legible para el repartidor con
   (RN-4):
   - **Enlace de ubicación** (mapa) construido a partir de las coordenadas del cliente
     (`ubicacion_maps`); si no hay coordenadas, se incluye la dirección en texto (RF-DEL-008).
   - **Teléfono** del cliente (normalizado, RF-CLI-004).
   - **Monto / total** del pedido a cobrar (`precio`, en Gs) y, si corresponde, el indicador de
     **factura** requerida (RN-FAC-1).
   - **Observación de entrega** (`observacion_calle`) y demás **avisos** configurables del pedido
     (notas para el repartidor; ver RN-5).
   - Los **ítems pertinentes** del pedido (el detalle que el repartidor necesita ver para la entrega).
5. **Cambio de estado y asignación:** una vez validado, el sistema (RN-6):
   - Fija `estado=2` (En tránsito / Despachado).
   - Avanza el pedido a la **etapa de despacho** del pipeline (RN-EST-5).
   - Registra a este repartidor como **`asignado`** (RF-USR-004, RF-DEL-004).
6. **Respuesta y difusión:** el mensaje de despacho se devuelve al repartidor por la mensajería
   (RF-WA-003) y el cambio de estado/asignación se **difunde** a todas las terminales en tiempo real
   (RF-PED-007).

Variante — **lote de reparto:**

7. Si la solicitud identifica (o el repartidor está vinculado a) un **lote** (`delivery_lote`,
   RF-DEL-003), el sistema repite las validaciones y el armado para **cada pedido del lote** y
   devuelve la información agregada de todos ellos, cambiando el estado y asignando el repartidor a
   cada pedido elegible del lote (RN-7).

## 5. Reglas de negocio
- **RN-1:** El solicitante se identifica por su **teléfono** ante la mensajería; sólo un usuario con
  rol de reparto puede obtener datos de despacho (RN-ROL-3). Teléfono desconocido ⇒ rechazo.
- **RN-2:** Sólo se entregan datos de despacho para pedidos de modalidad **entrega a domicilio**. Para
  retiro/consumo en local no aplica (no hay reparto).
- **RN-3:** El pedido debe estar **listo para despacho** (etapa "listo" del pipeline, RN-EST-4) antes
  de poder solicitarlo. Si no lo está, se informa y **no** se cambia el estado (sin efectos
  colaterales).
- **RN-4:** El mensaje de despacho incluye, como mínimo: enlace de mapa o dirección, teléfono del
  cliente, monto/total, indicador de factura cuando corresponda, observación de entrega y avisos, y
  los ítems pertinentes del pedido.
- **RN-5:** Los **avisos** que acompañan al mensaje son **configurables** y agnósticos de rubro (p.
  ej. instrucciones de entrega, recordatorios de cobro, advertencias del pedido). No deben cablearse
  textos atados a un negocio concreto.
- **RN-6:** Al entregar exitosamente los datos: `estado=2`, etapa = **despacho**, `asignado` = el
  repartidor solicitante (RN-EST-5, RN-ROL-3). El acto de pedir la ubicación **es** el acto de
  despacho/auto-asignación.
- **RN-7:** La operación soporta **lote**: se aplica la misma validación y el mismo cambio de estado a
  cada pedido elegible del lote; los pedidos no elegibles del lote se omiten sin abortar el resto.
- **RN-8:** La construcción del enlace de mapa usa `lat,lon` del cliente; no hay ruteo, sólo enlace
  (ver integración "Mapas" en reglas transversales y RF-DEL-008).
- **RN-9:** El total se expresa en **Guaraníes (Gs)**, entero sin decimales.

## 6. Datos y entidades
Lee del **Pedido**: identificador, modalidad (`para`), etapa de preparación (`estado_cocina`),
estado (`estado`), `ubicacion_maps`, `ubicacion`/`ubicacion_calle`, `telefono`, `precio`, `factura`,
`observacion_calle`, y sus **Ítems** (`Detallespedido`: `contenido`, `precio`, categoría).
Resuelve el **Usuario** repartidor por `telefono` (rol de reparto).
Escribe en el **Pedido**: `estado=2`, etapa de despacho (`estado_cocina`), `asignado` (FK Usuario) y
la marca de tiempo de salida (`salidaTime`, genérica del pipeline). Lee la estructura operativa
**Lote de reparto** (`delivery_lote`) para la variante de lote.

Ver `referencia/modelo-de-dominio.md`.

## 7. Estados y transiciones
Transición gobernada por la máquina de estados transversal:
- **Antes:** `estado=1` (Vigente) y etapa = "listo para despacho" (RN-EST-4).
- **Después:** `estado=2` (En tránsito / Despachado) y etapa = **despacho** (RN-EST-5), con `asignado`
  seteado.
- Precondición dura: sólo se permite la transición si la modalidad es domicilio y el pedido alcanzó la
  etapa "listo" (RN-2, RN-3). No se contemplan transiciones inversas en el flujo normal (RN-EST-6).
La finalización de la entrega (`estado=3`) corresponde a otra funcionalidad (RF-PED-008 / cierre de
reparto).

## 8. Casos borde y manejo de errores
- **Teléfono no reconocido / sin rol de reparto:** rechazar la solicitud; no revelar datos del pedido
  (RN-1).
- **Pedido inexistente o id inválido:** responder error claro; sin cambios de estado.
- **Pedido no es a domicilio:** informar que no aplica reparto; sin cambios (RN-2).
- **Pedido no listo:** informar que aún está en preparación; **no** cambiar estado ni asignar (RN-3).
- **Pedido sin `ubicacion_maps`:** degradar al texto de dirección (`ubicacion`); si tampoco hay
  dirección, advertir que falta ubicación pero permitir el resto del mensaje (RF-DEL-008).
- **Pedido ya despachado / ya asignado a otro repartidor:** evitar re-despachar en silencio; la
  política (reenviar datos en sólo lectura vs. rechazar) debe ser explícita (ver Notas de migración).
- **Lote con pedidos mixtos:** procesar los elegibles y reportar los omitidos; no abortar el lote
  completo por un pedido no listo (RN-7).
- **Desconexión durante el despacho:** el cambio de estado + asignación + difusión deben tratarse de
  forma consistente (todo o nada) para no dejar un pedido "asignado pero no despachado".
- **Doble solicitud del mismo repartidor:** debe ser idempotente respecto del estado (no duplicar
  efectos).

## 9. Criterios de aceptación
- [ ] DADO un repartidor identificado por su teléfono, CUANDO solicita un pedido a domicilio que está
      en etapa "listo", ENTONCES recibe un mensaje con enlace de mapa, teléfono, monto, factura (si
      aplica), observación de entrega/avisos e ítems, y el pedido pasa a `estado=2`, etapa de despacho
      y `asignado` a ese repartidor.
- [ ] DADO un teléfono que no corresponde a un usuario de reparto, CUANDO solicita un pedido, ENTONCES
      la solicitud se rechaza y no se exponen datos.
- [ ] DADO un pedido que **no** está listo, CUANDO el repartidor lo solicita, ENTONCES se informa que
      no está listo y el estado del pedido no cambia.
- [ ] DADO un pedido que no es a domicilio, CUANDO se solicita, ENTONCES se informa que no aplica
      reparto y no hay cambios.
- [ ] DADO un pedido sin coordenadas pero con dirección en texto, ENTONCES el mensaje incluye la
      dirección en lugar del enlace de mapa.
- [ ] DADO un lote con pedidos listos y no listos, CUANDO el repartidor lo solicita, ENTONCES recibe
      los datos de los listos, esos quedan despachados y asignados, y los no listos se omiten sin
      abortar el resto.
- [ ] DADO un despacho exitoso, ENTONCES el cambio se difunde a todas las terminales sin recargar
      (RF-PED-007).
- [ ] DADO un pedido con factura requerida (RUC), ENTONCES el mensaje al repartidor lo indica.

## 10. Fuera de alcance
- Conexión y comandos del bot de mensajería → RF-WA-001; formato detallado del mensaje al repartidor
  → RF-WA-003.
- Parsing de mensajes entrantes (nombre, RUC, teléfono, ubicación) → RF-WA-002.
- Asignación manual de repartidor desde el back-office → RF-DEL-004.
- Conformación de lotes de reparto → RF-DEL-003.
- Captura/edición de la ubicación del cliente y construcción del enlace → RF-DEL-008.
- Confirmación de entrega y cierre del pedido (`estado=3`) y "vino a buscar" → RF-PED-008.
- Solicitud de ayuda de reparto → RF-DEL-006.

## 11. Notas de migración / diferencias con el origen
- En el origen, **pedir la ubicación y despachar son el mismo acto**: solicitar datos provoca el
  cambio `estado=2` + asignación. Conviene mantener esa ergonomía para el repartidor, pero hacer el
  efecto secundario **explícito y atómico** (estado + asignación + difusión como una sola
  transacción), para no dejar pedidos en estados inconsistentes ante fallos.
- Los "avisos" del mensaje estaban **acoplados a un rubro** y a textos fijos en el servidor; en rafi
  deben ser **plantillas/avisos configurables** por negocio (RN-5), sin vocabulario de rubro.
- La etapa "listo para despacho" y la etapa de "despacho" estaban codificadas como números fijos del
  pipeline del rubro original; en rafi son **posiciones del pipeline configurable** (RN-EST-2/4/5,
  RN-CAT-2): no cablear índices mágicos de etapa.
- La identificación del repartidor por teléfono crudo es frágil (números no normalizados, suplantación
  por número emisor). rafi debería normalizar (+595, RF-CLI-004) y reforzar la autorización (no
  confiar sólo en el emisor del mensaje).
- El soporte de **lote** comparte lógica con el caso individual pero en el origen está duplicado;
  unificar en una sola rutina que itere los pedidos elegibles del lote (RN-7).
- Política ante pedido **ya despachado/asignado** no está claramente definida en el origen; rafi debe
  decidir explícitamente entre reenviar datos en sólo lectura o rechazar/reasignar con permiso.
- El enlace de mapa se arma sólo desde `lat,lon` sin ruteo; rafi puede enriquecerlo (navegación) sin
  cambiar el contrato de esta funcionalidad (ver RF-DEL-008).
