# RF-COC-006: Impresión de comanda / ticket (ESC/POS)

| Campo | Valor |
|-------|-------|
| **Módulo** | Preparación / Cocina |
| **Estado en origen** | ✅ Real |
| **Origen legado** | KIT `main.py` método `generador_ticket` (~851–967): compone y envía el ticket a la impresora térmica; apertura/configuración en `open_printer` (~360–366, origen: `printer.Serial`, profile `TM-T88IV`, `charcode="850"`). Disparado desde `recarga`/`o_bak` (~792–834) en el tablero de preparación. |
| **Prioridad** | Alta |
| **Depende de** | RF-PED-001 (datos del pedido e ítems), RF-PED-003 (estados), RF-MEN-001 (categorías de producto), RF-COC-001 (tablero desde donde se imprime), RF-COC-002 (avance de etapa que dispara la impresión), RF-CFG-003 (configuración de impresora), RF-DEL-003 (lote de reparto), RF-USR-004 (tomado por), RF-PAY-001 (estado de pago) |

## 1. Propósito
Generar e imprimir un **ticket físico de comanda** en una impresora térmica (ESC/POS) con todo lo que
el área de preparación, despacho y caja necesitan para producir, controlar y entregar un pedido: datos
del cliente, modalidad, ítems con precios, total, estado de pago y un **código de barras del número de
pedido** que permite identificarlo de un vistazo. Da respaldo en papel al flujo digital para negocios
gastronómicos que trabajan con comanda impresa.

## 2. Actores
- **Operador de preparación / despachante**: dispara la impresión al pasar el pedido por su etapa.
- **Cajero/Vendedor**: usa el ticket para controlar cobro y factura al entregar.
- **Repartidor**: usa el ticket impreso (y su código de barras) para identificar y armar el envío.
- **Sistema**: compone el contenido del ticket a partir del pedido, lo formatea para ESC/POS y lo envía
  a la impresora configurada.

(Ver roles en `referencia/reglas-de-negocio-transversales.md`, RN-ROL-1..4.)

## 3. Historias de usuario
- **Como** operador de preparación **quiero** que la comanda se imprima al avanzar el pedido **para**
  tener en papel qué producir y despachar sin depender de la pantalla.
- **Como** cajero **quiero** que el ticket muestre el total, si requiere factura y si ya está pagado
  **para** controlar el cobro al entregar.
- **Como** repartidor **quiero** un código de barras con el número de pedido en el ticket **para**
  identificar rápido cada pedido al armar el reparto.
- **Como** operador **quiero** que los ítems de ciertas categorías salgan resaltados **para** no
  pasarlos por alto al preparar.

## 4. Comportamiento funcional
Flujo principal (impresión de un pedido):

1. **Disparo:** la impresión se dispara al avanzar el pedido a la etapa marcada como "imprimir comanda"
   en su estación (RF-COC-002), o manualmente desde el tablero (RF-COC-001). En el origen ocurría al
   confirmar el avance desde la estación previa al despacho (`recarga`), con una opción de reimpresión
   manual (`o_bak`).
2. **Resolución de la impresora:** el sistema usa la impresora configurada (RF-CFG-003): conexión
   (puerto/red), *code page* y ancho de columnas. En el origen era una térmica ESC/POS, *code page*
   850 (Latin-1) para acentos y la "ñ"; ante fallo se reintenta reabriendo la impresora.
