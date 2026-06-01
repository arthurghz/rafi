# RF-MEN-001: Catálogo de productos (categorías, notas predefinidas)

| Campo | Valor |
|-------|-------|
| **Módulo** | Catálogo / Menú |
| **Estado en origen** | ✅ Real |
| **Origen legado** | SRV `Server.py` acción `get_elements` (≈322-337): arma y devuelve el catálogo completo (productos, modificadores, notas predefinidas, matriz de combinaciones y personal). Tablas de origen `Pizzas`, `Bebidas`, `Toppings`, `Observaciones`, `combinaciones`; SYS `libs/Carga_items.py` (consumo del catálogo en la toma de pedido); APP `lib/Models/Producto.dart`, `lib/providers/*` (catálogo en móvil). |
| **Prioridad** | Alta |
| **Depende de** | RF-USR-001 (sesión), RF-PED-007 (entrega/refresco del catálogo en tiempo real); habilita RF-PED-001/002 (toma de pedido), RF-MEN-002 (divisibles), RF-MEN-003 (combinaciones), RF-MEN-004 (modificadores), RF-MEN-005 (ABM), RF-MEN-006 (stock) |

## 1. Propósito
Proveer a todas las terminales (toma de pedido, móvil, preparación) un **catálogo unificado** de lo
que el negocio vende: productos agrupados en **categorías configurables**, con sus precios, variantes,
modificadores/adicionales, reglas de combinación y **notas predefinidas** reutilizables. Es la fuente
de verdad que alimenta la carga de ítems y la resolución de precios.

## 2. Actores
- **Cajero/Vendedor**: consume el catálogo para armar pedidos (lectura).
- **Administrador**: consume y, además, lo mantiene (ABM en RF-MEN-005).
- **App móvil / Display de preparación**: consumen el catálogo para mostrar y para imprimir comandas.
- **Sistema**: ensambla el catálogo y lo difunde a las terminales al conectarse y al actualizarse.

(Ver roles en `referencia/reglas-de-negocio-transversales.md`, RN-ROL-1..4.)

## 3. Historias de usuario
- **Como** cajero **quiero** ver todos los productos agrupados por categoría con su precio **para**
  armar un pedido rápidamente sin consultar listas externas.
- **Como** cajero **quiero** elegir una **nota predefinida** (p. ej. "sin sal", "para llevar")
  **para** registrar observaciones frecuentes sin tipearlas cada vez.
- **Como** administrador **quiero** que el catálogo sea coherente en todas las terminales **para** que
  nadie cobre precios viejos ni venda productos deshabilitados.
- **Como** display de preparación **quiero** conocer la categoría de cada ítem **para** resaltar e
  imprimir según las reglas del negocio, sin números de tipo cableados.

## 4. Comportamiento funcional
Flujo principal (obtención del catálogo):

1. Una terminal autenticada (RF-USR-001) solicita el catálogo al conectarse (en el origen: acción
   `get_elements`).
2. El sistema ensambla y devuelve un único paquete con:
   - **Productos**, cada uno con: nombre, **categoría**, precio base, disponibilidad, etiqueta de
     promo (`promo`), indicador de **divisible** (RF-MEN-002) y sus **variantes** con precio propio.
   - **Modificadores/adicionales** disponibles, con su precio entero (`precio`) y su precio por
     fracción (`precio_mitad`) — ver RF-MEN-004.
   - **Notas predefinidas** (observaciones reutilizables, origen `Observaciones.observacion`).
   - **Matriz de combinación** para productos divisibles y reglas de combos (RF-MEN-003).
   - **Datos de personal** mínimos para asignación/atribución (referencia a RF-USR-004); en rafi esto
     se sirve por su propio recurso y **no** debería viajar mezclado con el menú (ver §11).
3. Las terminales **cachean** el catálogo y lo usan para:
   - Listar productos por categoría en la pantalla de toma de pedido.
   - Resolver el precio de cada ítem (base, variante, combinación de fracciones, modificadores).
   - Ofrecer las notas predefinidas como observación rápida del ítem o del pedido.
   - Determinar comportamientos de comanda (qué se resalta/imprime) a partir de **atributos** de la
     categoría/producto (RN-CAT-2), no de códigos fijos.
