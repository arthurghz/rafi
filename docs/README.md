# Especificaciones funcionales — rafi

Este directorio contiene las **especificaciones funcionales** de rafi (rafi.com.py), una plataforma
de gestión para **negocios gastronómicos en general** (restaurantes, cafés, comida rápida, food
trucks, etc.).

## Contexto

rafi es un desarrollo nuevo desde cero. Toma como punto de partida el **conocimiento funcional** de
un sistema gastronómico previo (SGLG), pero **no es para un rubro específico** ni hereda su
arquitectura. Estas especificaciones describen **qué hace cada funcionalidad** (comportamiento,
reglas, datos, criterios de aceptación) y son **agnósticas de tecnología, arquitectura y rubro**.

> **Principios rectores:**
> 1. **Comportamiento real como fuente de verdad.** Cada especificación se funda en el comportamiento
>    verificado del sistema de origen (código de `sglg-server`, `sglg-system`, `sglg-kitchen`,
>    `sglg-app`), no en listas de deseos. Lo que no existía se marca **Aspiracional** y se lista aparte.
> 2. **Generalización total.** Todo lo atado a un rubro particular del origen (tipos de producto fijos,
>    etapas de preparación, zonas, combinaciones) se modela como **configurable**. En el texto de las
>    especificaciones no debe quedar rastro del rubro original: se usa vocabulario genérico
>    (producto, categoría, etapa de preparación, modificador, zona, producto divisible).

## Cómo está organizado

| Documento | Contenido |
|-----------|-----------|
| [`catalogo-funcionalidades.md`](catalogo-funcionalidades.md) | Índice maestro de **todas** las funcionalidades, su estado (Real / Parcial / Aspiracional) y de qué app legada provienen. Empezar aquí. |
| [`plantilla-especificacion.md`](plantilla-especificacion.md) | Plantilla que sigue cada especificación. |
| [`referencia/modelo-de-dominio.md`](referencia/modelo-de-dominio.md) | Entidades del dominio, sus campos y relaciones. Glosario de términos. |
| [`referencia/reglas-de-negocio-transversales.md`](referencia/reglas-de-negocio-transversales.md) | Reglas que cruzan varios módulos: máquina de estados del pedido, zonas y costos de delivery, precios de combinaciones, roles, integraciones externas. |
| [`especificaciones/`](especificaciones/) | Una carpeta por módulo, una especificación por funcionalidad. |

## Módulos

1. **Pedidos** — toma, ciclo de vida, edición, búsqueda, tiempo real
2. **Cocina** — display, avance de estados, alertas, impresión de tickets
3. **Entrega y Logística** — costo por zona, lotes, asignación, ubicación, ETA
4. **Menú** — catálogo, pizzas enteras/divididas, toppings, combinaciones
5. **Clientes** — ficha de cliente, búsqueda, consulta de RUC
6. **WhatsApp / Notificaciones** — bot, parsing, avisos
7. **Pagos y Facturación** — métodos de pago, QR Bancard, factura, ticket
8. **Usuarios y Roles** — autenticación, roles, sesión
9. **Reportes** — ventas del día, items vendidos
10. **Configuración** — parámetros, temas, impresora, cierre de día

## Convención de identificadores

Cada funcionalidad tiene un código estable `RF-<MÓDULO>-<NNN>` (p. ej. `RF-PED-001`). Estos códigos
son la unidad de trazabilidad: se referencian entre especificaciones, en tickets y en pruebas. No se
reutilizan ni se renumeran.