3. **Composición del ticket** (de arriba hacia abajo):
   1. **Lote de reparto** (si el pedido pertenece a un lote, RF-DEL-003): se imprime la etiqueta/clave
      del lote como encabezado destacado (texto grande, invertido), para agrupar físicamente los
      tickets de una misma tanda.
   2. **Número de pedido + hora de ingreso**: el `id` del pedido (destacado) y la hora de entrada
      (`tiempo`, HH:MM:SS).
   3. **Cliente**: nombre (centrado, destacado).
   4. **Ubicación y teléfono** (sólo si la modalidad es **entrega a domicilio**): dirección de texto y
      teléfono. Para retiro o consumo en el local no se imprime el bloque de domicilio.
   5. **"CON FACTURA"**: línea destacada (invertida) cuando el pedido requiere factura
      (`factura = Si`, RN-FAC-1).
   6. **Modalidad** (`para`): leyenda centrada según la modalidad (a domicilio / retiro en local /
      consumo en el local).
   7. **Observación interna** (`observacion_mostrador`), si existe: notas para preparación, destacadas.
   8. **Ítems**: una línea por ítem con su orden, contenido y precio (`N- <contenido> Gs. <precio>`).
      Los ítems de **categorías marcadas para resaltar** (RN-3) se imprimen destacados (invertidos). El
      contenido se muestra legible: producto, sus **fracciones** (producto divisible) y sus
      **modificadores/adicionales** decodificados a texto humano.
   9. **Total + conteo**: total del pedido (`precio`, en Gs) y el **conteo de ítems que cuentan** (sólo
      las categorías marcadas como "contables", RN-4).
   10. **"PAGADO"**: línea destacada (texto grande, invertido) cuando el pedido figura como pagado
       (`pago = Si`, RF-PAY-001).
   11. **Observación de entrega** (`observacion_calle`), si existe.
   12. **Tomado por** (`tomado_por`, RF-USR-004): nombre del usuario que cargó el pedido.
   13. **Código de barras del número de pedido**: el `id` codificado como código de barras (origen:
       CODE39) con su valor legible debajo.
   14. **Corte de papel**: comando de corte al final del ticket.
4. **Envío a la impresora:** el sistema transmite la secuencia ESC/POS a la impresora y cierra la
   conexión.

Variantes:
- **Reimpresión:** vuelve a generar el mismo ticket con los datos actuales del pedido.
- **Avance sin impresión:** ciertas transiciones de etapa avanzan el pedido **sin** imprimir (en el
  origen, el paso por la estación intermedia no imprimía); sólo la etapa configurada para comanda lo
  hace.
- **Pedido rápido de mostrador** (RF-PED-010): se imprime con su propio identificador y sin bloque de
  domicilio.

## 5. Reglas de negocio
- **RN-1:** El ticket se compone en este orden fijo: lote → número+hora → cliente → ubicación/teléfono
  (sólo domicilio) → CON FACTURA → modalidad → observación interna → ítems → total+conteo → PAGADO →
  observación de entrega → tomado por → código de barras → corte.
- **RN-2:** El **bloque de domicilio** (dirección + teléfono) se imprime **sólo** cuando la modalidad
  es entrega a domicilio.
- **RN-3:** Los ítems se **resaltan según un atributo configurable de su categoría** ("resaltar en
  comanda"), no según un código de tipo fijo (RN-CAT-1/2). En el origen se resaltaban (impresión
  invertida) los ítems de un tipo concreto del rubro (`valor.tipo == 2`); en rafi cada negocio decide
  qué categorías se destacan.
- **RN-4:** El **conteo** que acompaña al total suma únicamente los ítems de **categorías marcadas como
  contables** (atributo de categoría), no todos los ítems (RN-CAT-2). En el origen ese conteo se
  calculaba con un método atado a un tipo fijo del rubro (`cantidad_pizzas()`); aquí es configurable.
- **RN-5:** Si `factura = Si` se imprime la línea **"CON FACTURA"**; si `pago = Si` (RF-PAY-001) se
  imprime **"PAGADO"**. Ambas son líneas destacadas e independientes.
- **RN-6:** El **código de barras** codifica el número de pedido (`id`) y muestra su valor en texto
  legible debajo, para escaneo y lectura manual.
- **RN-7:** El **lote** (RF-DEL-003) se imprime como encabezado destacado sólo si el pedido pertenece a
  un lote.
- **RN-8:** El contenido de cada ítem se **decodifica a texto legible**: las fracciones de un producto
  divisible y los modificadores/adicionales se muestran con su producto; no se imprime la codificación
  interna (`/`, `##`) del origen (ver `referencia/modelo-de-dominio.md`).
- **RN-9:** El ticket usa el *code page* configurado para representar acentos y "ñ" (origen: 850). Si la
  impresora no soporta el juego de caracteres, los textos se normalizan/transliteran antes de imprimir.
- **RN-10:** Importes en **Guaraníes (Gs)**, enteros sin decimales; se recomienda separador de miles
  (el origen imprimía el entero crudo sin formato).
- **RN-11:** Las observaciones (interna y de entrega) se imprimen en mayúsculas cuando existen; si están
  vacías se omiten.
