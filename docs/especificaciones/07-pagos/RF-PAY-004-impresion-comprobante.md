# RF-PAY-004: Impresión de comprobante de venta

| Campo | Valor |
|-------|-------|
| **Módulo** | Pagos y Facturación |
| **Estado en origen** | 🟡 Parcial |
| **Origen legado** | SYS `main.py:2727` `factu_print()` (arma el comprobante, lo vuelca a `factura.txt`, lo renderiza a `demo.docx` y lo manda a imprimir); SYS `main.py:1471,1584,2477` (disparadores del botón "Factura"); SYS `libs/factura_print.py:3` `imprimir()` (envío real a impresora — **stub**: `os.startfile(_filename,"print")`, sólo se invoca en `dev_mode`); SYS `libs/numlet.py` `Numero.a_letras` (número→letras; **sí** se usa desde `main.py:2826`, pero `factura_print.py` lo importa sin usar); SYS `libs/printer.py` (ejemplo de impresión `win32`, **código muerto**); SYS `src/images/btn_factura.png`; acción de tiempo real `factu_print` (protocolo `referencia/reglas-de-negocio-transversales.md` §8). La comanda de preparación vive aparte en KIT (RF-COC-006). |
| **Prioridad** | Media |
| **Depende de** | RF-PED-001 (pedido e ítems), RF-PAY-001 (método/estado de pago), RF-PAY-003 (indicador de factura), RF-CLI-003 (RUC / razón social), RF-CFG-003 (configuración de impresora) |

## 1. Propósito
Generar e imprimir un **comprobante de venta para el cliente** a partir de un pedido cobrado: el
detalle de lo vendido, los importes y los datos de facturación (incluido RUC/razón social cuando
corresponde), de modo que el cliente reciba un respaldo físico de su compra y el negocio deje
constancia de que el comprobante fue emitido.

## 2. Actores
- **Cajero/Vendedor**: dispara la impresión del comprobante al cobrar o a pedido del cliente. Actor principal.
- **Administrador**: imprime o reimprime sin restricción; configura la impresora y el encabezado del negocio.
- **Sistema**: arma el contenido del comprobante a partir del pedido, lo envía a la impresora y marca
  el pedido como comprobante impreso.

(Ver roles en `referencia/reglas-de-negocio-transversales.md` §2.)

## 3. Historias de usuario
- **Como** cajero **quiero** imprimir el comprobante de venta de un pedido **para** entregarle al
  cliente un respaldo de su compra.
- **Como** cajero **quiero** que, si el cliente dio RUC, el comprobante incluya su RUC y razón social
  **para** cumplir con el pedido de factura del cliente.
- **Como** administrador **quiero** que quede registrado que el comprobante ya se imprimió **para**
  evitar reimpresiones por error y poder auditar.

## 4. Comportamiento funcional
Flujo principal (impresión del comprobante de un pedido):

1. El cajero selecciona un pedido existente (RF-PED-001) y elige **imprimir comprobante** (en el
   origen, el botón "Factura"). En el origen hay dos disparadores: con datos en curso de la toma de
   pedido (`tipo=0`) o sobre un pedido ya guardado (`tipo=1`).
2. El sistema **arma el contenido** del comprobante a partir del pedido y sus ítems:
   - Encabezado del negocio y **fecha** (día / mes en texto / año).
   - Datos del cliente: **nombre**, **RUC**, dirección (`ubicacion`) y **teléfono**.
   - **Detalle de ítems:** por cada ítem, cantidad, su descripción legible (producto, fracciones y
     modificadores/adicionales resueltos a texto) y precio (Gs).
   - **Total** en Guaraníes (Gs), enteros sin decimales.
   - **Total expresado en letras** (en el origen, vía `numlet`).
   - **IVA incluido**, calculado como `total / 11` (IVA 10% incluido, mercado Paraguay; ver RN-6).
   - Datos de facturación cuando aplica: **RUC** y razón social del cliente (RF-CLI-003).
3. El sistema **vuelca el contenido a un formato imprimible** y lo **envía a la impresora**
   configurada (RF-CFG-003).
4. Al imprimir con éxito, el sistema **marca el pedido como comprobante impreso** (`impreso`),
   evitando reimpresiones accidentales (RN-3), y **difunde** la marca a las demás terminales.
5. Variante — **reimpresión:** un usuario con permiso puede reimprimir un comprobante ya emitido; la
   reimpresión debe ser idéntica y quedar señalada como copia (RN-4).

Disparo remoto: en el origen, al imprimir un pedido guardado se emite la acción de tiempo real
`factu_print` con el `id_pedidos` (protocolo §8), que propaga la marca de impreso a las demás
terminales.

