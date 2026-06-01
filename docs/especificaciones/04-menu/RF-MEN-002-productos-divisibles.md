# RF-MEN-002: Productos divisibles (fracciones / porciones)

| Campo | Valor |
|-------|-------|
| **Módulo** | Catálogo / Menú |
| **Estado en origen** | ✅ Real |
| **Origen legado** | APP `lib/screens/ItemList/lista_items_screen.dart` (modo `isDivido`: el usuario elige dos fracciones `izqItem`/`derItem`), `lib/providers/pedido_provider.dart:51` `createHalfItem` / `priceCalculate` (arma `nombre="A/B"` y resuelve precio por matriz, fallback al precio mayor), `createHalfTopping` (modificador por fracción con `##`); SYS `libs/functions.py:15` `armador_mitad` (resuelve precio de combinación, fallback `None`), llamada en `main.py:2553` y `libs/pestaña_configuraciones.py:557`; SRV `Server.py` acción `new_p` (persiste el `contenido`/`precio` del ítem). La matriz de combinación se especifica en RF-MEN-003. |
| **Prioridad** | Alta |
| **Depende de** | RF-MEN-001 (catálogo y categorías), RF-MEN-003 (precio de combinaciones), RF-MEN-004 (modificadores/adicionales), RF-PED-001 (carga del ítem en el pedido) |

## 1. Propósito
Permitir que un producto del catálogo se venda **dividido en fracciones** (p. ej. dos medias
porciones de productos distintos en una sola unidad), de modo que el cliente combine opciones dentro
de un mismo ítem y el sistema arme y cobre esa combinación correctamente. Resuelve la necesidad de
ofrecer combinaciones por porción sin crear un producto distinto por cada par posible.

## 2. Actores
- **Cajero/Vendedor**: arma el ítem dividido al cargar un pedido (mostrador o teléfono).
- **Operador móvil**: arma el ítem dividido en la creación rápida desde móvil (RF-PED-002).
- **Administrador**: define qué productos son divisibles y en cuántas fracciones (RF-MEN-005).
- **Sistema**: arma el `contenido`, resuelve el precio vía la matriz de combinación y presenta el
  ítem ya valorizado.

(Ver roles en `referencia/reglas-de-negocio-transversales.md`.)

## 3. Historias de usuario
- **Como** cajero **quiero** componer un único ítem con dos fracciones de productos distintos
  **para** vender una combinación por porción sin cargar dos ítems separados.
- **Como** cajero **quiero** que el precio de la combinación se calcule solo **para** cobrar el monto
  correcto sin recordar tablas de precios.
- **Como** administrador **quiero** marcar qué productos admiten fracciones **para** ofrecer
  combinaciones sólo donde tiene sentido del negocio.
- **Como** área de preparación **quiero** ver claramente las fracciones que componen el ítem **para**
  prepararlas correctamente.

## 4. Comportamiento funcional
Flujo principal (armado de un ítem divisible):

1. Al cargar un ítem (RF-PED-001), el cajero elige un producto marcado como **divisible** en el
   catálogo (RF-MEN-001). El sistema ofrece el **modo dividido**.
2. **Selección de fracciones:** el sistema solicita una opción por cada **posición de fracción** del
   producto. En el origen el modo `isDivido` pide exactamente **2 fracciones** (posición A y posición
   B); rafi generaliza a **N fracciones configurables** por producto (ver RN-3).
   - Cada posición se llena con una opción válida del conjunto de fracciones admitidas del producto.
3. **Armado del contenido:** el sistema compone una representación del ítem que enumera las opciones
   elegidas por posición (en el origen: cadena `OPCION_A/OPCION_B` con separador `/`). rafi modela
   esto como una **lista estructurada de fracciones**, no como una cadena delimitada (ver Sección 11).
