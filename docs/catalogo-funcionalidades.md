# Catálogo de funcionalidades — rafi

Índice maestro de todas las funcionalidades a especificar para **rafi**, una plataforma de gestión
para **negocios gastronómicos en general** (restaurantes, cafés, comida rápida, food trucks, etc.).

> **Origen y alcance.** rafi nace del conocimiento de un sistema gastronómico previo (SGLG), pero
> **no es para un rubro específico**. Las funcionalidades del sistema de origen se toman como fuente
> de verdad del **comportamiento real**, y se **generalizan**: cualquier concepto atado a un rubro
> particular (tipos de producto, etapas de preparación, zonas) se modela como **configurable**. Las
> especificaciones son agnósticas de tecnología y de rubro.

## Leyenda de estado

| Estado | Significado |
|--------|-------------|
| ✅ **Real** | Comportamiento existente y funcional en el sistema de origen. Se generaliza y especifica. |
| 🟡 **Parcial** | Existe pero incompleto/stub en el origen. Se especifica el comportamiento esperado marcando los huecos. |
| 💡 **Aspiracional** | No existe en el sistema de origen. No se especifica como "a copiar"; se lista al final como decisión de producto. |

**Origen** indica de qué app del sistema previo proviene el comportamiento (sólo trazabilidad):
`SRV` = servidor · `SYS` = back-office · `KIT` = display de preparación · `APP` = app móvil.

---

## 1. Pedidos (`PED`)

| Código | Funcionalidad | Estado | Origen |
|--------|---------------|--------|--------|
| RF-PED-001 | Creación de pedido (mostrador / teléfono) | ✅ | SRV, SYS |
| RF-PED-002 | Creación rápida de pedido desde móvil | ✅ | SRV, APP |
| RF-PED-003 | Ciclo de vida y máquina de estados del pedido | ✅ | SRV, SYS, KIT, APP |
| RF-PED-004 | Edición de datos del pedido | ✅ | SRV, SYS, APP |
| RF-PED-005 | Eliminación de pedido | ✅ | SRV, SYS |
| RF-PED-006 | Búsqueda y filtrado de pedidos | ✅ | SYS, APP |
| RF-PED-007 | Sincronización en tiempo real | ✅ | SRV, SYS, KIT, APP |
| RF-PED-008 | "Vino a buscar" (cliente retira en local) | ✅ | SRV, APP |
| RF-PED-009 | Cambio de prioridad del pedido | 🟡 | SRV, KIT |
| RF-PED-010 | Pedidos rápidos de mostrador (registro y gestión) | ✅ | SRV, SYS |

## 2. Preparación / Cocina (`COC`)

| Código | Funcionalidad | Estado | Origen |
|--------|---------------|--------|--------|
| RF-COC-001 | Display de pedidos en preparación (tablero de comandas) | ✅ | KIT |
| RF-COC-002 | Avance por etapas de preparación (configurables) | ✅ | SRV, KIT |
| RF-COC-003 | Estaciones de preparación (vistas por estación) | ✅ | KIT |
| RF-COC-004 | Alertas sonoras y aviso de nuevas solicitudes | ✅ | KIT |
| RF-COC-005 | Medición de tiempos por etapa | ✅ | SRV, KIT, APP |
| RF-COC-006 | Impresión de comanda / ticket (ESC/POS) | ✅ | KIT |

## 3. Entrega y Logística (`DEL`)

| Código | Funcionalidad | Estado | Origen |
|--------|---------------|--------|--------|
| RF-DEL-001 | Cálculo de costo de envío por zona (punto-en-polígono) | ✅ | SRV, SYS |
| RF-DEL-002 | Gestión de zonas de cobertura (polígonos y tarifas) | ✅ | SRV |
| RF-DEL-003 | Agrupación de pedidos en lotes de reparto | ✅ | SRV, KIT, APP |
| RF-DEL-004 | Asignación de repartidor a pedido/lote | ✅ | SRV, SYS |
| RF-DEL-005 | Solicitud de ubicación al repartidor vía mensajería | ✅ | SRV |
| RF-DEL-006 | Solicitud de ayuda de reparto | ✅ | SRV |
| RF-DEL-007 | Estimación de demora / ETA | 🟡 | SRV |
| RF-DEL-008 | Captura y enlace de ubicación (mapa) | ✅ | SRV, SYS, APP |

## 4. Catálogo / Menú (`MEN`)

