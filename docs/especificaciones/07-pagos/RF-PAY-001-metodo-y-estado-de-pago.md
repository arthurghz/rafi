# RF-PAY-001: Registro de método y estado de pago

| Campo | Valor |
|-------|-------|
| **Módulo** | Pagos y Facturación |
| **Estado en origen** | ✅ Real |
| **Origen legado** | SYS `main.py` `pestaña_pago` (~2249: botones efectivo/tarjeta `button_money`/`button_credit`), `admin_pago` (~2359), `obtener_vuelto`/`sumador` (~2480: cálculo de vuelto en efectivo), `terminar_pedido`/`terminar_pedido_thread` (~2464: cierre del pago, **stub** `return`); SRV `Server.py` acción `new_p`/`new_p_calle` (~488 `pago = message['pago']`, ~559 `pedido.pago = pago`) y `models.py` `Pedidos.pago` (`varchar(5)`, nullable); SYS `can_pizzas_sinfact`/`can_sinfact` (~2932/2946: cuentan/suman "no facturados" por `factura=="No"`) |
| **Prioridad** | Media |
| **Depende de** | RF-PED-001 (creación de pedido), RF-PED-004 (edición), RF-PAY-003 (factura por RUC), RF-USR-001 (sesión) |

## 1. Propósito
Registrar **cómo** se cobra un pedido (método de pago) y **si ya está cobrado** (estado pagado /
pendiente), de modo que la caja sepa cuánto cambio entregar, el negocio identifique qué pedidos
quedaron por cobrar y los reportes diarios cuadren la recaudación con las ventas.

## 2. Actores
- **Cajero/Vendedor**: registra el método de pago y marca el pedido como pagado o pendiente. Actor principal.
- **Administrador**: registra/corrige pagos sin restricción y consulta los pendientes en reportes.
- **Sistema**: calcula el vuelto en efectivo, persiste el dato de pago junto al pedido y lo difunde a
  las terminales (RF-PED-007).

(Ver roles en `referencia/reglas-de-negocio-transversales.md`, sección 2 — RN-ROL-1..4.)

## 3. Historias de usuario
- **Como** cajero **quiero** indicar con qué medio paga el cliente (efectivo, tarjeta/QR, etc.) y, si
  es efectivo, con cuánto paga, **para** que el sistema me diga el vuelto exacto sin hacer cuentas.
- **Como** cajero **quiero** poder dejar un pedido como **pendiente de pago para** despacharlo igual y
  cobrarlo después (p. ej. contra entrega).
- **Como** administrador **quiero** ver al cierre qué pedidos quedaron **sin pagar para** reclamarlos y
  cuadrar la caja.

## 4. Comportamiento funcional
El registro de pago es parte de la carga/edición de un pedido (RF-PED-001 / RF-PED-004), pero se
especifica aparte por su lógica propia.

Flujo principal (cobro de un pedido):

1. Con el pedido cargado y su **total** ya calculado (`precio`, RN-3 de RF-PED-001), el cajero abre la
   sección de pago.
2. **Método de pago:** elige un método de una lista **configurable** (RN-1). El sistema de origen
   distingue, como mínimo, **efectivo** y **otros medios** (tarjeta / QR de Bancard, RF-PAY-002).
3. **Efectivo con vuelto:** si el método es efectivo, el cajero puede ingresar el **monto recibido**.
   El sistema calcula el **vuelto** = monto recibido − total del pedido (RN-2) y lo muestra. El monto
   recibido y el vuelto son una ayuda de caja: no se exige persistirlos como campos del pedido en el
   origen (RN-6).
4. **Estado de pago:** el cajero marca el pedido como **pagado** o lo deja **pendiente** (RN-4). Un
   pedido puede confirmarse, despacharse y prepararse aunque siga pendiente de pago (RN-5).
5. **Persistencia:** el método y el estado de pago se guardan en el campo `pago` del pedido y se
   persisten junto al resto del pedido. El servidor recibe el valor de `pago` y lo almacena tal cual
   (acción `new_p` / `new_p_calle`); el alta del pedido fija además `estado=1` y `estado_cocina=1`,
   sin tocar el pago (confirma la independencia del estado de pago, RN-5).
6. **Difusión:** el cambio viaja a las demás terminales por tiempo real (RF-PED-007), de modo que la
   condición de pago del pedido es coherente en mostrador, preparación y reparto.
7. **Corrección posterior:** el método/estado de pago puede editarse después (RF-PED-004) — por
   ejemplo, marcar como pagado un pedido que se cobró contra entrega.

Variante — **cobro por QR (Bancard):** el cobro electrónico en sí (generar el QR, confirmar la
acreditación) es RF-PAY-002; aquí sólo se registra que el **método** fue ese medio y el **estado**
resultante (pagado / pendiente).

