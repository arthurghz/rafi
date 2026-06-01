# RF-MEN-006: Control de stock de productos

| Campo | Valor |
|-------|-------|
| **Módulo** | Catálogo / Menú |
| **Estado en origen** | 🟡 Parcial |
| **Origen legado** | SRV `models.py` (tabla de catálogo de una categoría de producto con un campo de cantidad/existencia, sin lógica asociada); SRV `Server.py` (creación de ítems `new_p` y reporte de productos no descuentan ni consultan ese campo) |
| **Prioridad** | Media |
| **Depende de** | RF-MEN-001 (catálogo), RF-MEN-005 (ABM de productos), RF-PED-001 (creación de pedido), RF-PED-005 (eliminación de pedido), RF-REP-002 (productos vendidos) |

## 1. Propósito
Permitir que un negocio gastronómico sepa **cuántas unidades** de un producto tiene disponibles para
vender, evitando vender lo que ya no hay y avisando cuando un producto está por agotarse. En el
sistema de origen esto **existe sólo como un campo de cantidad** en el catálogo, **sin** ninguna
lógica que lo descuente, lo controle o lo alerte: esta especificación documenta lo que realmente hay
y define el comportamiento que rafi debería implementar (control de stock real).

## 2. Actores
- **Administrador**: define qué productos llevan control de stock, fija la cantidad disponible y los
  umbrales de alerta.
- **Cajero/Vendedor**: ve la disponibilidad al cargar un pedido (RF-PED-001) y recibe el bloqueo o
  aviso si un producto está agotado.
- **Sistema**: descuenta el stock al confirmar un pedido y lo repone al eliminar/anular; emite
  alertas de bajo stock.

(Ver roles en `referencia/reglas-de-negocio-transversales.md`, RN-ROL-1..4.)

## 3. Historias de usuario
- **Como** administrador **quiero** registrar cuántas unidades tengo de un producto **para** no
  prometer ventas que no puedo cumplir.
- **Como** cajero **quiero** que el sistema me avise (o me impida) cargar un producto agotado
  **para** no vender algo que no hay.
- **Como** administrador **quiero** una alerta cuando un producto baja de cierto nivel **para**
  reponer a tiempo.

## 4. Comportamiento funcional

### 4.1 Lo que existe hoy en el origen (estado real)
1. El catálogo del origen guarda, en la tabla de **una categoría de producto**, un campo de
   **cantidad/existencia** por producto (un número entero).
2. Ese campo se puede leer y escribir desde el ABM de catálogo (RF-MEN-005), pero **no participa de
   ninguna regla**: al cargar un ítem en un pedido (`new_p`, RF-PED-001) el sistema **no** consulta
   ni descuenta la cantidad; al eliminar un pedido (RF-PED-005) **no** la repone; no hay alertas ni
   bloqueos. Es, en la práctica, un **campo informativo huérfano** (ver Sección 11).
3. No existe el concepto de "producto sin control de stock" vs "producto con stock limitado": el
   campo está presente para una categoría, ausente para otras, y nadie lo evalúa.

### 4.2 Comportamiento esperado en rafi (a implementar)
1. **Marcado de productos:** por cada producto del catálogo, el administrador define si **lleva
   control de stock** (RN-1). Si no lo lleva, se considera de disponibilidad ilimitada y nada de lo
   siguiente aplica.
2. **Carga de existencias:** para un producto con control de stock, el administrador fija la
   **cantidad disponible** (entero ≥ 0) y, opcionalmente, un **umbral de bajo stock** (RN-2).
3. **Consulta al vender:** al agregar el producto a un pedido (RF-PED-001 / RF-PED-002), el sistema
   muestra la disponibilidad y, si está en 0, lo señala como **agotado**.
4. **Descuento al confirmar:** al confirmar el pedido, el sistema **descuenta** del stock la cantidad
   vendida de cada producto con control de stock (RN-3). El descuento es atómico con la creación del
   pedido.
5. **Reposición al anular/eliminar/editar:** si el pedido se elimina (RF-PED-005) o se edita quitando
   ítems (RF-PED-004), el stock descontado se **repone** (RN-4).