4. Cuando el catálogo cambia (ABM, RF-MEN-005), el sistema **difunde** la actualización para que las
   terminales refresquen su copia (RF-PED-007).

Variante — **agrupación y orden:** los productos se presentan agrupados por **categoría**; el orden de
categorías y de productos dentro de cada categoría es **dato de configuración** del negocio.

## 5. Reglas de negocio
- **RN-1:** Los productos se agrupan en **categorías configurables**; nunca por tipos cableados
  (RN-CAT-1). Cada producto referencia exactamente una categoría.
- **RN-2:** Los comportamientos que el origen ataba a un tipo concreto (qué cuenta para conteos, qué
  se resalta o imprime en la comanda) se expresan como **atributos/banderas de la categoría o del
  producto**, no como números mágicos (RN-CAT-2).
- **RN-3:** Cada producto tiene: nombre, categoría, **precio base** en Guaraníes (Gs, entero sin
  decimales) y bandera de **disponibilidad** (habilitado/deshabilitado para la venta).
- **RN-4:** Un producto puede tener **variantes**, cada una con su propio precio que reemplaza al base
  al seleccionarse.
- **RN-5:** Un producto puede marcarse **divisible**; entonces admite componerse de **fracciones** y
  su precio se resuelve con la **matriz de combinación** (RN-COMB-1/2, RF-MEN-002/003).
- **RN-6:** Los **modificadores/adicionales** tienen precio entero (`precio`) y precio por fracción
  (`precio_mitad`); se aplican sobre el producto entero o sobre una fracción (RN-COMB-3, RF-MEN-004).
- **RN-7:** Las **notas predefinidas** son textos reutilizables (origen `Observaciones.observacion`)
  que pueden adjuntarse como observación del ítem o del pedido; no alteran el precio.
- **RN-8:** Un producto puede llevar una **etiqueta de promo** (`promo`) para distinguirlo en la UI.
- **RN-9:** El catálogo es **read-mostly** para las terminales operativas: sólo el ABM (RF-MEN-005,
  perfil Administrador) lo modifica; cualquier cambio se propaga a las terminales (RF-PED-007).
- **RN-10:** La matriz de combinación y las reglas de combos viajan como **datos de configuración**
  editables (RN-COMB-4); las terminales no las cablean.

## 6. Datos y entidades
Lee: **Producto** (nombre, categoría, precio base, disponible, variantes, divisible, modificadores,
notas predefinidas, promo), **Categoría**, **Modificador**, **Nota predefinida** y la **matriz de
combinación**. Ver `referencia/modelo-de-dominio.md` (entidad *Producto (catálogo)* y la nota de
unificación de `Pizzas`/`Bebidas`/`Toppings`/`Observaciones`/`combinaciones`).

No escribe nada (es de sólo lectura para las terminales operativas). El alta/edición vive en
RF-MEN-005.

Campos por entidad:
- **Producto:** `nombre` (obligatorio), `categoria` (obligatorio, ref configurable), `precio_base`
  (Gs, obligatorio), `disponible` (bool, def. verdadero), `divisible` (bool, def. falso), `variantes`
  (lista opcional, cada una nombre + precio), `modificadores` (lista opcional de refs), `promo`
  (opcional).
- **Categoría:** `nombre`, atributos/banderas de comportamiento (qué resaltar/imprimir/contar).
- **Modificador:** `nombre`, `precio`, `precio_mitad`.
- **Nota predefinida:** `texto`.

## 7. Estados y transiciones
No aplica como máquina de estados de pedido. La única transición relevante es la **disponibilidad**
del producto (habilitado ⇄ deshabilitado), que se gestiona en RF-MEN-005 y, vía stock, en RF-MEN-006.
Un producto deshabilitado no debe ofrecerse en la toma de pedido.

## 8. Casos borde y manejo de errores
- **Producto sin categoría:** debe rechazarse en el ABM (RF-MEN-005); el catálogo no debe contener
  productos huérfanos de categoría (rompería el agrupamiento y RN-CAT-2).
- **Producto deshabilitado o sin stock:** no se ofrece para nuevos ítems; los pedidos ya cargados no
  se ven afectados retroactivamente.