| Código | Funcionalidad | Estado | Origen |
|--------|---------------|--------|--------|
| RF-MEN-001 | Catálogo de productos (categorías, notas predefinidas) | ✅ | SRV, SYS, APP |
| RF-MEN-002 | Productos divisibles (fracciones / porciones) | ✅ | SRV, SYS, APP |
| RF-MEN-003 | Precio de combinaciones (divisibles y combos) | ✅ | SRV, APP |
| RF-MEN-004 | Modificadores y adicionales (precio entero / por fracción) | ✅ | SRV, SYS, APP |
| RF-MEN-005 | Administración del catálogo (ABM de productos) | 🟡 | SYS |
| RF-MEN-006 | Control de stock de productos | 🟡 | SRV |

## 5. Clientes (`CLI`)

| Código | Funcionalidad | Estado | Origen |
|--------|---------------|--------|--------|
| RF-CLI-001 | Ficha de cliente (alta/edición) | ✅ | SRV, SYS |
| RF-CLI-002 | Búsqueda de clientes | ✅ | SYS |
| RF-CLI-003 | Consulta de RUC online (turuc.com.py) | ✅ | SYS, APP |
| RF-CLI-004 | Normalización de teléfono (+595) y datos | ✅ | SYS |

## 6. Mensajería / Notificaciones (`WA`)

| Código | Funcionalidad | Estado | Origen |
|--------|---------------|--------|--------|
| RF-WA-001 | Bot de WhatsApp (conexión y comandos) | ✅ | SYS, SRV |
| RF-WA-002 | Parsing de mensajes (nombre, RUC, teléfono, ubicación) | ✅ | SYS |
| RF-WA-003 | Envío de datos del pedido al repartidor | ✅ | SRV, SYS |
| RF-WA-004 | Avisos de estado al cliente | 🟡 | SYS |

## 7. Pagos y Facturación (`PAY`)

| Código | Funcionalidad | Estado | Origen |
|--------|---------------|--------|--------|
| RF-PAY-001 | Registro de método y estado de pago | ✅ | SRV, SYS |
| RF-PAY-002 | Cobro con QR de Bancard | ✅ | SYS |
| RF-PAY-003 | Indicador de factura requerida (RUC ⇒ factura) | ✅ | SRV, SYS |
| RF-PAY-004 | Impresión de comprobante de venta | 🟡 | SYS, KIT |

## 8. Usuarios y Roles (`USR`)

| Código | Funcionalidad | Estado | Origen |
|--------|---------------|--------|--------|
| RF-USR-001 | Autenticación (login, JWT, hash de contraseña) | ✅ | SRV, SYS, KIT, APP |
| RF-USR-002 | Roles y permisos | ✅ | SRV |
| RF-USR-003 | Gestión de sesión (expiración, refresh, inactividad) | ✅ | SRV |
| RF-USR-004 | Trazabilidad de autor del pedido (tomado por / asignado) | ✅ | SRV, KIT, APP |

## 9. Reportes (`REP`)

| Código | Funcionalidad | Estado | Origen |
|--------|---------------|--------|--------|
| RF-REP-001 | Reporte de ventas del día | ✅ | SYS |
| RF-REP-002 | Reporte de productos vendidos | ✅ | SYS |

## 10. Configuración (`CFG`)

| Código | Funcionalidad | Estado | Origen |
|--------|---------------|--------|--------|
| RF-CFG-001 | Parámetros de conexión y entorno | ✅ | SRV, SYS, KIT, APP |
| RF-CFG-002 | Temas y colores de interfaz | ✅ | SYS, KIT, APP |
| RF-CFG-003 | Configuración de impresora | ✅ | KIT |
| RF-CFG-004 | Cierre de día / reinicio de jornada | ✅ | SRV |

---

## Funcionalidades 💡 Aspiracionales (no presentes en el sistema de origen)

Decisiones de producto para rafi, no comportamiento a "copiar":

- **Facturación electrónica SIFEN** (timbrado, QR fiscal). El origen sólo tiene un flag `factura` y
  una impresión rudimentaria.
- **Portal de autoservicio para clientes finales** (catálogo + carrito + seguimiento online).
- **Analítica predictiva de demanda / dashboard ejecutivo / constructor de reportes.**
- **Operación multi-sucursal / multi-negocio (multi-tenant).**
- **Control de inventario completo** (insumos, recetas, descuento por venta, alertas). En el origen
  sólo hay un campo de cantidad sin lógica → ver RF-MEN-006.
- **Pasarela de pagos integrada por API** (tokenización, webhooks). El cobro actual es por
  automatización de navegador → ver RF-PAY-002.
- **Recuperación de contraseña, multi-dispositivo, auditoría de acciones, backup en la nube.**

---

## Resumen de alcance

- **Funcionalidades reales a especificar:** ~50 (✅ y 🟡) en 10 módulos, todas **generalizadas** a
  gastronomía general.
- **Aspiracionales:** 7 áreas, a decidir como producto.