> **Estado real (🟡 Parcial).** En el origen el armado del contenido **sí** existe y es completo
> (`main.py:factu_print` compone encabezado, líneas, total, total en letras e IVA), pero el camino de
> impresión es **frágil y atado al rubro/SO**: (a) se renderiza a un documento de Word (`demo.docx`)
> calcado sobre un **formulario pre-impreso fijo** (posiciones por espacios en blanco y una marca "X"
> de casilla), no a un comprobante propio; (b) el envío real a impresora (`factura_print.imprimir`) es
> un **stub** `os.startfile(..., "print")` que sólo corre en `dev_mode`, y en el resto de los casos se
> hace `os.system("start demo.docx")` (ambos atados a Windows y al visor del SO); (c) **no** hay
> numeración fiscal ni timbrado. La impresión de comanda de preparación (ESC/POS) es **otra cosa** y
> vive en KIT (RF-COC-006). Esta spec define el comprobante **para el cliente** y marca lo que falta.

## 5. Reglas de negocio
- **RN-1:** El comprobante se genera a partir de un pedido existente y refleja exactamente sus ítems y
  su total (`precio`), incluyendo el costo de envío cuando la modalidad es a domicilio (RN-DEL-1).
- **RN-2:** Los importes se expresan en **Guaraníes (Gs)**, enteros sin decimales.
- **RN-3:** Tras una impresión exitosa, el pedido queda marcado como **comprobante impreso**
  (`impreso`). Esta marca es la señal para no reimprimir por defecto.
- **RN-4:** La **reimpresión** requiere permiso y debe identificarse como copia; no debe alterar el
  contenido original ni volver a "estrenar" la marca de impreso.
- **RN-5:** Si el cliente tiene **RUC**, el comprobante incluye RUC y razón social (consistente con
  RN-FAC-1: con RUC ⇒ `factura = Si`, ver RF-PAY-003 y `reglas-de-negocio-transversales.md` §6).
- **RN-6:** El comprobante incluye el **total en letras** (en el origen, `numlet.Numero(total).a_letras`)
  y el **IVA incluido** calculado como `total / 11` (IVA 10% del mercado Paraguay, ya contenido en el
  total). En rafi la tasa de IVA debe ser **configurable** (no cablear `/11`).
- **RN-7:** El contenido de cada ítem se muestra como **texto legible** generalizado: producto +
  variante + **fracciones** (para productos divisibles) + **modificadores/adicionales**, resueltos a
  partir de la codificación de `contenido` (ver modelo de dominio). No se exponen separadores
  internos (`/`, `##`) al cliente.
- **RN-8:** El encabezado del negocio y los datos del local son **configurables** (RF-CFG); no deben
  estar cableados a un negocio ni a un rubro.
- **RN-9:** El comprobante de venta es **independiente** de la comanda de preparación (RF-COC-006):
  distinto destinatario (cliente vs. estación), distinto contenido (precios/total vs. instrucciones de
  preparación) y, posiblemente, distinta impresora (RF-CFG-003).

## 6. Datos y entidades
Lee: **Pedido** (`Pedidos`) y sus **Ítems** (`Detallespedido`); en particular `precio` (total y por
ítem), `contenido`, `ruc`, `factura`, modalidad (`para`), `tiempo`. Lee datos del **Cliente**
(`Clientes`): `ruc`, razón social/`nombre`. Lee configuración de impresora y de encabezado (RF-CFG).
Escribe: la marca **comprobante impreso** (`impreso`) en el Pedido.

Ver `referencia/modelo-de-dominio.md`. Campos relevantes: `Pedidos.precio`, `Pedidos.ruc`,
`Pedidos.factura`, `Pedidos.impreso`, `Pedidos.para`, `Detallespedido.contenido`,
`Detallespedido.precio`.

No hay entidad "comprobante" persistida en el origen: el único rastro es el flag `impreso`. (Ver §11
para la propuesta de rafi.)

## 7. Estados y transiciones
Esta funcionalidad **no** cambia la máquina de estados del pedido (`estado` / etapa de preparación,
`referencia/reglas-de-negocio-transversales.md` §1). Sólo alterna el flag `impreso` del pedido:
`impreso = false → true` tras una impresión exitosa (RN-3). La reimpresión no vuelve a `false`
(RN-4).

## 8. Casos borde y manejo de errores
- **Impresora no disponible / sin papel:** informar el fallo y **no** marcar `impreso`; permitir
  reintento.
- **Stub del origen (sólo abre archivo):** fuera de `dev_mode` el origen sólo hace
  `os.system("start demo.docx")` (abre Word en el visor del SO) y en `dev_mode` usa el stub
  `os.startfile(..., "print")`; rafi debe enviar a una impresora real o exportar a PDF de forma
  explícita y agnóstica de SO (ver §11).
- **Pedido sin ítems:** no debe poder imprimirse un comprobante vacío.
- **RUC ausente pero `factura = Si`:** imprimir comprobante de venta sin razón social; advertir que
  falta el RUC para emisión fiscal (la facturación electrónica es Aspiracional, RN-FAC-2).
- **Reimpresión:** evitar reimpresión silenciosa; requerir confirmación/permiso y marcar como copia (RN-4).
- **Contenido con codificación cruda:** resolver `contenido` a texto legible; nunca imprimir
  separadores internos (RN-7).
