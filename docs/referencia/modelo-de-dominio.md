# Modelo de dominio y glosario — rafi

Entidades del dominio para una plataforma de gestión gastronómica **general**. El modelo se deriva
del comportamiento real del sistema de origen, pero **generalizado**: nada queda atado a un rubro
específico. rafi puede rediseñar el almacenamiento; aquí importa el **significado** de cada entidad.

> Moneda: **Guaraníes (Gs)**, enteros sin decimales (mercado: Paraguay).
> Los nombres de campo del sistema de origen se citan entre paréntesis sólo para trazabilidad.

## Entidades

### Pedido (`Pedidos`)
La unidad central: una venta con uno o más ítems.

| Concepto | Campo origen | Tipo | Notas |
|----------|--------------|------|-------|
| Identificador | `id_pedidos` | int | Correlativo; se reinicia en el cierre de jornada. |
| Cliente (nombre) | `cliente` / `nombre` | texto | Normalizado a mayúsculas. |
| Total | `precio` | int (Gs) | Suma de ítems (+ envío si aplica). |
| Modalidad | `para` | enum | Entrega a domicilio / Retiro en local / Consumo en el local. (Configurable.) |
| Requiere factura | `factura` | `Si`/`No` | Si hay RUC ⇒ `Si` (ver reglas transversales). |
| Método/estado de pago | `pago` | texto | Ver módulo Pagos. |
| Hora de ingreso | `tiempo` | `HH:MM:SS` | |
| Dirección (texto) | `ubicacion` / `ubicacion_calle` | texto | |
| Ubicación (coords) | `ubicacion_maps` | `lat,lon` | Para entrega a domicilio. |
| Estado general | `estado` | int | Vigente / En tránsito / Finalizado (ver máquina de estados). |
| Etapa de preparación | `estado_cocina` | int | Posición en el pipeline de preparación **configurable**. |
| Observación interna | `observacion_mostrador` | texto | Notas para preparación. |
| Observación de entrega | `observacion_calle` | texto | Notas de reparto. |
| RUC | `ruc` | texto | Identificador fiscal del cliente. |
| Teléfono | `telefono` | texto | Normalizado a +595. |
| Prioridad | `prioridad` | int | 1 = normal; ≥2 = urgente (resaltado). |
| Avisar | `avisar` | flag | Marca de notificación. |
| Horario | `horario` | texto | Pedido programado. |
| Asignado a | `asignado` | FK Usuario | Repartidor. |
| Comprobante impreso | `impreso` | flag | |
| Tomado por | `tomado_por` | FK Usuario | Quién cargó el pedido. |
| Marcas de tiempo por etapa | `repositorioTime`, `hornoTime`, `sobreHorno`, `salidaTime`, `entregaTime` | `HH:MM:SS` | Timestamp de cada transición de etapa (genéricos; mapean a las etapas configuradas). |
| Vino a buscar | `busca` | bool | El cliente vino a retirar. |

**Relación:** un Pedido tiene muchos Ítems.

### Ítem de pedido (`Detallespedido`)
Una línea del pedido: un producto (con sus opciones) y su precio.

| Concepto | Campo origen | Tipo | Notas |
|----------|--------------|------|-------|
| Id | `id_detalle_pedidos` | int | |
| Pedido | `id_pedidos` | FK | |
| Contenido | `contenido` | texto | Producto elegido, incl. fracciones y modificadores (ver codificación). |
| Precio | `precio` | int (Gs) | Precio resuelto del ítem. |
| Categoría | `tipo` | ref | Categoría del producto (configurable; en el origen era un entero por tipo). |

**Codificación de contenido (convención del origen, a normalizar en rafi):**
- Producto **divisible** por fracciones: `OPCION_A/OPCION_B` (separador `/`).
- **Modificadores/adicionales:** `OPCION##MODIFICADOR` (separador `##`); en divisibles puede aplicarse por fracción.

> En rafi conviene modelar esto con estructura (producto + variante + fracciones + modificadores),
> no con strings delimitados.

### Producto (catálogo)
Generalización de los ítems vendibles. Reemplaza los tipos fijos del origen por un modelo flexible.

| Concepto | Notas |
|----------|-------|
| Nombre | |
| Categoría | Agrupa productos (configurable). Sustituye al `tipo` fijo del origen. |
| Precio base | int (Gs). |
| Disponible | Habilitado/deshabilitado para la venta. |
| Variantes | Opciones con su propio precio (p. ej. tamaños). |
| Divisible | Si el producto puede componerse de **fracciones** (p. ej. media porción), con matriz de combinación. |
| Modificadores | Adicionales con `precio` (entero) y `precio_mitad` (por fracción). |
| Notas predefinidas | Observaciones reutilizables (`Observaciones.observacion`). |
| Promo/etiqueta | `promo`. |

> Equivalencias con el origen: las tablas `Pizzas`, `Bebidas`, `Toppings`, `Observaciones` y la
> matriz de `combinaciones` se unifican en este modelo de **Producto + Categoría + Modificador +
> reglas de combinación**.

### Usuario (`Usuarios`)
Personal del sistema.

| Concepto | Campo origen | Notas |
|----------|--------------|-------|
| Id | `id_usuarios` | |
| Nombre / Usuario | `nombre` / `usuario` | login |
| Contraseña | `contrasena` | hash SHA-256 |
| Teléfono | `telefono` | identifica repartidores ante el bot |
| Rol | `rol` | ver roles transversales |
| Token | `token` | JWT vigente |
| Última actividad / Host | `last_activity` / `host` | control de sesión |

### Cliente (`Clientes`)
Base para autocompletar pedidos: `id_clientes`, `nombre`, `ruc`, `telefono`, `direccion`.

### Estructuras operativas (estado vivo de la jornada)
No son tablas; son estado en tiempo real (en el origen vivían en Redis):
- **Lote de reparto (`delivery_lote`):** `{clave_lote: [id_pedidos]}` para repartos en tanda.
- **Tiempos de preparación (`kitchen_data`):** timestamps de cada etapa por pedido.
- **Pedidos rápidos de mostrador (`pedidos_calle`):** pedidos de retiro con id propio.
- **Vino a buscar (`vino_a_buscar`):** `{id_pedido: repartidor}`.

## Glosario

| Término | Significado |
|---------|-------------|
| **Modalidad** (`para`) | Forma de entrega del pedido: a domicilio, retiro en local, consumo en el local (configurable). |
| **Pedido rápido de mostrador** | Pedido de retiro registrado aparte del flujo de reparto. |
| **Lote** | Conjunto de pedidos de reparto agrupados para enviarse juntos con un repartidor. |
| **Etapa de preparación** | Paso del pipeline configurable por el que avanza un pedido en producción. |
| **Estación** | Punto/terminal que atiende ciertas etapas de preparación (vista filtrada). |
| **Producto divisible** | Producto que admite componerse de fracciones (p. ej. media + media). |
| **Modificador / adicional** | Opción que se agrega a un producto, con precio entero o por fracción. |
| **RUC** | Registro Único del Contribuyente (identificador fiscal de Paraguay). |
| **turuc** | Servicio externo (turuc.com.py) para obtener razón social a partir del RUC. |
| **Bancard** | Procesador de pagos paraguayo (cobro con QR). |
| **Demora** | Tiempo estimado (minutos) de espera que el sistema muestra. |