4. **Resolución de precio:** el precio del ítem dividido **no** es la suma de los precios de las
   fracciones: se resuelve con la **matriz de combinación** (RF-MEN-003, RN-COMB-1) buscando el par
   de precios de las fracciones (normalizando el orden a `(mayor, menor)`) y tomando el `output`
   tabulado. Si las dos fracciones tienen **el mismo precio**, el precio del ítem es ese precio (sin
   consultar la matriz). Si la combinación no está tabulada y los precios difieren, el origen
   **resuelve de forma distinta según la app**: la app móvil usa el **precio mayor** como fallback,
   mientras que el back-office de escritorio deja el precio **sin resolver** (ver RN-5 y Sección 11).
5. **Modificadores por fracción:** opcionalmente se agregan modificadores/adicionales (RF-MEN-004) a
   una fracción puntual o al ítem entero. Sobre un ítem **dividido** el origen presenta dos columnas
   (una por fracción) y anexa el modificador al `contenido` con el separador `##`
   (`A##MOD/B` insertado en la posición del `/`); sobre un ítem **entero** lo anexa al final
   (`NOMBRE##MOD`). Un modificador sobre el ítem entero usa `precio`; sobre una fracción usa
   `precio_mitad` (RN-COMB-3, RF-MEN-004).
6. **Presentación y persistencia:** el ítem se muestra con sus fracciones legibles y su precio
   resuelto, y al confirmar el pedido se persiste como un único ítem del pedido (un solo registro de
   detalle) con su `contenido` y `precio` ya resueltos, y su **categoría** (RN-CAT-1).

Variante — **producto no divisible**: el modo dividido no se ofrece; el ítem se carga como producto
simple o con variantes (fuera de alcance de esta RF).

Variante — **fracciones del mismo producto**: si las dos posiciones reciben la misma opción, el
resultado equivale a una unidad completa de esa opción; el precio se resuelve igual por la matriz
(par `(x, x)`), con fallback al precio mayor cuando no esté tabulado.

## 5. Reglas de negocio
- **RN-1:** Un producto es divisible sólo si está marcado como tal en el catálogo (atributo
  `Divisible` del producto, RF-MEN-001). Si no lo está, no se ofrece el modo dividido.
- **RN-2:** Un ítem dividido se compone de **opciones por posición de fracción**; cada posición debe
  quedar completa (no se permite confirmar un ítem dividido con posiciones vacías).
- **RN-3:** La cantidad de fracciones es un **atributo configurable del producto**. El sistema de
  origen fija 2 fracciones (posiciones `OPCION_A` y `OPCION_B`); rafi lo generaliza a N fracciones
  por producto. **Nunca** cablear el número 2 como constante del rubro.
- **RN-4:** El precio del ítem dividido se resuelve por la **matriz de combinación**: se busca el par
  de precios de las fracciones en ambos órdenes (`(a,b)` y `(b,a)`) y se toma el `output` tabulado
  (RN-COMB-1, RF-MEN-003).
- **RN-4-bis:** Si las dos fracciones tienen **el mismo precio**, el precio del ítem es ese precio,
  sin consultar la matriz (caso atajado tanto en SYS `armador_mitad` como en APP `priceCalculate`).
- **RN-5:** Si la combinación **no** está tabulada y los precios difieren, el origen es
  **inconsistente entre apps**: APP `priceCalculate` devuelve el **precio mayor** de las fracciones
  (fallback razonable, intención de RN-COMB-2); SYS `armador_mitad` devuelve `None` (precio sin
  resolver) que puede propagarse como precio nulo. rafi debe unificar en un **único** fallback al
  precio mayor y **alertar** la combinación faltante para completar la matriz. Ver Sección 11.
- **RN-6:** Un modificador sobre una **fracción** usa `precio_mitad`; sobre el **ítem entero** usa
  `precio` (RN-COMB-3, RF-MEN-004).
- **RN-7:** Sólo pueden combinarse opciones pertenecientes al conjunto de fracciones admitidas del
  producto (RF-MEN-001). No se mezclan productos de categorías incompatibles salvo que la
  configuración del producto lo permita.
