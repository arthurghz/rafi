# RF-PAY-003: Indicador de factura requerida (RUC ⇒ factura)

| Campo | Valor |
|---|---|
| **Módulo** | 07-pagos |
| **Estado en origen** | ✅ Real |
| **Origen legado** | `SRV` → `factu_print` (~líneas 862-874): marca `impreso=1` y difunde el evento; campo de cabecera de pedido `factura` (Si/No) derivado del RUC del cliente |
| **Prioridad** | Media |
| **Depende de** | RF-PED-001 (creación de pedido), RF-PAY-001 (registro de pago), RF-PAY-002 (medios de pago) |

---

## 1. Propósito

Permitir que cada pedido lleve un **indicador booleano de "factura requerida"** (`factura` = Sí/No) que determina si, al momento del cobro, se debe emitir un comprobante a nombre del cliente. El indicador se **deriva automáticamente** de la presencia de un identificador tributario válido (RUC) en los datos del cliente: si el cliente declara RUC, el pedido se marca como **factura = Sí** (RN-FAC-1). El sistema también registra cuándo el comprobante fue efectivamente **impreso** y difunde ese hecho al resto de las estaciones/terminales para evitar reimpresiones y mantener el estado de cobro consistente.

Esta funcionalidad cubre **únicamente la marca y la impresión local** del comprobante. **No** implementa facturación electrónica ni integración con la autoridad tributaria (ver RN-FAC-2 y sección 11).

## 2. Alcance

**Incluye:**
- Cálculo automático del indicador `factura` (Sí/No) a partir del RUC del cliente al crear/editar el pedido (RN-FAC-1).
- Edición manual del indicador `factura` por parte de personal autorizado (forzar Sí/No con independencia del RUC).
- Acción de impresión del comprobante que marca el pedido como **impreso** (`impreso = 1`) y difunde el evento a las terminales conectadas.
- Visualización del estado (factura requerida / ya impresa) en la pantalla de cobro y en los listados de pedidos.

**Excluye:**
- Facturación electrónica / timbrado electrónico ante la autoridad tributaria (RN-FAC-2; ver sección 11).
- Validación del dígito verificador del RUC contra un padrón externo (sólo se valida formato local; ver RF de datos de cliente).
- Numeración legal correlativa de comprobantes con control de rangos de timbrado (no existe en origen; ver sección 11).
- Notas de crédito / anulación fiscal del comprobante.

## 3. Actores y roles

Según catálogo de roles (RN-ROL-x en `referencia/reglas-de-negocio-transversales.md`):

- **Cajero / personal de cobro**: dispara la impresión del comprobante; puede ver el indicador `factura`.
- **Encargado / administrador**: puede **forzar** manualmente el indicador `factura` (Sí/No) y reimprimir según permisos (RN-ROL-x).
- **Cliente**: aporta (o no) el RUC; el RUC declarado es el insumo de RN-FAC-1.
- **Sistema (SRV)**: recalcula el indicador, marca `impreso=1` y difunde el evento a las terminales (RN-INT-x para el protocolo de difusión).

## 4. Precondiciones

1. Existe un pedido creado (RF-PED-001) con datos de cliente cargados.
2. El usuario tiene sesión activa con rol habilitado para cobrar/imprimir (RN-SES-x, RN-ROL-x).
3. El registro de cobro del pedido está disponible (RF-PAY-001).
4. La terminal de cobro/impresión está conectada al servidor (SRV) para recibir/emitir la difusión del evento (RN-INT-x).

## 5. Flujo principal

1. Al crear o editar un pedido, el sistema evalúa el campo RUC del cliente.
2. **Si el RUC está presente y tiene formato válido** → el sistema fija `factura = Sí` (RN-FAC-1).
3. **Si no hay RUC** → el sistema fija `factura = No` por defecto.
4. El indicador `factura` se persiste en la cabecera del pedido y se muestra en la pantalla de cobro y en los listados.
5. Al momento del cobro (RF-PAY-001), el cajero ejecuta la acción **Imprimir comprobante**.
6. El sistema genera la salida del comprobante en la impresora de la estación de cobro.
7. El servidor marca el pedido como **impreso** (`impreso = 1`) — equivalente legado: `factu_print` (~862-874).
8. El servidor **difunde** el evento de impresión a todas las terminales conectadas (RN-INT-x), de modo que el cambio de estado se refleje en tiempo real.
9. Las terminales actualizan la vista: el pedido aparece como **comprobante ya impreso** y la acción de impresión queda deshabilitada/reservada a reimpresión autorizada.