## 5. Reglas de negocio
- **RN-1:** El método de pago se elige de una **lista configurable** por negocio. Valores de ejemplo
  del origen: *efectivo* y *tarjeta / QR*. rafi **no** debe cablear esa lista (cf. RN-CAT-2: el
  comportamiento no se ata a valores fijos del rubro/medio).
- **RN-2:** Para pago en efectivo, **vuelto = monto recibido − total del pedido** (`precio`). Si el
  monto recibido es menor al total, el vuelto es negativo ⇒ el sistema debe advertir "falta cobrar",
  no permitir un vuelto negativo silencioso.
- **RN-3:** Importes en **Guaraníes (Gs)**, enteros sin decimales (modelo de dominio).
- **RN-4:** El **estado de pago** tiene dos valores: **pagado** y **pendiente**. Un pedido nace por
  defecto como **pendiente** hasta que se registra el cobro.
- **RN-5:** El estado de pago es **independiente** de la máquina de estados del pedido (RN-EST-1..6):
  un pedido puede estar pendiente de pago en cualquier etapa de preparación o entrega, y puede
  finalizarse (`estado=3`) sin que el pago se haya marcado (caso real de cobro contra entrega que
  luego no se concilia).
- **RN-6:** El **monto recibido** y el **vuelto** son auxiliares de caja. El origen no los conserva
  como campos persistentes del pedido (sólo guarda `pago`); rafi **debería** persistirlos para
  trazabilidad y arqueo de caja (ver sección 11).
- **RN-7:** El estado de pago **no** debe confundirse con el flag de **facturación** (`factura`,
  RN-FAC-1 / RF-PAY-003): facturar describe si el cliente pidió comprobante; pagar describe si el
  dinero ingresó. En el origen ambos conceptos se mezclan en los reportes (ver RN-8 y sección 11).
- **RN-8:** Los **reportes** del origen (`can_pizzas_sinfact`, `can_sinfact`) identifican los pedidos
  "sin facturar" usando el flag `factura = "No"` y lo tratan, de hecho, como proxy de pendiente de
  cobro. Es un acoplamiento incorrecto: rafi debe contar pendientes por el **estado de pago real**
  (RN-4), no por `factura` (ver RF-REP-001 y sección 11).
- **RN-9:** Registrar o cambiar el método/estado de pago requiere **sesión válida** (RN-SES-4) y queda
  asociado al usuario que opera la caja (trazabilidad, RN-ROL-3).

## 6. Datos y entidades
Escribe/lee el campo **`pago`** del **Pedido** (`Pedidos.pago`, texto): codifica el **método** y el
**estado** de pago. Lee el **total** del pedido (`precio`). Ver `referencia/modelo-de-dominio.md`
(entidad Pedido).

- Obligatorio para considerar un pedido **cobrado**: método + estado = pagado.
- Por defecto: estado = **pendiente**.
- Auxiliares (no persistidos en el origen; recomendados en rafi): `monto_recibido`, `vuelto`,
  `cobrado_por` (usuario), `pagado_en` (timestamp).

> El origen guarda método y estado **dentro de un único campo de texto** (`pago`). rafi debería
> modelarlos como **campos estructurados** (método enumerado configurable + booleano/estado de pago),
> no como un string libre (ver sección 11).

## 7. Estados y transiciones
Estado de pago propio del pedido, **ortogonal** a la máquina de estados de preparación/entrega
(RN-EST-1..6, sección 1 de las reglas transversales):

| Antes | Acción | Después |
|-------|--------|---------|
| (nuevo) | Confirmar pedido sin cobro | **Pendiente** |
| Pendiente | Registrar cobro (efectivo/otro) | **Pagado** |
| Pagado | Corrección (RF-PED-004) | **Pendiente** (reverso manual, con permiso) |

No hay estados intermedios (parcial) en el origen: el pago es binario pagado/pendiente.

## 8. Casos borde y manejo de errores
- **Monto recibido menor al total:** el vuelto sería negativo ⇒ advertir "falta cobrar"; no marcar
  pagado automáticamente (RN-2).
- **Total cambia tras registrar el pago:** si se edita el pedido (se agrega/quita un ítem) después de
  marcar pagado, el monto cobrado puede quedar desfasado ⇒ rafi debe **recalcular** y, si el total
  sube, volver a pendiente o advertir diferencia.
- **Pedido finalizado sin pago marcado:** permitido en el origen (RN-5); rafi debe poder **listarlo**
  como pendiente real, no ocultarlo.
- **Método de pago no configurado / vacío:** tratar como pendiente; no asumir efectivo.
- **Doble registro / reenvío:** registrar pago debe ser idempotente respecto al pedido (no duplicar
  cobros al reenviar por tiempo real; cf. idempotencia de RF-PED-002).