- **RN-8:** El ítem dividido se persiste como **un único ítem de pedido** (`Detallespedido`) con su
  `contenido` (fracciones + modificadores) y su `precio` resuelto; conserva su **categoría
  configurable** (RN-CAT-1/2), nunca un código de tipo fijo.

## 6. Datos y entidades
- **Lee** del catálogo (RF-MEN-001): el **Producto** y sus atributos `Divisible`, conjunto de
  fracciones admitidas, número de fracciones; los **Modificadores** con `precio` y `precio_mitad`
  (RF-MEN-004); la **matriz de combinación** (RF-MEN-003).
- **Escribe** un **Ítem de pedido** (`Detallespedido`): `contenido` (las fracciones elegidas y sus
  modificadores), `precio` (int Gs, ya resuelto) y `tipo`/categoría (referencia configurable).

**Codificación de contenido en el origen** (a normalizar en rafi, ver
`referencia/modelo-de-dominio.md`):
- Fracciones de un divisible: `OPCION_A/OPCION_B` (separador `/`).
- Modificador sobre una opción: `OPCION##MODIFICADOR` (separador `##`); en divisibles puede aplicarse
  por fracción.

Campos obligatorios al confirmar un ítem dividido: todas las posiciones de fracción completas,
`precio` resuelto, `categoría`. Sin valores por defecto que cableen un rubro.

## 7. Estados y transiciones
No aplica: la división de un producto no introduce estados propios ni transiciones de la máquina de
estados del pedido. El ítem dividido participa del ciclo de vida del **pedido** que lo contiene
(RF-PED-003) como cualquier otro ítem.

## 8. Casos borde y manejo de errores
- **Posición de fracción vacía:** no se permite confirmar el ítem (RN-2); el sistema debe exigir
  completar cada posición.
- **Combinación no tabulada (precios distintos):** el origen es inconsistente — APP toma el precio
  mayor, SYS devuelve `None` (precio sin resolver). rafi debe unificar al fallback de **precio mayor**
  (RN-5, intención de RN-COMB-2) y registrar/alertar la combinación faltante para que el administrador
  la cargue (RF-MEN-003).
- **Producto no divisible elegido en modo dividido:** bloquear; el modo dividido sólo se ofrece para
  productos marcados `Divisible` (RN-1).
- **Misma opción en todas las posiciones:** válido; equivale a una unidad completa, precio por matriz
  con fallback al precio mayor.
- **Modificador aplicado a fracción inexistente:** rechazar; el modificador debe referirse a una
  posición de fracción existente o al ítem entero (RN-6).
- **Fracciones de precios mixtos:** el orden `(mayor, menor)` de la matriz debe ser estable e
  independiente del orden en que el usuario eligió las posiciones (RN-4).
- **Parseo del `contenido` legado:** una cadena malformada (separadores `/` o `##` ausentes o
  duplicados) debe degradar de forma controlada, no romper la carga del pedido (ver Sección 11).

## 9. Criterios de aceptación
- [ ] DADO un producto marcado como divisible, CUANDO el cajero elige el modo dividido, ENTONCES el
      sistema solicita una opción por cada posición de fracción configurada del producto.
- [ ] DADO un producto **no** divisible, ENTONCES el modo dividido **no** se ofrece.
- [ ] DADO un ítem dividido con dos fracciones de distinto precio, CUANDO se resuelve el precio,
      ENTONCES se usa el `output` de la matriz para el par `(mayor, menor)` y **no** la suma directa.
- [ ] DADO un par de fracciones del **mismo precio**, ENTONCES el precio del ítem es ese precio sin
      consultar la matriz.
- [ ] DADO un par de fracciones de **distinto precio sin entrada** en la matriz, ENTONCES rafi aplica
      el precio mayor como fallback (criterio único) y registra la combinación faltante, eliminando la
      divergencia del origen (APP=precio mayor, SYS=sin resolver).