- **Combinación no tabulada** para un divisible: fallback al **precio mayor** de las fracciones
  (RN-COMB-2).
- **Catálogo desactualizado en una terminal:** ante un cambio, la terminal debe refrescar (RF-PED-007);
  si quedó cache vieja, el precio resuelto al confirmar el pedido debe basarse en el catálogo vigente.
- **Catálogo vacío / error al ensamblar:** la terminal no debe permitir armar pedidos con un catálogo
  incompleto; mostrar estado de error en vez de precios en blanco.
- **Nota predefinida inexistente:** permitir igualmente una observación libre (la nota es asistencia,
  no restricción).

## 9. Criterios de aceptación
- [ ] DADO una terminal autenticada, CUANDO solicita el catálogo, ENTONCES recibe productos agrupados
      por **categoría configurable**, con precio base, variantes, modificadores, notas predefinidas y
      la matriz de combinación.
- [ ] DADO un producto deshabilitado, CUANDO el cajero arma un pedido, ENTONCES ese producto no se
      ofrece para selección.
- [ ] DADO un producto **divisible**, ENTONCES el catálogo informa su condición de divisible y las
      terminales resuelven su precio por la matriz de combinación (RN-COMB-1), no por suma directa.
- [ ] DADO un modificador, ENTONCES expone `precio` (entero) y `precio_mitad` (por fracción) y la
      terminal aplica el correcto según se agregue al producto entero o a una fracción (RN-COMB-3).
- [ ] DADO un cajero, CUANDO adjunta una **nota predefinida** a un ítem, ENTONCES la observación se
      registra sin alterar el precio.
- [ ] DADO un cambio en el catálogo (ABM), ENTONCES las terminales reciben la actualización sin
      reiniciar (RF-PED-007).
- [ ] DADO el catálogo entregado, ENTONCES **ningún** comportamiento de comanda depende de un número
      de tipo cableado, sino de atributos de categoría/producto (RN-CAT-2).

## 10. Fuera de alcance
- Alta/edición/baja de productos, categorías y notas → RF-MEN-005.
- Lógica de fracciones de productos divisibles → RF-MEN-002.
- Cálculo de precio de combinaciones y combos → RF-MEN-003.
- Modificadores/adicionales en detalle → RF-MEN-004.
- Control de stock y descuento por venta → RF-MEN-006.
- Resolución de precio dentro del pedido y carga de ítems → RF-PED-001/002.
- Datos de personal/usuarios → RF-USR-001/004 (no deben servirse junto con el menú; ver §11).

## 11. Notas de migración / diferencias con el origen
- En el origen, una **única** acción `get_elements` devolvía en un mismo paquete cosas heterogéneas:
  productos de **varias tablas por tipo fijo** (`Pizzas`, `Bebidas`, `Toppings`), notas
  (`Observaciones`), la matriz `combinaciones` **y** la lista de empleados. En rafi conviene
  **separar recursos**: catálogo (productos + categorías + modificadores + notas + combinaciones) por
  un lado, y personal por otro (RF-USR-004). Mezclarlos acopla seguridad y cacheo de cosas distintas.
- El origen modelaba los ítems como **tablas separadas por tipo de rubro** y un entero `tipo` por
  línea de pedido. rafi unifica todo en **Producto + Categoría configurable** (RN-CAT-1/2): un solo
  modelo, categorías definidas por cada negocio, comportamientos por atributo y no por número mágico.
- Los **modificadores** vivían como tabla aparte atada a un rubro; en rafi son una entidad genérica
  reutilizable con `precio`/`precio_mitad` (RF-MEN-004).
- La **matriz de combinaciones** estaba en archivo/tablas fijas; debe pasar a **configuración
  editable** (RN-COMB-4) y no replicarse en cada cliente.
- Las **notas predefinidas** (`Observaciones`) son un buen patrón a conservar tal cual, pero
  modeladas como entidad de catálogo (no como strings sueltos) y editables desde el ABM.
- El catálogo se entregaba "todo de una" sin versionado ni señal de cambio fina; rafi debería añadir
  un mecanismo de **invalidez/refresco** claro para que las terminales no operen con precios viejos
  (apoyarse en RF-PED-007).