## 6. Flujos alternativos y excepciones

- **6.1 Cliente sin RUC pero solicita factura**: el encargado **fuerza** `factura = Sí` manualmente (RN-FAC-1 admite override por rol). El sistema persiste el cambio.
- **6.2 Cliente con RUC que no desea factura**: por defecto RN-FAC-1 marca `factura = Sí`; el encargado puede forzar `factura = No` según permiso (RN-ROL-x).
- **6.3 RUC con formato inválido**: el sistema no fija `factura = Sí` automáticamente y advierte; queda en `No` salvo override manual.
- **6.4 Reimpresión**: si el pedido ya está `impreso = 1`, una nueva impresión queda restringida a roles autorizados (reimpresión), evitando duplicados involuntarios.
- **6.5 Terminal desconectada al imprimir**: si la difusión no llega a una terminal (RN-INT-x), ésta reconcilia el estado `impreso` en su próxima sincronización; no se permite re-marcar `impreso` si el servidor ya lo registró.
- **6.6 Edición del RUC después de imprimir**: cambiar el RUC tras `impreso=1` **no** revierte la impresión ni reemite el comprobante (no hay anulación fiscal; ver sección 11). Sólo recalcula el indicador `factura` para futuras acciones.

## 7. Reglas de negocio

- **RN-1 (RN-FAC-1)**: Si el cliente declara un RUC con formato válido, el pedido se marca automáticamente con `factura = Sí`. Sin RUC, el valor por defecto es `factura = No`. (Detalle canónico en `referencia/reglas-de-negocio-transversales.md` → RN-FAC-1.)
- **RN-2**: El indicador `factura` admite **override manual** por roles autorizados (encargado/administrador), independientemente del RUC (RN-ROL-x).
- **RN-3**: La acción de impresión del comprobante marca el pedido como `impreso = 1` (estado de impresión, no estado fiscal). Equivalente legado: `factu_print`.
- **RN-4**: Tras `impreso = 1`, la impresión sólo puede repetirse como **reimpresión** por rol autorizado; la acción estándar queda deshabilitada para evitar duplicados.
- **RN-5**: El evento de impresión se **difunde** a todas las terminales conectadas según el protocolo de mensajería del servidor (RN-INT-x), garantizando consistencia de estado en tiempo real.
- **RN-6 (RN-FAC-2)**: El comprobante es de **impresión local**; **no** existe facturación electrónica ni transmisión a la autoridad tributaria. El sistema no asigna numeración legal timbrada ni valida contra padrón externo. (Detalle canónico en `referencia/reglas-de-negocio-transversales.md` → RN-FAC-2; ver sección 11.)
- **RN-7**: El monto base del comprobante proviene del total del pedido y de su registro de cobro (RF-PAY-001), expresado en Guaraníes (Gs).

## 8. Datos y entidades

Referencia: `referencia/modelo-de-dominio.md`.

- **Pedido (cabecera)**:
  - `factura` (booleano, Sí/No): indicador de factura requerida — RN-FAC-1.
  - `impreso` (booleano/entero 0|1): estado de impresión del comprobante — RN-3.
- **Cliente**:
  - `ruc` (texto): identificador tributario; insumo de RN-FAC-1.
- **Cobro / pago** (RF-PAY-001): aporta el total a comprobar (Gs).

No se introducen entidades nuevas; se utilizan campos ya presentes en la cabecera del pedido y en la ficha de cliente.

## 9. Integraciones

