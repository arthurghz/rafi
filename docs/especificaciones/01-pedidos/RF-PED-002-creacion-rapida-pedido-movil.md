# RF-PED-002: Creación rápida de pedido desde móvil

| Campo | Valor |
|-------|-------|
| **Módulo** | Pedidos |
| **Estado en origen** | ✅ Real |
| **Origen legado** | APP `sglg-app/lib/screens/nuevoPedido.dart` (`FormPedidos`); APP `sglg-app/lib/providers/pedido_provider.dart:new_p_calle()` (L103; `uuid = Uuid().v4()` L112; envoltura `{type:new_p_calle, uuid}` L137-141) y `socket_provider.dart:new_p_calle()` (L263, fija `tomado_por`/`token`); SRV `sglg-server/Server.py:new_p_calle` (L593) y `new_p` (L444; registro de acciones L186/L198) |
| **Prioridad** | Alta |
| **Depende de** | RF-PED-001 (creación de pedido), RF-PED-010 (pedidos rápidos de mostrador), RF-MEN-001/002/003/004 (catálogo y precios), RF-CLI-001/003 (cliente y RUC), RF-USR-001 (sesión), RF-PED-003 (estados), RF-PED-007 (tiempo real) |

## 1. Propósito
Permitir que un cajero/vendedor cargue un pedido **rápido desde la app móvil**, en pocos toques y con
los datos mínimos, para que el pedido aparezca de inmediato en todas las terminales y entre al flujo
de mostrador/preparación. A diferencia de RF-PED-001 (capacidad de negocio de "crear pedido"
persistido), esta especificación describe el **flujo y la UX de carga rápida en móvil**, que en el
origen produce un **pedido rápido transitorio** (no persistido en base aún) que luego se convierte en
pedido firme. Diferenciar de RF-PED-010 (registro y gestión de esos pedidos rápidos de mostrador).

## 2. Actores
- **Cajero/Vendedor (móvil)**: carga pedidos rápidos desde la app. Actor principal (rol limitado, ver
  roles transversales).
- **Administrador**: mismo flujo sin restricciones.
- **Sistema**: recibe el envío, le asigna un identificador de pedido rápido, lo retiene como estado
  vivo de la jornada y lo **difunde** a las demás terminales en tiempo real.

(Ver roles en `referencia/reglas-de-negocio-transversales.md`.)

## 3. Historias de usuario
- **Como** cajero **quiero** cargar un pedido en pocos toques desde el móvil **para** no demorar al
  cliente cuando estoy fuera del mostrador.
- **Como** cajero **quiero** que un reintento por mala señal **no** genere un pedido duplicado **para**
  no tener que limpiar pedidos repetidos.
- **Como** equipo de mostrador/preparación **quiero** que el pedido cargado desde el móvil aparezca al
  instante en mi terminal **para** atenderlo sin recargar.

## 4. Comportamiento funcional
Flujo principal (carga rápida desde móvil):

1. El cajero abre el formulario de nuevo pedido en la app (requiere sesión válida, RF-USR-001).
2. Captura los datos mínimos del cliente: nombre y, opcionalmente, teléfono y RUC (RF-CLI-001; consulta
   turuc opcional RF-CLI-003). En el origen la modalidad de la carga rápida es **retiro** (`para`
   fijado a "para llevar"); en rafi la modalidad es **configurable/seleccionable** (RN-4).
3. Agrega ítems al carrito desde el catálogo (RF-MEN-001): producto simple, con variantes, **producto
   divisible** en fracciones (RF-MEN-002/003) y **modificadores/adicionales** (RF-MEN-004). El total se
   recalcula al agregar/quitar ítems (RN-2).
4. Registra observaciones (en el origen, la observación de carga rápida combina nota + dato de
   transporte en un único campo con separadores — ver §11).
5. Al **preparar el envío**, la app **genera un identificador único (UUID)** y lo adjunta al mensaje
   antes de transmitirlo (RN-1). El identificador acompaña el envío y cualquier reintento.
6. El cajero confirma. La app envía **un único mensaje** con la cabecera + lista de ítems, su `uuid`,
   el usuario autenticado (`tomado_por`) y el token de sesión (RN-SES-4).
