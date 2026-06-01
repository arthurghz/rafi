# Reglas de negocio transversales — rafi

Reglas que aplican a varias funcionalidades. Las especificaciones individuales las referencian en
vez de repetirlas. Los valores concretos del sistema de origen se incluyen sólo como **datos de
ejemplo / configuración**, no como verdades fijas del rubro: rafi es para gastronomía **general** y
todo lo específico de un negocio es **configurable**.

---

## 1. Máquina de estados del pedido

rafi modela el avance con **dos** dimensiones independientes pero coordinadas.

### 1.1 Estado general (`estado`)
| Valor | Nombre | Significado |
|-------|--------|-------------|
| 1 | Vigente / En espera | Pedido activo, aún en el local. |
| 2 | En tránsito / Despachado | Salió a reparto o está saliendo. |
| 3 | Finalizado | Completado (entregado o retirado). |

### 1.2 Etapa de preparación (`estado_cocina`) — **configurable**
El pedido avanza por un **pipeline de etapas definido por cada negocio**. No hay etapas fijas por
rubro. El pipeline es una secuencia ordenada de etapas; cada negocio define cuáles usa y sus nombres.

**Pipeline de ejemplo** (el sistema de origen usaba 6 etapas; sirve sólo de referencia):

| Orden | Etapa (ejemplo genérico) |
|-------|--------------------------|
| 1 | Recepción / Armado |
| 2 | En cola |
| 3 | En preparación |
| 4 | Terminación / Listo |
| 5 | Despacho |
| 6 | Entregado |

### 1.3 Transiciones
- **RN-EST-1:** Un pedido nuevo arranca en `estado=1` y en la **primera etapa** del pipeline.
- **RN-EST-2:** El avance entre etapas es **secuencial** según el pipeline configurado. Distintas
  **estaciones** (RF-COC-003) pueden ser responsables de distintos tramos del pipeline.
- **RN-EST-3:** Cada transición de etapa registra su timestamp (`*Time`) — base de los reportes de
  tiempos (RF-COC-005).
- **RN-EST-4:** Un pedido sólo puede liberarse a reparto cuando alcanzó la etapa marcada como
  "listo para despacho" **y** su modalidad es entrega a domicilio.
- **RN-EST-5:** Al asignarse a reparto: `estado=2`. Al completarse: `estado=3`.
- **RN-EST-6:** El flujo normal no contempla transiciones inversas (sólo correcciones manuales con permiso).

> El sistema de origen tenía etapas atadas a un rubro y codificadas en el cliente. En rafi el pipeline
> es **dato de configuración** (ver RF-CFG y RF-COC-002/003).

---

## 2. Roles y permisos

Roles genéricos (entre paréntesis, el código del sistema de origen para trazabilidad):

| Rol | Nivel | Alcance |
|-----|-------|---------|
| Administrador (`ADMIN`) | TOTAL | Acceso completo, incluida configuración. |
| Cajero / Vendedor (`CALLE`) | LIMITADO | Toma de pedidos y cobros. |
| Atención al cliente (`AT_CLIENTE`) | específico | Atención y soporte. |
| Repartidor (`DELIVERY`) | reparto | Identificado por teléfono para la mensajería. |
| Servicio / Bot (`BOT`) | servicio | Cuenta del bot de mensajería. |

- **RN-ROL-1:** Las contraseñas se guardan con hash **SHA-256**.
- **RN-ROL-2:** No replicar credenciales por defecto del sistema de origen.
- **RN-ROL-3:** Cada pedido guarda **tomado por** (autor) y, si es reparto, **asignado** (repartidor)
  — base de trazabilidad y de reportes por persona.
- **RN-ROL-4:** Los roles y sus permisos deben ser configurables (no cableados en la UI como en el origen).

---

## 3. Sesión y autenticación

- **RN-SES-1:** El login emite un **JWT** con expiración de **1 hora**.
- **RN-SES-2:** Si el token expiró, el servidor emite uno nuevo automáticamente (refresh transparente).
- **RN-SES-3:** Se registra `last_activity`; la inactividad mayor a **1 hora** retira al usuario de la sesión.
- **RN-SES-4:** Toda operación va acompañada de `user` + `token`.

---

## 4. Zonas y costo de envío

El costo se determina por **punto-en-polígono**: se toman las coordenadas del cliente
(`ubicacion_maps`) y se busca en qué **zona de cobertura** caen. Cada zona tiene una **tarifa**.