- **RN-12:** La impresión es de **sólo lectura** sobre el pedido: no cambia su estado (`estado`) ni su
  etapa de preparación (`estado_cocina`). El avance de etapa es una operación separada (RF-COC-002).

## 6. Datos y entidades
Lee **Pedido** y sus **Ítems** (`referencia/modelo-de-dominio.md`). Campos usados:
- Pedido: `id_pedidos`, `cliente`/`nombre`, `tiempo`, `para` (modalidad), `factura`, `pago`,
  `ubicacion`, `telefono`, `observacion_mostrador`, `observacion_calle`, `tomado_por`, `precio`.
- Ítem: `contenido` (con fracciones y modificadores; en el origen `pizza`), `precio`, categoría (`tipo`
  → **categoría configurable**).
- Catálogo/Categoría (RF-MEN-001): atributos **"resaltar en comanda"** y **"contable"** por categoría
  (RN-3, RN-4).
- Usuario (RF-USR-004): nombre del autor (`tomado_por` resuelto contra el catálogo de empleados).
- Estado vivo: pertenencia a **lote de reparto** (`delivery_lote` / matriz de lotes, RF-DEL-003).
- Configuración de impresora (RF-CFG-003): conexión, *code page*, ancho de columnas, tipo de código de
  barras.

Escribe: **nada del pedido**. La impresión no persiste cambios (RN-12).

## 7. Estados y transiciones
No cambia la máquina de estados del pedido (`estado`) ni la etapa de preparación (`estado_cocina`): es
de sólo lectura sobre el pedido (RN-12). En el origen la impresión iba acoplada al avance de etapa
(RF-COC-002), pero la **impresión en sí** no modifica datos. Ver máquina de estados en
`referencia/reglas-de-negocio-transversales.md` (RN-EST-1..6).

## 8. Casos borde y manejo de errores
- **Impresora desconectada / sin papel:** la operación falla; el sistema lo informa y reintenta
  reabriendo la impresora (en el origen: `except` + `open_printer(True)`). El avance de etapa no debe
  quedar bloqueado por un fallo de impresión.
- **Pedido sin ítems:** improbable (RF-PED-001 lo impide), pero el ticket debe imprimir igualmente
  cabecera, total y corte sin romperse.
- **Modalidad no domicilio sin dirección:** se omite el bloque de domicilio (RN-2), no es error.
- **Sin observaciones / sin teléfono / sin lote:** esos bloques se omiten; el resto se imprime.
- **Autor inexistente en el catálogo de empleados:** evitar que un `tomado_por` no resoluble aborte la
  impresión; imprimir un valor por defecto (en el origen, el acceso directo al diccionario podía fallar).
- **Caracteres fuera del *code page*:** se normalizan/transliteran (RN-9) en vez de imprimir basura.
- **Texto más ancho que la columna:** el contenido del ítem se ajusta/recorta a líneas para no
  desbordar las columnas configuradas.
- **Total muy largo / números grandes:** se formatea sin desalinear (RN-10).
- **Reimpresión / doble disparo:** cada disparo produce un ticket; no hay efectos sobre el pedido
  (RN-12).
- **Código de barras ilegible (id corto/largo):** se usa el simbolismo soportado por la impresora y se
  imprime siempre el valor legible debajo como respaldo (RN-6).

## 9. Criterios de aceptación
- [ ] DADO un pedido a domicilio pagado y con factura, CUANDO se imprime, ENTONCES el ticket contiene,
      en orden: número+hora, cliente, dirección+teléfono, "CON FACTURA", modalidad, ítems con precio,
      total+conteo, "PAGADO", observación de entrega, tomado por, código de barras y corte.
- [ ] DADO un pedido de retiro en local, ENTONCES el ticket **no** imprime el bloque de dirección ni
      teléfono.
- [ ] DADO un pedido sin pago registrado, ENTONCES **no** aparece la línea "PAGADO".
- [ ] DADO un pedido sin RUC/factura, ENTONCES **no** aparece la línea "CON FACTURA".
- [ ] DADO un ítem cuya categoría está marcada para resaltar, ENTONCES esa línea sale destacada y las
      demás en formato normal.
- [ ] DADO un pedido con ítems de categorías contables y no contables, ENTONCES el conteo junto al
      total cuenta sólo las categorías marcadas como contables.