7. El servidor recibe el envío, le asigna **hora de ingreso** (`tiempo`) y un **identificador de
   pedido rápido** correlativo, lo retiene como estado vivo de la jornada (estructura `pedidos_calle`)
   y lo **difunde** a todas las terminales (RF-PED-007), disparando la alerta correspondiente
   (RF-COC-004).
8. La app limpia el carrito para el siguiente pedido.
9. La **conversión en pedido firme** (persistencia en base, número correlativo, `estado=1`, primera
   etapa de preparación) ocurre cuando el pedido rápido se toma vía la creación de pedido firme
   (RF-PED-001 / RF-PED-010), que elimina el pedido rápido de la estructura viva.

Variante — **edición** del pedido: ver RF-PED-004.

## 5. Reglas de negocio
- **RN-1:** La app **genera un identificador único (UUID) por pedido antes del envío** y lo adjunta al
  mensaje; debe reutilizarlo en todos los reintentos del mismo pedido para permitir idempotencia (no
  duplicar ante reenvíos). *(En el origen el UUID viaja pero el servidor no lo aprovecha — ver §11.)*
- **RN-2:** El total mostrado en el móvil = suma de los precios resueltos de los ítems del carrito (con
  variantes, combinaciones y modificadores aplicados, RN-COMB-1..4). El total **definitivo debe
  validarse en el backend** (ver §11).
- **RN-3:** El envío rápido crea un **pedido rápido transitorio** identificado por un correlativo de
  jornada; sólo al **convertirse en pedido firme** (RF-PED-001/010) se persiste con `estado=1` y la
  **primera etapa** del pipeline (RN-EST-1) y obtiene número correlativo de pedido.
- **RN-4:** La **modalidad** del pedido rápido es seleccionable/configurable. El origen la cablea a
  retiro ("para llevar"); en rafi no debe quedar cableada (RN-CAT-2 análogo: sin valores mágicos).
- **RN-5:** El envío debe llevar el **usuario autenticado** como `tomado_por` y el **token** de sesión
  (RN-SES-4, RN-ROL-3).
- **RN-6:** No se puede confirmar un pedido con el carrito vacío.
- **RN-7:** Cada ítem pertenece a una **categoría configurable** (RN-CAT-1); los comportamientos
  derivados se determinan por atributos de la categoría/producto, no por números mágicos (RN-CAT-2).
- **RN-8:** Montos en **Guaraníes (Gs)**, enteros.

## 6. Datos y entidades
Escribe (transitoriamente): **Pedido rápido** (estructura viva `pedidos_calle`, ver
`referencia/modelo-de-dominio.md` → "Estructuras operativas"). Al convertirse en firme, escribe
**Pedido** y sus **Ítems** y puede crear/leer **Cliente**. Lee el **catálogo**.

Campos del envío rápido: identificador único (`uuid`, RN-1), `cliente` (nombre), `precio` (total),
modalidad (`para`), `tiempo` (lo asigna el servidor), lista de `items`, `tomado_por`, `token`,
opcionales `telefono`, `ruc`, `observacion`. El servidor agrega `id_pedido_calle` (correlativo de
jornada). Campos como `estado`/`estado_cocina` viajan nulos y se fijan recién en la conversión a firme.

## 7. Estados y transiciones
El pedido rápido **no** entra todavía en la máquina de estados persistida: vive como estado de jornada
hasta convertirse en firme. La conversión lo lleva a `estado=1` y la primera etapa del pipeline
(RN-EST-1); las transiciones posteriores las gobiernan RF-PED-003 / RF-COC-002. Antes de confirmar, la
app conserva el borrador local junto con su identificador.

## 8. Casos borde y manejo de errores
- **Reintento por red inestable:** un reenvío del mismo pedido debe llevar el mismo identificador
  (RN-1); el servidor debe tratarlo como idempotente y **no crear un duplicado** *(en el origen esto
  no está garantizado: el servidor ignora el `uuid` y genera un nuevo correlativo en cada envío; ver
  §11).*
- **Carrito vacío:** no debe poder confirmarse (RN-6).
- **Cliente nuevo:** si el cliente no existe, se crea al vuelo en la conversión a firme (RF-CLI-001).
- **Pérdida de conexión al confirmar:** la app conserva el borrador y su identificador hasta recibir
  confirmación del servidor.