- **Difusión interna de eventos (SRV)**: el marcado `impreso=1` se propaga a las terminales conectadas mediante el protocolo de mensajería del servidor. Ver protocolo y catálogo de integraciones en `referencia/reglas-de-negocio-transversales.md` → RN-INT-x.
- **Impresora de la estación de cobro**: salida física del comprobante (dependiente del entorno de despliegue).
- **Sin integración tributaria externa**: no hay conexión con la autoridad fiscal ni servicios de facturación electrónica (RN-FAC-2).

## 10. Criterios de aceptación

- [ ] **DADO** un pedido con cliente que declara un RUC de formato válido, **CUANDO** se crea/edita el pedido, **ENTONCES** el indicador `factura` queda en **Sí** automáticamente (RN-FAC-1).
- [ ] **DADO** un pedido con cliente sin RUC, **CUANDO** se crea el pedido, **ENTONCES** `factura` queda en **No** por defecto.
- [ ] **DADO** un cliente sin RUC que pide factura, **CUANDO** un encargado fuerza `factura = Sí`, **ENTONCES** el valor se persiste con independencia del RUC (RN-2).
- [ ] **DADO** un RUC con formato inválido, **CUANDO** se evalúa RN-FAC-1, **ENTONCES** el sistema **no** marca `factura = Sí` automáticamente y advierte (6.3).
- [ ] **DADO** un pedido en cobro, **CUANDO** el cajero ejecuta Imprimir comprobante, **ENTONCES** el pedido queda con `impreso = 1` (RN-3) y el evento se difunde a las terminales conectadas (RN-5).
- [ ] **DADO** un pedido con `impreso = 1`, **CUANDO** un usuario sin rol de reimpresión intenta imprimir de nuevo, **ENTONCES** la acción estándar está deshabilitada y no se genera un duplicado (RN-4).
- [ ] **DADO** un pedido ya impreso, **CUANDO** se edita el RUC del cliente, **ENTONCES** no se revierte `impreso` ni se reemite el comprobante; sólo se recalcula `factura` para acciones futuras (6.6).
- [ ] **DADO** cualquier comprobante emitido, **CUANDO** se inspecciona, **ENTONCES** se confirma que es de impresión local, sin numeración legal timbrada ni transmisión tributaria (RN-6 / RN-FAC-2).

## 11. Notas de migración

- **Sin facturación electrónica (deuda crítica)**: el origen sólo imprime un comprobante local y marca `impreso=1` (`factu_print` ~862-874). **No** existe integración con la autoridad tributaria (SIFEN), ni numeración legal timbrada, ni control de rangos, ni anulación/nota de crédito fiscal (RN-FAC-2). Para el mercado Paraguay, **rafi** debería incorporar facturación electrónica conforme a la normativa vigente (timbrado, KuDE/representación gráfica, transmisión y acuse), tratando el `factura`/`impreso` legado como un estado interno previo a la emisión fiscal real.
- **Indicador `factura` como booleano derivado**: la regla RUC ⇒ factura=Sí (RN-FAC-1) está cableada como derivación automática. **rafi** debería convertirla en una **política configurable por negocio** (p. ej. "emitir factura siempre", "sólo con RUC", "a pedido"), ya que distintos rubros gastronómicos tienen prácticas fiscales distintas. El override manual por rol debe quedar auditado.
- **`impreso` mezcla impresión física y estado de cobro**: en el origen, `impreso=1` se usa como marca de "comprobante emitido" y a la vez gobierna la habilitación de la acción. Conviene **separar** en rafi: (a) estado fiscal del comprobante (emitido/anulado), (b) eventos de impresión/reimpresión (con auditoría), y (c) estado de cobro (RF-PAY-001).
- **Difusión acoplada al protocolo legado (SRV)**: la propagación del evento depende del protocolo de mensajería del servidor (RN-INT-x). En la migración debe garantizarse **idempotencia** (no re-marcar `impreso` ya registrado) y **reconciliación** ante terminales desconectadas (6.5).
- **Validación de RUC sólo de formato**: no se valida contra padrón externo. Si rafi adopta facturación electrónica, la validación del RUC/identificador del receptor pasa a ser requisito de la emisión fiscal.
- **Trazabilidad de override**: el origen no auditaba quién forzó `factura`. rafi debería registrar usuario, fecha y valor anterior en el cambio del indicador.
