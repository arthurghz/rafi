# RF-PED-001: Creación de pedido (mostrador / teléfono)

| Campo | Valor |
|-------|-------|
| **Módulo** | Pedidos |
| **Estado en origen** | ✅ Real |
| **Origen legado** | SRV `Server.py` acción `new_p` (creación/edición de pedido + sus ítems); SYS `main.py` (ventana de toma de pedido), `libs/pedidoTemplate.py` |
| **Prioridad** | Alta |
| **Depende de** | RF-MEN-001 (catálogo), RF-MEN-002/003/004 (variantes, combinaciones, modificadores), RF-CLI-001/003 (cliente y RUC), RF-DEL-001 (costo de envío), RF-USR-001 (sesión), RF-PED-003 (estados), RF-PED-007 (tiempo real) |

## 1. Propósito
Permitir que un cajero/vendedor cargue un pedido completo de un cliente (en mostrador o por
teléfono), con sus productos, modalidad de entrega y datos de facturación, generando un pedido único
que entra de inmediato al flujo de preparación y, si corresponde, de reparto.

## 2. Actores
- **Cajero/Vendedor**: carga el pedido. Actor principal.
- **Administrador**: puede cargar pedidos sin restricción.
- **Sistema**: asigna número, hora de ingreso y estado inicial; calcula el total; difunde el pedido a
  las demás terminales (preparación, reparto, móvil).

(Ver roles en `referencia/reglas-de-negocio-transversales.md`.)

## 3. Historias de usuario
- **Como** cajero **quiero** cargar rápidamente los productos de un pedido **para** no demorar al
  cliente en mostrador o al teléfono.
- **Como** cajero **quiero** que el total se calcule solo (incluyendo variantes, modificadores,
  combinaciones y envío) **para** cobrar el monto correcto sin hacer cuentas.
- **Como** área de preparación **quiero** que el pedido confirmado aparezca al instante **para**
  empezar a producirlo.

## 4. Comportamiento funcional
Flujo principal (alta de un pedido nuevo):

1. El cajero abre la pantalla de nuevo pedido (requiere sesión válida, RF-USR-001).
2. **Datos del cliente:** ingresa nombre y, opcionalmente, teléfono, RUC y dirección.
   - Si ingresa RUC, el sistema puede autocompletar la razón social vía consulta turuc (RF-CLI-003).
   - Si el cliente ya existe, puede seleccionarse para reusar sus datos y direcciones (RF-CLI-002).
3. **Modalidad de entrega:** elige entrega a domicilio, retiro en local o consumo en el local.
   - Si es a domicilio, la ubicación (`ubicacion_maps`) y el teléfono son necesarios para calcular el
     costo de envío (RF-DEL-001) y para el reparto.
4. **Carga de ítems:** agrega productos del catálogo (RF-MEN-001):
   - Producto simple, producto con variantes, **producto divisible** en fracciones (RF-MEN-002) con
     precio de combinación (RF-MEN-003), y **modificadores/adicionales** (RF-MEN-004).
   - Cada ítem se añade con su contenido, precio resuelto y **categoría**.
5. **Observaciones:** puede registrar observación interna (para preparación) y observación de entrega.
6. **Facturación:** marca si requiere factura. Si hay RUC, se fuerza `factura = Si` (RN-FAC-1).
7. **Pago:** registra el método/estado de pago (RF-PAY-001); puede quedar pendiente.
8. **Totales:** el sistema mantiene el total (`precio`) en tiempo real al agregar/quitar ítems; para
   entrega a domicilio suma el costo de la zona.
9. **Confirmación:** al confirmar, el sistema:
   - Asigna un **número de pedido** correlativo.
   - Registra **hora de ingreso** (`tiempo` = HH:MM:SS).
   - Fija el estado inicial: `estado=1` (Vigente) y el pedido en la **primera etapa** del pipeline de
     preparación (RN-EST-1).
   - Guarda al autor (`tomado_por`).
   - Persiste el pedido y sus ítems de forma atómica.
   - **Difunde** el nuevo pedido a todas las terminales (RF-PED-007), disparando la alerta de
     preparación (RF-COC-004).

Variante — **edición** del mismo pedido antes de avanzar: ver RF-PED-004.

## 5. Reglas de negocio
- **RN-1:** El número de pedido es correlativo y se reinicia en el cierre de jornada (RF-CFG-004).
- **RN-2:** Un pedido nuevo nace con `estado=1` y en la primera etapa de preparación (RN-EST-1).
- **RN-3:** `precio` = suma de los precios resueltos de todos los ítems (con variantes, combinaciones
  y modificadores ya aplicados, RN-COMB-1..4) **+** costo de envío cuando la modalidad es a domicilio
  (RN-DEL-1).