- **Cancelación antes de confirmar:** se descarta el borrador y su identificador sin transmitir.
- **Concurrencia de correlativo:** el correlativo de pedido rápido se calcula como "máximo + 1" sobre
  la estructura viva; dos envíos simultáneos pueden colisionar (ver §11).

## 9. Criterios de aceptación
- [ ] DADO un envío de pedido rápido, CUANDO la app lo transmite, ENTONCES lleva un identificador único
      generado en el cliente **antes** del envío, más `tomado_por` y token.
- [ ] DADO un pedido reenviado con el mismo identificador, CUANDO el servidor lo recibe por segunda
      vez, ENTONCES **no** se crea un pedido rápido duplicado.
- [ ] DADO un carrito vacío, CUANDO se intenta confirmar, ENTONCES el sistema lo impide.
- [ ] DADO un envío rápido aceptado, CUANDO el servidor lo procesa, ENTONCES le asigna hora de ingreso
      e identificador de pedido rápido y lo difunde a las terminales sin recargar (RF-PED-007).
- [ ] DADO un pedido rápido, CUANDO se convierte en firme (RF-PED-001/010), ENTONCES se persiste con
      número correlativo, `estado=1`, primera etapa de preparación y `tomado_por`, y se retira de la
      estructura de pedidos rápidos.

## 10. Fuera de alcance
- Creación de pedido firme completa (mostrador/escritorio) y su persistencia → RF-PED-001.
- Registro/gestión de pedidos rápidos de mostrador → RF-PED-010.
- Avance de etapas → RF-PED-003 / RF-COC-002. Edición → RF-PED-004. Eliminación → RF-PED-005.
- Cálculo detallado de precios del catálogo → RF-MEN-002/003/004. Costo de envío → RF-DEL-001.
- Cobro y comprobante → módulo Pagos (RF-PAY-*).

## 11. Notas de migración / diferencias con el origen
- **Idempotencia inexistente en el servidor:** la app genera un UUID por pedido (`Uuid().v4()`) y lo
  envía en la envoltura del mensaje, pero el servidor (`new_p_calle`) **ignora `message['uuid']`**: no
  lo lee ni lo usa para deduplicar; en cada envío calcula un nuevo correlativo y guarda una entrada
  nueva. Un reintento crea un duplicado. rafi debe hacer el alta **idempotente por identificador**
  (upsert o rechazo del duplicado), uniformizando lo que en el origen sólo existía como dato muerto en
  el cliente.
- **El "envío rápido" no persiste el pedido:** `new_p_calle` **no** escribe en base de datos; sólo
  asigna un correlativo de jornada (`id_pedido_calle = máximo+1`), guarda el mensaje en la estructura
  viva `pedidos_calle` (Redis) y lo difunde. La persistencia real ocurre después, en `new_p`, que al
  convertir borra el pedido rápido (`delete_pedido_calle`). rafi debe **clarificar este ciclo de dos
  pasos** (borrador rápido → pedido firme) o unificarlo, evitando que un pedido rápido se pierda si
  nunca se convierte.
- **Correlativo frágil por "máximo + 1":** el `id_pedido_calle` se calcula recorriendo las claves
  existentes y sumando 1; es propenso a **colisión bajo concurrencia** y depende del estado en memoria.
  rafi debe usar un generador de identificadores robusto (idealmente el propio UUID del cliente).
- **Modalidad cableada:** el cliente fija `para = "para llevar"` (retiro) y manda `estado`/`estado_cocina`
  en `null`. rafi debe permitir **seleccionar la modalidad** y no cablear valores (RN-4).
- **Observación con formato delimitado:** la observación de la carga rápida concatena nota + datos de
  transporte separados por `/` y `#`, que luego el cliente vuelve a parsear carácter a carácter
  (`managePedidos`). rafi debe modelar estos datos como **campos estructurados**, no strings
  delimitados.
- **Total calculado sólo en el cliente:** el total (`precio`) viaja ya resuelto desde el móvil; rafi
  debe **recalcular y validar el total en el backend** como fuente de verdad.
- **Categoría atada a tipo fijo:** los ítems llevan un entero de tipo (`tipo`) por rubro; rafi usa
  **categorías configurables** (RN-CAT-1/2).
- Ver RF-PED-001 (creación de pedido firme) y RF-PED-010 (pedidos rápidos de mostrador) para los flujos
  vecinos.
