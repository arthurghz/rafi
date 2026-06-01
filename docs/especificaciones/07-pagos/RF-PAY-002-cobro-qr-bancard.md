# RF-PAY-002: Cobro con QR de Bancard

| Campo | Valor |
|-------|-------|
| **Módulo** | Pagos y Facturación |
| **Estado en origen** | ✅ Real |
| **Origen legado** | SYS `libs/bancard.py` clase `BancardDriver` (automatización de navegador con Selenium sobre `comercios.bancard.com.py/ventas-qr`: carga monto + descripción, espera el QR, captura la imagen, le superpone el monto y la copia al portapapeles) |
| **Prioridad** | Media |
| **Depende de** | RF-PAY-001 (registro de método/estado de pago), RF-PED-001 (pedido y total a cobrar), RF-CFG-001 (parámetros de conexión y credenciales), RN-INT-2 (integración frágil) |

## 1. Propósito
Permitir que el cajero genere, desde el sistema, un **código QR de cobro de Bancard** por el monto
exacto del pedido para que el cliente pague escaneándolo con su billetera/app bancaria, sin tener que
operar el portal de Bancard en una pestaña aparte ni teclear el monto a mano.

## 2. Actores
- **Cajero/Vendedor**: dispara la generación del QR de cobro y se lo muestra/envía al cliente. Actor
  principal.
- **Administrador**: puede cobrar sin restricción y configura las credenciales del comercio.
- **Sistema**: actúa como **agente de cobro** contra el portal de Bancard (hoy por automatización de
  navegador), obtiene el QR, le superpone el monto y lo deja disponible para mostrarlo o pegarlo.

(Ver roles en `referencia/reglas-de-negocio-transversales.md`, RN-ROL-x.)

## 3. Historias de usuario
- **Como** cajero **quiero** generar el QR de cobro de Bancard por el total del pedido con un solo
  clic **para** cobrar sin abrir el portal de Bancard ni tipear el monto.
- **Como** cajero **quiero** que el QR muestre el monto encima de la imagen **para** confirmar de un
  vistazo que el cobro es por el importe correcto antes de mostrárselo al cliente.
- **Como** cajero **quiero** poder pegar/compartir el QR rápidamente (p. ej. enviarlo por mensajería)
  **para** cobrar también a clientes que no están en mostrador.

## 4. Comportamiento funcional
Flujo principal (generar un QR de cobro por el total de un pedido):

1. El cajero, sobre un pedido con su total ya calculado (RF-PED-001), solicita **cobrar con QR de
   Bancard** indicando el **monto** (por defecto el total del pedido, en Guaraníes enteros) y,
   opcionalmente, una **descripción/concepto** (p. ej. el número de pedido).
2. El sistema abre/usa una **sesión autenticada de cobro** contra el portal de Bancard
   (`comercios.bancard.com.py/ventas-qr`) usando las credenciales del comercio configuradas
   (RF-CFG-001).
3. El sistema **carga el monto** y la **descripción** en el formulario de venta-QR del portal y
   confirma la solicitud de cobro.
4. El sistema **espera** a que el portal genere y muestre el **código QR** del cobro (espera con
   reintentos hasta que el QR esté disponible o se agote el tiempo).
5. El sistema **captura la imagen del QR** generado.
6. El sistema **superpone sobre la imagen el monto** del cobro (etiqueta legible con el importe en
   Gs), de modo que la imagen final lleve el QR + el monto.
7. El sistema deja la imagen resultante **disponible para el cajero**: la copia al **portapapeles**
   (para pegarla donde se necesite) y/o la muestra en pantalla para enseñársela al cliente o enviarla
   por mensajería (RF-WA-*).
8. El cliente **escanea el QR** y paga desde su app. El resultado del pago se registra contra el
   pedido mediante RF-PAY-001 (estado de pago); el cobro QR en sí **no confirma automáticamente** la
   acreditación (ver §8 y §11).

Variante — **reintento**: si la generación falla (sesión caída, QR que no aparece, cambio de la
página del portal), el cajero puede reintentar; el cobro es **idempotente por intención** (un nuevo
intento genera un nuevo QR por el mismo monto, no duplica una venta ya pagada).

Variante — **monto manual**: el cajero puede cobrar un monto distinto al total (p. ej. una seña),
ingresándolo explícitamente.

## 5. Reglas de negocio
- **RN-1:** El cobro QR se realiza **por automatización de navegador** sobre
  `comercios.bancard.com.py/ventas-qr`; **no** usa una API oficial de Bancard. Es una integración
  **frágil** sujeta a cambios del portal (RN-INT-2).
- **RN-2:** El **monto** del cobro es un entero en **Guaraníes (Gs)** (sin decimales). Por defecto es
  el `precio` (total) del pedido (RF-PED-001); puede sobrescribirse manualmente.
- **RN-3:** Se envía una **descripción/concepto** opcional junto al monto (p. ej. el número de
  pedido) para identificar el cobro en el portal de Bancard.
- **RN-4:** El sistema **espera con reintentos** a que el QR aparezca; si no aparece dentro del tiempo
  máximo configurado, la operación se considera fallida (sin QR a mostrar).
- **RN-5:** La imagen final **lleva el monto superpuesto** sobre el QR, para verificación visual del
  importe antes de cobrarlo.
- **RN-6:** El resultado se entrega **copiado al portapapeles** (y/o mostrado en pantalla) para que el
  cajero lo pegue/comparta sin pasos extra.
- **RN-7:** Las **credenciales del comercio** Bancard son configuración sensible (RF-CFG-001); no se
  cablean en el cliente ni se versionan, y no se replican credenciales por defecto del origen
  (análogo a RN-ROL-2).