- [ ] DADO un pedido perteneciente a un lote, ENTONCES el ticket imprime la etiqueta del lote como
      encabezado; si no pertenece a lote, no la imprime.
- [ ] DADO un ítem con producto divisible y modificadores, ENTONCES el ticket muestra sus fracciones y
      adicionales en texto legible (sin la codificación interna `/` ni `##`).
- [ ] DADO un nombre con acentos o "ñ", ENTONCES el texto se imprime correctamente según el *code page*
      configurado.
- [ ] DADO un número de pedido, ENTONCES el ticket incluye su código de barras con el valor legible
      debajo.
- [ ] DADO un fallo de impresora (sin papel/desconexión), ENTONCES la operación informa el error,
      reintenta abrir la impresora y **no** bloquea el avance de etapa del pedido.
- [ ] DADO un mismo pedido, CUANDO se reimprime, ENTONCES se genera un ticket equivalente sin alterar el
      estado ni la etapa del pedido.

## 10. Fuera de alcance
- Configuración de la impresora (conexión, *code page*, ancho, tipo de código de barras) → RF-CFG-003.
- Avance por etapas que dispara la impresión → RF-COC-002.
- Comprobante fiscal / facturación electrónica (SIFEN) → Aspiracional (ver catálogo); aquí sólo se
  imprime el flag "CON FACTURA".
- Impresión del **comprobante de venta** para el cliente como documento aparte → RF-PAY-004.
- Tiempos de preparación y alertas sonoras → RF-COC-005 / RF-COC-004.
- Decodificación de precios de combinaciones y modificadores → RF-MEN-002/003/004 (aquí sólo se
  **muestra** el precio ya resuelto).

## 11. Notas de migración / diferencias con el origen
- **Acoplamiento a un rubro (crítico):** el origen resaltaba los ítems de un **tipo fijo** (`tipo == 2`,
  número mágico) e incluía en el conteo otro tipo fijo (`cantidad_pizzas()`). En rafi esto se reemplaza
  por **atributos de categoría** configurables ("resaltar en comanda" y "contable", RN-3/RN-4,
  RN-CAT-1/2). Prohibido cablear tipos.
- **Codificación de contenido:** el origen imprimía el campo de contenido del ítem como string (con
  separadores `/` para fracciones y `##` para modificadores). rafi debe componer el texto desde la
  **estructura del ítem** (producto + fracciones + modificadores), no desde strings delimitados (RN-8).
- **Hardware cableado:** el origen asumía una `printer.Serial` con profile `TM-T88IV` y *code page* 850
  fijos en código. rafi debe parametrizar conexión, juego de caracteres, ancho y tipo de código de
  barras (RF-CFG-003) y soportar impresión por red y/o cola de impresión.
- **Lógica de formato en la vista:** en el origen el armado del ticket vivía en la app de display (KIT)
  mezclado con la UI y el avance de etapa (`recarga`/`generador_ticket`). Conviene mover la
  **composición del ticket** a un servicio de dominio reutilizable, independiente de quién lo dispare
  y desacoplado del avance de estado.
- **Impresión acoplada al avance:** el origen imprimía como efecto secundario de avanzar la etapa, y un
  fallo de impresora quedaba silenciado en un `except` amplio. rafi debe separar "avanzar etapa" de
  "imprimir comanda", manejar el error de impresión visiblemente y no perder el avance.
- **Código muerto:** existe una versión anterior de `generador_ticket` comentada (~970–1069) con leyenda
  para "comer en el lugar" y un `beep`; rafi debe consolidar una sola implementación e incluir la
  modalidad de consumo en el local como leyenda de modalidad.
- **Formato de importes:** el origen imprime el entero crudo (`Gs. {precio}`) sin separador de miles;
  rafi debería formatear para legibilidad (RN-10).
- **Resolución del autor:** el acceso a `EMPLEADOS_LIST[tomado_por]` puede fallar si el empleado no
  está cargado; rafi debe tolerarlo (ver casos borde).
- **Reimpresión y trazabilidad:** rafi podría registrar cuántas veces y por quién se imprimió un ticket
  (auditoría), algo que el origen no contemplaba; además el origen no marcaba un flag de impreso real
  pese a existir el campo `impreso` en el dominio.