- **Cierre de pago no implementado en SYS:** `terminar_pedido_thread` es un **stub** (`return`) y los
  botones efectivo/tarjeta (`button_money`/`button_credit`) no tienen comando asociado ⇒ en esta
  versión del back-office la pestaña de pago calcula el vuelto pero **no captura el método ni cierra
  el pago**. rafi debe completar este flujo (ver sección 11).
- **Reporte que cuenta pendientes por `factura`:** ver RN-8 — bug de origen a corregir.

## 9. Criterios de aceptación
- [ ] DADO un pedido con total T y método **efectivo**, CUANDO el cajero ingresa un monto recibido M,
      ENTONCES el sistema muestra vuelto = M − T (en Gs, entero).
- [ ] DADO M menor que T, ENTONCES el sistema advierte que falta cobrar y **no** marca el pedido como
      pagado.
- [ ] DADO un pedido recién creado sin registrar cobro, ENTONCES su estado de pago es **pendiente**.
- [ ] DADO un pedido **pendiente**, CUANDO el cajero registra el cobro, ENTONCES queda **pagado** y el
      cambio se difunde a las demás terminales sin recargar (RF-PED-007).
- [ ] DADO un pedido en cualquier etapa de preparación o entrega, ENTONCES su estado de pago puede ser
      pagado o pendiente con independencia de esa etapa (RN-5).
- [ ] DADO el método de pago, ENTONCES se elige de una **lista configurable** y no de valores
      cableados (RN-1).
- [ ] DADO un cierre de jornada, ENTONCES los pedidos pendientes de cobro se cuentan por su **estado de
      pago real**, no por el flag de factura (RN-8).

## 10. Fuera de alcance
- Cobro electrónico con QR (generación del QR, acreditación) → RF-PAY-002.
- Lógica de facturación / flag por RUC → RF-PAY-003 y RN-FAC-1.
- Impresión del comprobante de venta → RF-PAY-004.
- Reportes de recaudación del día → RF-REP-001 (esta spec sólo aporta el dato de estado de pago).
- Pasarela de pagos integrada por API (tokenización, webhooks) → Aspiracional (catálogo).

## 11. Notas de migración / diferencias con el origen
- **Campo de texto único y diminuto.** El origen guarda el pago en un solo string de **5 caracteres**
  (`Pedidos.pago varchar(5)`, nullable), que apenas alcanza para un código de método y deja sin lugar
  el estado pagado/pendiente. rafi debe **separar** método (enumerado **configurable**, RN-1) y estado
  de pago (pagado/pendiente, RN-4) en datos estructurados, y modelar el estado como un campo propio en
  vez de inferirlo de otros flags.
- **Flujo de cierre de pago incompleto (stub).** En el back-office, `terminar_pedido_thread` no hace
  nada (`return`) y los botones de método de pago no están cableados a ningún manejador: la UI muestra
  el cálculo de vuelto pero no persiste el método elegido. El servidor sí persiste el `pago` que le
  llegue (`new_p`), pero el cliente de origen no lo está enviando desde esta pantalla. rafi debe
  implementar el cierre de pago completo (captura de método + estado + envío).
- **Conteos de reporte acoplados a `factura`.** `can_pizzas_sinfact` suma `precio` de los pedidos con
  `factura == "No"` y `can_sinfact` cuenta los `factura == "No"` finalizados, usando facturación como
  sustituto de "no pagado" (RN-7/RN-8). rafi debe rehacer estos conteos sobre el **estado de pago
  real**, manteniendo `factura` (RF-PAY-003) como concepto separado.
- **Reportes acoplados a `factura`.** El origen cuenta "no pagados" usando `factura = "No"`, mezclando
  *facturar* con *cobrar* (RN-7/RN-8). Es un bug funcional: rafi debe contar pendientes por el estado
  de pago real y mantener `factura` (RF-PAY-003) como concepto separado.
- **Vuelto efímero.** El monto recibido y el vuelto se calculan en la UI (`pestaña_pago`) y **no** se
  persisten. rafi debería guardarlos (más `cobrado_por` y timestamp) para arqueo de caja y auditoría
  (RN-6).
- **Sin pago parcial ni multi-medio.** El origen modela pago binario y un solo método por pedido. Si
  el negocio lo requiere, rafi puede contemplar pagos divididos (parte efectivo, parte tarjeta) como
  extensión; no es comportamiento del origen.
- **Desfase total-vs-cobrado.** El origen no revalida el pago si el total cambia tras cobrar; rafi
  debe recalcular y advertir (sección 8).
- **Medios atados al mercado.** Efectivo y QR de Bancard se conservan como medios reales del mercado
  Paraguay, pero la **lista** de medios es configurable, no cableada.