- **RN-8:** La generación del QR **no cambia el estado de pago** del pedido por sí sola: la
  conciliación del pago acreditado se registra por RF-PAY-001 (hoy de forma manual; ver §11).
- **RN-9:** Reintentar la generación produce un **nuevo QR por el mismo monto**; no debe interpretarse
  como una segunda venta.

## 6. Datos y entidades
- **Lee:** del **Pedido** (`referencia/modelo-de-dominio.md`) el total (`precio`) como monto por
  defecto y el identificador (`id_pedidos`) para la descripción del cobro.
- **Lee:** de configuración (RF-CFG-001) las **credenciales del comercio** Bancard y los parámetros
  de la integración (URL del portal, tiempos de espera).
- **Escribe (indirecto):** a través de RF-PAY-001 puede registrarse el **método/estado de pago**
  (`pago`) del pedido como "QR Bancard". La entidad de cobro QR en sí es **estado efímero** (imagen
  generada en memoria/portapapeles), no una tabla persistente del origen.

Entradas mínimas para generar el QR: **monto** (Gs, entero) y **credenciales** válidas del comercio.
Opcional: **descripción/concepto**.

## 7. Estados y transiciones
No modifica la máquina de estados del pedido (RN-EST-x) ni, por sí sola, el estado de pago. Es una
acción auxiliar de cobro. La transición del estado de pago a "pagado" se hace en RF-PAY-001 una vez
confirmada la acreditación.

## 8. Casos borde y manejo de errores
- **Portal no disponible / sesión no autenticada:** sin credenciales válidas o con el portal caído,
  no se puede generar el QR; informar el error y permitir reintento.
- **QR que no aparece en el tiempo esperado:** la espera con reintentos (RN-4) vence ⇒ operación
  fallida, sin imagen; el cajero reintenta o cobra por otro medio.
- **Cambio en la página del portal (selectores/layout):** al ser automatización de navegador, un
  cambio de Bancard puede romper la carga del monto o la captura del QR ⇒ falla controlada, no debe
  colgar la app (RN-INT-2).
- **Monto inválido (0, negativo o no entero):** rechazar antes de abrir el portal; el monto debe ser
  un entero positivo en Gs.
- **Portapapeles no disponible (entorno sin GUI/headless):** degradar a mostrar/guardar la imagen sin
  abortar el cobro.
- **Doble disparo:** generar dos QR no debe registrar dos ventas; la acreditación real se concilia una
  sola vez por RF-PAY-001 (RN-9).
- **Cliente paga un monto distinto / no paga:** el QR no garantiza acreditación; la verificación del
  pago efectivo es responsabilidad del cajero/RF-PAY-001 hasta que exista conciliación automática
  (§11).

## 9. Criterios de aceptación
- [ ] DADO un pedido con total calculado, CUANDO el cajero pide cobrar con QR de Bancard, ENTONCES el
      sistema genera un QR por ese monto sin que el cajero teclee el importe en el portal.
- [ ] DADO un QR generado, ENTONCES la imagen resultante muestra el **monto superpuesto** sobre el QR.
- [ ] DADO un QR generado, ENTONCES la imagen queda **copiada al portapapeles** (o mostrada) lista
      para pegar/compartir.
- [ ] DADO que el portal no devuelve el QR dentro del tiempo máximo, ENTONCES la operación se reporta
      como fallida y permite reintento, sin colgar la aplicación.
- [ ] DADO un monto inválido (≤ 0 o no entero), ENTONCES el sistema lo rechaza antes de contactar al
      portal.
- [ ] DADO que se genera un segundo QR por el mismo pedido, ENTONCES no se registra una segunda venta;
      la acreditación se concilia una sola vez (RF-PAY-001).
- [ ] DADO un cobro por monto manual distinto del total, ENTONCES el QR se genera por el monto
      ingresado.

## 10. Fuera de alcance
- Registro y cambio del **estado de pago** del pedido → RF-PAY-001.
- Indicador de **factura requerida** (RUC ⇒ factura) → RF-PAY-003 / RN-FAC-1.
- **Impresión** de comprobante de venta → RF-PAY-004.
- **Conciliación/acreditación automática** del pago y **facturación electrónica fiscal (SIFEN)** → no
  existen en el origen; son decisiones de producto (Aspiracionales del catálogo).
- Otros medios de pago (efectivo, transferencia, etc.) → RF-PAY-001.

## 11. Notas de migración / diferencias con el origen
- **Integración frágil (RN-INT-2):** el origen cobra con **automatización de navegador** (Selenium)
  sobre `comercios.bancard.com.py/ventas-qr`, llenando el formulario y **capturando la pantalla** del
  QR. Cualquier cambio de layout, selectores o flujo de login del portal rompe el cobro. En rafi el
  candidato claro es **reemplazarlo por la API oficial de Bancard** (creación de cobro QR + webhook
  de confirmación), eliminando la dependencia del navegador y del portapapeles.
- **Sin conciliación de pago:** el origen genera el QR pero **no confirma la acreditación**; el estado
  de pago se marca a mano (RF-PAY-001). rafi debería **cerrar el ciclo** recibiendo la confirmación de
  pago (webhook/consulta) y actualizando el estado automáticamente (RN-8).
- **Superposición del monto y portapapeles** son soluciones de UI atadas a un escritorio con GUI: en
  una app web conviene **renderizar el QR + monto** como recurso descargable/compartible (incl. envío
  por mensajería, RF-WA-*) en vez de depender del portapapeles del SO.
- **Credenciales:** centralizarlas como configuración segura del comercio (RF-CFG-001), nunca
  embebidas; soportar múltiples comercios de cara a operación multi-negocio (Aspiracional).
- **Esperas fijas/reintentos:** las esperas del scraping deben ser **configurables** y con manejo de
  error robusto para no bloquear al cajero (RN-4).