- **Concurrencia (dos terminales imprimen el mismo pedido):** la marca `impreso` debe evitar doble
  emisión no intencional.
- **Solicitud remota `factu_print` a una terminal sin impresora:** degradar con aviso, no fallar en silencio.

## 9. Criterios de aceptación
- [ ] DADO un pedido con ≥1 ítem y total, CUANDO el cajero imprime el comprobante, ENTONCES se emite
      un comprobante con encabezado del negocio, detalle de ítems legible, costo de envío (si
      domicilio) y total en Gs.
- [ ] DADO un pedido con RUC, ENTONCES el comprobante incluye RUC y razón social (RN-5).
- [ ] DADO un ítem de producto divisible con modificadores, ENTONCES el comprobante muestra el detalle
      en texto legible sin separadores internos (`/`, `##`) (RN-7).
- [ ] DADO una impresión exitosa, ENTONCES el pedido queda marcado como comprobante impreso
      (`impreso`) (RN-3).
- [ ] DADO un pedido ya impreso, CUANDO un usuario sin permiso intenta reimprimir, ENTONCES el sistema
      lo impide o exige confirmación, y la copia se identifica como tal (RN-4).
- [ ] DADO un fallo de impresora, ENTONCES el pedido **no** queda marcado como impreso y se permite reintentar.
- [ ] DADO un total, ENTONCES el comprobante muestra el total en letras y el IVA incluido según la
      tasa configurada (RN-6).
- [ ] DADO un comprobante, ENTONCES su contenido y total coinciden exactamente con el pedido y con la
      comanda de preparación correspondiente (RF-COC-006), aunque el formato difiera (RN-9).

## 10. Fuera de alcance
- **Facturación electrónica fiscal (SIFEN), timbrado y numeración fiscal:** funcionalidad **nueva**
  (Aspiracional del catálogo); el origen sólo tiene el flag `factura` y `impreso` (RN-FAC-2).
- **Impresión de comanda de preparación (ESC/POS):** es RF-COC-006.
- **Indicador "factura requerida" / regla RUC ⇒ factura:** es RF-PAY-003 (RN-FAC-1).
- **Registro de método y estado de pago:** es RF-PAY-001. **Cobro con QR:** RF-PAY-002.
- **Configuración de la impresora (drivers, ancho, perfil ESC/POS):** es RF-CFG-003.

## 11. Notas de migración / diferencias con el origen
- **Render atado a formulario pre-impreso:** el origen arma el comprobante por **posiciones de
  espacios** sobre un `factura.txt`, lo mete en un `demo.docx` (python-docx, fuente Consolas 9pt, hoja
  oficio 8.5×14") y lo imprime tres veces por pasada (`for _ in range(3)`) calcado sobre un
  **formulario pre-impreso** con casilla "X". Es frágil y específico de un papel concreto. rafi debe
  **generar el comprobante completo** (no rellenar un formulario externo) y renderizarlo a impresora
  térmica/ESC/POS o PDF, agnóstico de SO.
- **Stub a reemplazar:** `factura_print.imprimir` es `os.startfile(..., "print")` (Windows) y sólo se
  invoca en `dev_mode`; el resto usa `os.system("start ...")`. Reemplazar por un envío de impresión real.
- **`printer.py` es código muerto:** es un ejemplo `win32api/win32print` que no se usa; descartarlo.
- **`numlet` sí se usa, pero mal ubicado:** `main.py` invoca `numlet.Numero(total).a_letras`, mientras
  que `factura_print.py` lo **importa sin usar**. En rafi: una sola utilidad de número→letras como
  servicio de dominio, con IVA y tasa **configurables** (hoy `total/11` está cableado).
- **Sin entidad de comprobante:** el origen sólo deja el flag `impreso` (y `change_factu` para
  difundirlo). rafi debería **persistir el comprobante** (número, fecha, total, líneas, IVA) para
  reimpresión fiel, auditoría y futura integración fiscal.
- **Generalización de rubro:** el contenido del comprobante debe componerse desde **categorías,
  productos divisibles (fracciones) y modificadores/adicionales** configurables (RN-CAT-1/2,
  RN-COMB-1..4), no desde tipos fijos ni nombres atados a un rubro.
- **Separar del comanda:** mantener clara la distinción entre **comprobante de venta** (cliente,
  precios, este RF) y **comanda de preparación** (estación, instrucciones, RF-COC-006), incluso si
  comparten infraestructura de impresión (RF-CFG-003), RN-9.
- **Disparo remoto `factu_print`:** conservar el **evento de negocio** ("imprimir comprobante en la
  terminal con impresora") sin obligar a replicar el protocolo WebSocket del origen (§8 transversal).
- **Se conserva del mercado Paraguay:** Guaraníes (Gs) y RUC/razón social (turuc, RF-CLI-003). La
  emisión fiscal real queda para SIFEN (Aspiracional).