6. **Alertas:** cuando la cantidad disponible cae al **umbral de bajo stock** o por debajo, el sistema
   emite un aviso al administrador (RN-5). Cuando llega a 0, el producto pasa a **agotado**.
7. **Productos divisibles y modificadores:** el descuento se calcula sobre la **unidad de stock** del
   producto, considerando fracciones (RF-MEN-002) y combos (RF-MEN-003) según la unidad configurada
   (RN-6). Los modificadores/adicionales (RF-MEN-004) pueden o no llevar su propio stock (RN-7).

## 5. Reglas de negocio
- **RN-1:** Cada producto define un atributo **lleva control de stock** (sí/no). Sin él, se asume
  disponibilidad ilimitada y se omiten descuentos, bloqueos y alertas.
- **RN-2:** La **cantidad disponible** es un entero ≥ 0. El **umbral de bajo stock** es un entero ≥ 0
  opcional; por defecto 0 (sólo avisa al agotarse). Ambos son **configurables por producto** (no
  cableados por categoría, contrario al origen — RN-CAT-1/2).
- **RN-3:** Al confirmar un pedido, por cada ítem de un producto con control de stock:
  `cantidad_disponible := cantidad_disponible − unidades_vendidas`. El descuento es **atómico** con la
  persistencia del pedido (todo o nada).
- **RN-4:** Al eliminar un pedido o quitar un ítem, el stock previamente descontado se **repone**
  (operación inversa de RN-3). La reposición también es atómica.
- **RN-5:** Si `cantidad_disponible ≤ umbral_bajo_stock`, se marca **bajo stock** y se notifica al
  administrador. Si `cantidad_disponible = 0`, el producto queda **agotado**.
- **RN-6:** Para productos **divisibles**, una fracción descuenta la **proporción** de la unidad de
  stock definida por el negocio (p. ej. dos fracciones = 1 unidad). La unidad de stock es
  configuración del producto, no un número mágico por rubro.
- **RN-7:** Los **modificadores/adicionales** sólo descuentan stock si están marcados con control de
  stock propio; por defecto no lo llevan.
- **RN-8:** Política ante venta de producto agotado (configurable): **(a)** bloquear la carga del
  ítem, o **(b)** advertir y permitir continuar (sobreventa registrada). El origen no contempla
  ninguna de las dos; rafi debe ofrecer la elección.
- **RN-9:** El campo de cantidad del origen, al migrar, se carga como **cantidad disponible inicial**
  sólo de los productos que el negocio decida poner bajo control de stock; el resto se migra como
  "sin control de stock".

## 6. Datos y entidades
Lee y escribe el **Producto** del catálogo (ver `referencia/modelo-de-dominio.md`, entidad
*Producto*). Campos relevantes (nuevos o derivados del origen):

- `lleva_control_stock` (bool, def. `false`) — **nuevo** en rafi.
- `cantidad_disponible` (int ≥ 0) — corresponde al **campo de cantidad existente en el origen** (única
  pieza que ya existe), hoy sin uso.
- `umbral_bajo_stock` (int ≥ 0, def. 0) — **nuevo** en rafi.
- `unidad_stock` / factor de fracción (def. 1) — **nuevo** en rafi, para productos divisibles (RN-6).

Lee el **Ítem de pedido** (`Detallespedido`: `contenido`, `tipo`/categoría) para saber qué producto y
cuántas unidades descontar. No define entidades propias; el stock es un atributo del producto.

## 7. Estados y transiciones
Esta funcionalidad **no** cambia la máquina de estados del pedido (RN-EST-1..6). Introduce un estado
**derivado del producto** según su cantidad disponible:

| Condición | Estado del producto |
|-----------|---------------------|
| `cantidad_disponible > umbral_bajo_stock` | Disponible |
| `0 < cantidad_disponible ≤ umbral_bajo_stock` | Bajo stock (alerta, RN-5) |
| `cantidad_disponible = 0` | Agotado (bloqueo/aviso según RN-8) |

Transiciones disparadas por: confirmación de pedido (descuento, RN-3), eliminación/edición
(reposición, RN-4) y ajuste manual del administrador (RF-MEN-005).

## 8. Casos borde y manejo de errores
- **Stock insuficiente al confirmar:** si las unidades pedidas superan el disponible y la política es
  bloquear (RN-8a), no se confirma el ítem; si es advertir (RN-8b), se permite y queda sobreventa.