- **RN-4:** Si hay RUC ⇒ `factura = Si` (RN-FAC-1).
- **RN-5:** Para entrega a domicilio se requiere ubicación y teléfono; sin ubicación no puede
  calcularse el costo de envío.
- **RN-6:** Nombre y datos de texto se normalizan a mayúsculas; el teléfono se normaliza a +595
  (RF-CLI-004).
- **RN-7:** Cada ítem pertenece a una **categoría configurable** del catálogo (RN-CAT-1). Los
  comportamientos derivados (qué cuenta para conteos, qué se resalta o imprime) se determinan por
  atributos de la categoría/producto, **no** por códigos fijos (RN-CAT-2).
- **RN-8:** El pedido registra `tomado_por` = usuario autenticado que lo creó.

## 6. Datos y entidades
Escribe: **Pedido** y sus **Ítems**. Puede crear/leer **Cliente**. Lee el **catálogo** (productos,
categorías, modificadores, combinaciones). Ver `referencia/modelo-de-dominio.md`.

Campos mínimos al crear: `cliente`, modalidad (`para`), al menos un ítem, `precio`, `tiempo`,
`estado=1`, etapa inicial, `tomado_por`. Opcionales: `ruc`, `telefono`, `ubicacion`,
`ubicacion_maps`, `factura`, `pago`, `observacion_mostrador`, `observacion_calle`, `prioridad`
(def. 1), `horario`.

## 7. Estados y transiciones
Sólo crea el pedido en su estado inicial (`estado=1`, primera etapa). Las transiciones posteriores
las gobiernan RF-PED-003 / RF-COC-002. No hay "borrador" persistido: el pedido existe al confirmar.

## 8. Casos borde y manejo de errores
- **Pedido sin ítems:** no debe poder confirmarse.
- **Domicilio sin ubicación válida:** bloquear o advertir; no se puede calcular costo (RN-5).
- **RUC inexistente o sin respuesta de turuc:** permitir continuar con el RUC ingresado a mano; la
  consulta es asistencia, no bloqueo (RF-CLI-003).
- **Pérdida de conexión al confirmar:** la confirmación es atómica (pedido + ítems) o no ocurre.
- **Combinación no tabulada:** aplicar fallback al precio mayor (RN-COMB-2).
- **Doble confirmación / reenvío:** evitar duplicar el pedido (idempotencia; ver RF-PED-002).

## 9. Criterios de aceptación
- [ ] DADO un cajero autenticado, CUANDO confirma un pedido con ≥1 ítem, ENTONCES se crea con número
      correlativo, hora de ingreso, `estado=1` y primera etapa de preparación.
- [ ] DADO un producto divisible con dos fracciones de distinto precio, ENTONCES el ítem se cobra
      según la matriz de combinación (RN-COMB-1) y no la suma directa.
- [ ] DADO un pedido con RUC, ENTONCES `factura` queda en `Si` automáticamente.
- [ ] DADO modalidad a domicilio con ubicación dentro de una zona de cobertura, ENTONCES el total
      incluye la tarifa de esa zona.
- [ ] DADO un pedido confirmado, ENTONCES aparece en preparación en todas las terminales sin recargar
      y con alerta.
- [ ] DADO un intento de confirmar sin ítems, ENTONCES el sistema lo impide.
- [ ] DADO `tomado_por`, ENTONCES queda registrado el usuario creador.

## 10. Fuera de alcance
- Avance de etapas de preparación/entrega → RF-PED-003, RF-COC-002.
- Edición posterior → RF-PED-004. Eliminación → RF-PED-005.
- Cálculo detallado de precios del catálogo → RF-MEN-002/003/004.
- Creación rápida desde móvil → RF-PED-002 / RF-PED-010.
- Cobro y comprobante → módulo Pagos (RF-PAY-*).

## 11. Notas de migración / diferencias con el origen
- En el sistema de origen la creación y la edición conviven en una misma acción (`new_p`) con mucha
  lógica de UI acoplada. En rafi conviene **separar** "crear" de "editar" y mover la lógica de
  precios al dominio (no a la vista).
- El origen ataba la categoría del ítem a un entero fijo por rubro; rafi usa **categorías
  configurables** (RN-CAT-1/2).
- La idempotencia sólo estaba garantizada en la app móvil (vía `uuid`); aplicarla de forma uniforme.
- La normalización de texto y teléfono estaba dispersa en utilidades; centralizarla como regla de dominio.