- [ ] DADO un modificador aplicado a una fracción, ENTONCES se cobra con `precio_mitad`; DADO el
      mismo modificador aplicado al ítem entero, ENTONCES se cobra con `precio`.
- [ ] DADO un ítem dividido con una posición vacía, ENTONCES el sistema impide confirmarlo.
- [ ] DADO un ítem dividido confirmado, ENTONCES se persiste como un único ítem de pedido con su
      contenido de fracciones, su precio resuelto y su categoría configurable.
- [ ] DADO un producto con N fracciones configuradas (N ≠ 2), ENTONCES el armado pide exactamente N
      posiciones, sin asumir 2 fijas.

## 10. Fuera de alcance
- Tabla y administración de la **matriz de combinación** y de combos → RF-MEN-003.
- Definición y precios de **modificadores/adicionales** → RF-MEN-004.
- ABM de productos y marcado de `Divisible` → RF-MEN-005.
- Productos con **variantes** (p. ej. tamaños) sin división → RF-MEN-001.
- Carga del ítem dentro del pedido y total del pedido → RF-PED-001.

## 11. Notas de migración / diferencias con el origen
- **Número de fracciones cableado:** el origen fija 2 posiciones (`isDivido` con `OPCION_A`/
  `OPCION_B`), atado al rubro original. rafi debe modelar el número de fracciones como **atributo
  configurable del producto** (RN-3), sin números mágicos.
- **Contenido como cadena delimitada:** el origen guarda las fracciones y modificadores en un string
  con separadores `/` y `##` (`OPCION_A/OPCION_B`, `OPCION##MODIFICADOR`), parseado en
  `libs/functions.py`. Es frágil (ambigüedad si un nombre contiene el separador, parseo disperso).
  rafi debe modelar el ítem con **estructura** (producto + lista de fracciones + modificadores por
  fracción/ítem), no con strings.
- **Lógica de precio acoplada a la vista:** en el origen el armado y la resolución de precio se
  reparten entre la app móvil y utilidades del back-office. rafi debe centralizar la **resolución de
  precio en el dominio** (servicio de precios), reutilizable por mostrador, móvil y futuros canales.
- **Fallback inconsistente entre apps (bug):** cuando faltan la combinación y los precios difieren, la
  app móvil (`priceCalculate`) devuelve el **precio mayor**, pero el back-office de escritorio (SYS
  `armador_mitad`) devuelve `None` (precio sin resolver, que puede propagarse como precio nulo). Es un
  defecto: el mismo producto se valoriza distinto según el canal. rafi debe unificar en un **único**
  servicio de precios con fallback al precio mayor (intención de RN-COMB-2) y **alertar** la
  combinación faltante para completar la matriz (RF-MEN-003).
- **Lógica de precio duplicada:** la resolución de la matriz está implementada por separado en SYS
  (`functions.armador_mitad`, llamada desde `main.py:2553` y `pestaña_configuraciones.py:557`) y en
  APP (`pedido_provider.dart:58` `priceCalculate`), con criterios de fallback distintos. rafi debe
  unificarla en un único servicio de precios del dominio.
- **Modo dividido cableado a 2:** el flujo de la app (`izqItem`/`derItem`, columnas "izquierda/
  derecha") asume **exactamente dos** fracciones y detecta la división por la presencia de un `/` en
  el nombre. rafi debe basar el modo dividido en el atributo del producto y soportar N fracciones
  (RN-3), no en parsear el nombre.
- **Aplicación de `precio_mitad` inconsistente:** en `createHalfTopping`, la rama de respaldo (cuando
  no encuentra el `/`) igual suma `precio_mitad` aunque conceptualmente sería un ítem entero. rafi
  debe elegir `precio` vs `precio_mitad` según el **alcance real** del modificador (entero o
  fracción), no según el resultado de buscar un separador.
- **Nomenclatura de rubro:** los nombres de opciones del origen reflejan un rubro puntual; en rafi las
  fracciones son simplemente **opciones de producto** del catálogo configurable, sin semántica de
  rubro cableada.