- **RN-DEL-1:** El costo es la tarifa de la zona que contiene el punto del cliente.
- **RN-DEL-2:** Si el punto no cae en ninguna zona, no hay cobertura automática (acción a decidir: bloquear, tarifa manual, etc.).
- **RN-DEL-3:** Las zonas (polígonos + tarifa + etiqueta de color) son **datos de configuración**
  editables (ver RF-DEL-002). El sistema de origen las traía fijas en un archivo y atadas a una
  ciudad puntual; en rafi son administrables y multi-localidad.

> **Datos de ejemplo del origen:** ~15 zonas con tarifas de 5.000 a 15.000 Gs. Son sólo un ejemplo
> de carga inicial, no una regla del producto.

---

## 5. Precios de combinaciones (productos divisibles y combos)

Cuando un producto **divisible** se compone de fracciones de distinto precio, el total **no** es la
suma directa: se resuelve con una **matriz de combinación** `a/b = output` (a = mayor, b = menor).
La misma idea aplica a **combos** (conjuntos de productos con precio especial).

- **RN-COMB-1:** Para una combinación fracción+fracción se busca `(mayor, menor)` en la matriz y se usa `output`.
- **RN-COMB-2:** Si la combinación no está en la matriz, se usa el **precio mayor** de las fracciones (fallback del origen).
- **RN-COMB-3:** Modificadores sobre una fracción usan `precio_mitad`; sobre el producto entero usan `precio`.
- **RN-COMB-4:** La matriz de combinaciones y las reglas de combos son **datos de configuración** editables.

> **Datos de ejemplo del origen:** una matriz de ~15 pares de precios. Ilustrativo, no canónico.

---

## 6. Facturación

- **RN-FAC-1:** Si el pedido tiene **RUC**, se fuerza `factura = Si`.
- **RN-FAC-2:** El sistema de origen **no** implementa facturación electrónica fiscal (SIFEN): sólo
  registra el flag `factura` y un flag `impreso`. Cualquier integración fiscal en rafi es
  **funcionalidad nueva** (ver Aspiracionales del catálogo).

---

## 7. Integraciones externas (estado real, mercado Paraguay)

| Integración | Uso | Forma real |
|-------------|-----|-----------|
| **turuc.com.py** | Razón social por RUC | API HTTP: `GET fast.turuc.com.py/api/contribuyente/search?search=<ruc>&page=0` → `data.contribuyentes[].{ruc, razonSocial}`. |
| **Bancard** | Cobro con QR | **Automatización de navegador** sobre `comercios.bancard.com.py/ventas-qr` (no API). |
| **WhatsApp** | Bot de pedidos/avisos | `whatsapp-web.js` (Puppeteer) sobre WhatsApp Web. Comandos: `!h`, `!<id>`, `!!<id>`. |
| **Mapas** | Ubicación | Enlaces de mapa desde `lat,lon`; sin ruteo. |
| **Estimador de demora (ML)** | Estimar espera | Modelo que corre periódicamente y publica `demora`. El modelo entrenado no está en el origen. |

- **RN-INT-1:** Las consultas de RUC deberían cachearse para no golpear el servicio externo repetidamente.
- **RN-INT-2:** El cobro por automatización de navegador es frágil; candidato a reemplazo por API oficial.

---

## 8. Protocolo de tiempo real (referencia)

El sistema de origen sincroniza por WebSocket con un sobre `{type, user, token, ...}` y respuestas
`{type, status, metadata:{demora}, ...}`. rafi no está obligado a conservar el protocolo, pero sí el
**conjunto de eventos de negocio**. Acciones reales observadas:

`connect`, `get_elements`, `get_all`, `get_clients`, `get_kitchen`, `get_pedidos_calle`,
`new_p`, `new_p_calle`, `new_c`, `state_change`, `change_kitchen`, `change_priority`,
`delete_p`, `delete_c`, `delivery_p`, `add_to_new_cluster`, `add_to_cluster`,
`set_location`, `get_location`, `set_personal_info`, `editar_ubicacion_calle`,
`vino_a_buscar`, `delivery_help`, `factu_print`, `kill`.

---

## 9. Categorías de producto (en vez de tipos fijos)

- **RN-CAT-1:** Los productos se agrupan en **categorías configurables**, no en tipos cableados. El
  sistema de origen usaba un entero fijo por ítem (`tipo`: 1/2/3) atado a un rubro; en rafi eso se
  reemplaza por categorías definidas por cada negocio.
- **RN-CAT-2:** Comportamientos que el origen ataba a un tipo concreto (qué cuenta para "cantidad",
  qué se resalta en la comanda, qué se imprime) deben expresarse como **atributos/banderas de la
  categoría o del producto**, no como números mágicos.