- **Concurrencia:** dos pedidos simultáneos del mismo producto no deben descontar dos veces sobre el
  mismo saldo; el descuento (RN-3) debe ser una operación atómica/serializada.
- **Producto sin control de stock:** se ignoran descuentos, alertas y bloqueos (RN-1).
- **Edición que cambia cantidades:** recalcular el delta (reponer lo anterior, descontar lo nuevo) de
  forma consistente (RN-4).
- **Cantidad negativa por datos migrados o ajuste manual:** se valida `≥ 0`; un valor negativo se trata
  como 0 (agotado) y se registra el ajuste.
- **Falla parcial al persistir:** si el pedido no se guarda, el stock **no** se descuenta (atomicidad,
  RN-3).

## 9. Criterios de aceptación
- [ ] DADO un producto con control de stock y `cantidad_disponible = 5`, CUANDO se confirma un pedido
      con 2 unidades, ENTONCES queda en 3.
- [ ] DADO ese pedido confirmado, CUANDO se elimina (RF-PED-005), ENTONCES el stock vuelve a 5.
- [ ] DADO un producto con `cantidad_disponible = 0` y política de bloqueo (RN-8a), CUANDO el cajero
      intenta agregarlo a un pedido, ENTONCES el sistema lo impide y lo muestra como agotado.
- [ ] DADO un producto con `cantidad_disponible = 0` y política de aviso (RN-8b), CUANDO el cajero lo
      agrega, ENTONCES el sistema advierte pero permite continuar.
- [ ] DADO `umbral_bajo_stock = 3` y una venta que deja el saldo en 3, ENTONCES se emite alerta de
      bajo stock al administrador.
- [ ] DADO un producto **sin** control de stock, CUANDO se vende, ENTONCES la cantidad no cambia y no
      se emite alerta.
- [ ] DADO dos confirmaciones concurrentes del mismo producto con stock 1, ENTONCES sólo una descuenta
      con éxito (no queda saldo negativo) según la política configurada.

## 10. Fuera de alcance
- Inventario de **insumos y recetas** (descuento de ingredientes por producto vendido) → funcionalidad
  Aspiracional (ver `catalogo-funcionalidades.md`, "Control de inventario completo").
- ABM general del producto (alta/edición/precio/disponibilidad on/off) → RF-MEN-005.
- Reporte de productos vendidos → RF-REP-002 (consume ventas, no stock).
- Compras/recepción de mercadería y ajustes de inventario con motivos → no cubierto (Aspiracional).
- Disponibilidad manual on/off del producto (sin contar unidades) → atributo "Disponible" del catálogo
  (RF-MEN-001), distinto del conteo de stock.

## 11. Notas de migración / diferencias con el origen
- **Deuda técnica / código muerto:** en el origen existe **únicamente** un campo de cantidad en la
  tabla de una categoría de producto. **Ninguna** ruta del servidor lo lee ni lo escribe como parte de
  una regla: la creación de ítems (`new_p`) no descuenta, la eliminación de pedidos no repone, y no hay
  alertas ni bloqueos. Es un campo huérfano — candidato a "campo sin lógica" que rafi debe **activar**
  o eliminar conscientemente.
- **Acoplamiento a un rubro:** el campo vivía atado a **una** categoría puntual del catálogo del rubro
  original (no a todos los productos). rafi debe generalizarlo a un **atributo por producto**
  configurable (RN-1, RN-CAT-1/2), no a una categoría cableada.
- **Decisión de producto:** el **control de stock real** (descuento, reposición, alertas, bloqueo) es
  **funcionalidad nueva**; el inventario completo de insumos/recetas queda como Aspiracional. Esta RF
  cubre el escalón intermedio: conteo de unidades por producto vendible.
- **Migración de datos:** al importar, sólo los productos que el negocio elija pasan a tener control de
  stock con la cantidad del origen como saldo inicial (RN-9); el resto se migra como "sin control".
- **Atomicidad y concurrencia:** dado que el origen no descuenta, no hay garantías que copiar; rafi
  debe diseñar el descuento como operación atómica y segura ante concurrencia desde cero.
