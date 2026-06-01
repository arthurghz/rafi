# RF-REP-002: Reporte de productos vendidos

| Campo | Valor |
|-------|-------|
| **Módulo** | Reportes |
| **Estado en origen** | ✅ Real |
| **Origen legado** | SYS `main.py` → `pestaña_pizzas:3040`, `sinte_pizzas:3070` (desglose de productos con cantidades y volcado a archivo) y contadores asociados (`can_pizzas`, `can_pizzas_sinfact`, filtro `estado==3` en ~2885/2942/2949); disparado desde `pestaña_reportes:2953`. Complementa al reporte de ventas (RF-REP-001). |
| **Prioridad** | Media |
| **Depende de** | RF-REP-001 (reporte de ventas), RF-MEN-001 (catálogo y categorías), RF-MEN-002 (productos divisibles), RF-PED-001 (creación de pedido), RF-PED-003 (estados), RF-USR-002 (permisos) |

## 1. Propósito
Mostrar a la administración el **desglose de productos efectivamente vendidos** en un período, con la **cantidad de unidades** de cada producto agrupadas por **categoría**, para dimensionar compras, producción y mermas, e identificar los más y menos vendidos. Complementa a RF-REP-001 (que muestra montos) aportando la lectura en **unidades** por producto/categoría.

## 2. Actores
- **Administrador**: consulta el reporte, fija el período y exporta/imprime. Actor principal.
- **Cajero/Vendedor**: puede consultarlo en lectura si tiene permiso (RN-ROL-4).
- **Sistema**: agrega los ítems de pedidos finalizados y consolida cantidades por producto y categoría.

(Ver roles en `referencia/reglas-de-negocio-transversales.md`.)

## 3. Historias de usuario
- **Como** administrador **quiero** ver cuántas unidades de cada producto se vendieron **para** planificar compras y producción.
- **Como** administrador **quiero** el desglose agrupado por categoría **para** comparar el peso de cada rubro de mi carta sin depender de productos individuales.
- **Como** administrador **quiero** acotar el reporte por fechas **para** analizar un día, una semana o una promoción puntual.

## 4. Comportamiento funcional
Flujo principal (generación del desglose):

1. El usuario abre el módulo de reportes y solicita el desglose de productos vendidos (requiere sesión y permiso de lectura, RF-USR-002).
2. **Período:** selecciona el rango de fechas. En el origen no había selector: el desglose operaba sobre el conjunto de pedidos del **corte de jornada vigente** (los pedidos cargados en memoria); rafi debe ofrecer rango configurable (ver sección 11).
3. El sistema toma los **pedidos finalizados** del período y descarta los no finalizados o cancelados (RN-1, RN-2). Los contadores del informe del día (entregados, sin factura, etc.) ya aplican `estado=3` en el origen.
4. El sistema recorre los **ítems** de esos pedidos y, por cada uno, **descarta los modificadores/adicionales** del nombre (quedándose con el producto base) y acumula la **cantidad** por producto (RN-3, RN-8).
5. Para **productos divisibles**, cada fracción aporta su proporción de una unidad; la suma de fracciones de un mismo producto se consolida en unidades (RN-4).
6. El sistema **agrupa por categoría** y calcula subtotales de cantidad por categoría y el total general de unidades (RN-5). *(El origen no agrupaba por categoría: producía una lista plana de una sola categoría; ver sección 11.)*
7. El sistema ordena por **cantidad descendente** (más vendidos primero) y muestra el listado.
8. El usuario puede filtrar/ordenar por categoría o producto y **exportar/imprimir** el resultado (ver RF-PAY-004 / RF-CFG-003 para impresión).

Variante — combinado con RF-REP-001: ambos reportes comparten la **definición de "venta"** (pedido finalizado del mismo corte) para ser comparables (RN-7).

## 5. Reglas de negocio
- **RN-1:** Sólo computan los ítems de pedidos en estado **finalizado** (`estado=3`, ver máquina de estados transversal RN-EST-5). Los contadores del informe de cierre del origen aplican explícitamente `estado==3`.
- **RN-2:** Los pedidos **cancelados/eliminados** no aportan unidades (RF-PED-005).
- **RN-3:** La cantidad vendida de un producto = suma de las cantidades (con fracciones, RN-4) de sus ítems en los pedidos del período. El origen consolidaba sumando por nombre de producto.
- **RN-4:** Para productos **divisibles**, cada fracción aporta su proporción de una unidad. El origen partía el contenido por el separador de fracción y asignaba 1 a un ítem entero y 0,5 a cada fracción cuando había dos partes; rafi debe **generalizar a N fracciones** con peso `1/N` y permitir pesos por fracción (no fijar 0,5), ver sección 11.
- **RN-5:** Los productos se agrupan por su **categoría configurable**, con subtotal de unidades por categoría y total general (RN-CAT-1). El conteo nunca se ata a un entero de tipo fijo (RN-CAT-2). *(El origen sólo contaba los ítems de un tipo cableado; ver sección 11.)*
- **RN-6:** El estado actual del producto en el catálogo (disponible/no disponible) **no** filtra ventas ya finalizadas: la venta ocurrió y se cuenta con el nombre del producto.
- **RN-7:** El período y el criterio de inclusión coinciden con RF-REP-001 para que "ventas" y "productos vendidos" sean consistentes.
- **RN-8:** Los **modificadores/adicionales** no se cuentan como productos vendidos independientes: se descartan del nombre antes de consolidar (el origen recortaba la parte de modificador por su separador `##`), salvo que un modificador sea producto del catálogo por sí mismo (RF-MEN-004, RN-CAT-2).
- **RN-9:** El listado se ordena por cantidad descendente por defecto (el origen lo ordenaba con un sort por cantidad).

## 6. Datos y entidades
Lee: **Pedido** (`estado`, fecha/hora — filtro por finalizado y período) y sus **Ítems** (`contenido` con fracciones y modificadores codificados — ver codificación en el modelo de dominio; `tipo`/categoría); lee **Producto** y **Categoría** del catálogo para etiquetar y agrupar. No escribe entidades de dominio. Ver `referencia/modelo-de-dominio.md`.

Salida (no persistente): por producto → {nombre, categoría, cantidad}; por categoría → {nombre, subtotal de unidades}; total general de unidades. *(El origen volcaba esto a un archivo de texto plano abierto en el bloc de notas, con padding manual; rafi debe entregarlo como tabla en pantalla y exportable.)*

## 7. Estados y transiciones
No cambia estados. Sólo **lee** pedidos cuyo `estado=3` (finalizado) según la máquina de estados transversal (RN-EST-5). Es un reporte de consulta.

## 8. Casos borde y manejo de errores
- **Sin datos en el período:** muestra el reporte vacío con total cero, sin error.
- **Producto eliminado/inactivo del catálogo:** se cuenta igual la venta finalizada, con su nombre histórico (RN-6).
- **Ítem con producto divisible:** las fracciones se normalizan a unidades (RN-4); no se cuenta una fracción como una unidad completa. El origen sólo manejaba 1 o 2 partes; un producto con 3+ fracciones quedaría mal contado (deuda a corregir, sección 11).
- **Modificadores:** integran el ítem y no inflan el conteo de productos (RN-8).
- **Ítems de otras categorías:** deben contarse según su categoría; el origen los ignoraba por contar sólo un tipo fijo, lo que dejaba productos fuera del reporte (deuda a corregir, sección 11).
- **Filtro por categoría:** el total general se recalcula sólo con los productos de esa categoría.
- **Nombres iguales en distintos productos/categorías:** la consolidación debe ser por identidad de producto, no sólo por nombre (el origen agrupaba por string de nombre, propenso a colisiones).
- **Volumen alto de pedidos:** el cálculo debe escalar (ver Notas de migración).

## 9. Criterios de aceptación
- [ ] DADO un período con pedidos finalizados, CUANDO se genera el reporte, ENTONCES cada producto aparece con la suma exacta de unidades vendidas (RN-3).
- [ ] DADO un pedido cancelado o no finalizado en el período, ENTONCES sus ítems **no** aportan unidades (RN-1, RN-2).
- [ ] DADO un producto divisible vendido en fracciones, ENTONCES las fracciones suman su proporción de unidad completa (RN-4).
- [ ] DADO productos de varias categorías, ENTONCES cada categoría muestra su subtotal y el total general coincide con la suma de subtotales (RN-5).
- [ ] DADO un producto vendido pero hoy inactivo en el catálogo, ENTONCES la venta sigue contándose con su nombre (RN-6).
- [ ] DADO un período sin ventas finalizadas, ENTONCES el reporte se muestra vacío con total cero, sin error.
- [ ] DADO el mismo período en RF-REP-001 y RF-REP-002, ENTONCES ambos usan el mismo conjunto de pedidos finalizados (RN-7).
- [ ] DADO el listado generado, ENTONCES aparece ordenado por cantidad descendente por defecto (RN-9).

## 10. Fuera de alcance
- Montos/recaudación y medios de pago → RF-REP-001.
- Tiempos por etapa de preparación → RF-COC-005.
- Impresión del comprobante/listado en papel → RF-PAY-004 / configuración de impresora (RF-CFG-003).
- Constructor de reportes y analítica predictiva de demanda → Aspiracionales del catálogo.
- Control de stock derivado de ventas → RF-MEN-006.

## 11. Notas de migración / diferencias con SGLG
- **Tipo cableado (bug funcional):** el origen sólo contaba los ítems de **un** tipo fijo (`if i.tipo == 1`), dejando fuera del desglose a los productos de otras categorías. rafi debe contar **todas** las categorías configurables y agrupar por categoría (RN-CAT-1/2, RN-5). Eliminar el número mágico de tipo es obligatorio.
- **Sin agrupación por categoría:** la salida era una lista plana de una sola categoría. rafi debe agrupar por categoría con subtotales y total general (RN-5).
- **Fracciones fijas a 0,5:** el origen partía el contenido por el separador de fracción y asignaba 0,5 a cada parte sólo cuando había dos partes; no soporta 3+ fracciones ni pesos distintos. rafi debe generalizar a N fracciones con peso configurable (RN-4, RF-MEN-002).
- **Consolidación por nombre (string):** se sumaba con doble bucle O(n²) comparando nombres de texto, propenso a colisiones y lento. rafi debe consolidar por identidad de producto y resolver la agregación en el servidor/consulta para escalar con el histórico (filtros por categoría y período sin traer todo el dataset).
- **Filtro de finalizados disperso:** la inclusión por `estado==3` vivía en contadores sueltos del back-office. rafi debe centralizarla en la **definición de estado finalizado** (RN-EST-5) y **compartirla con RF-REP-001** para evitar divergencias entre "ventas" y "productos vendidos".
- **Salida a archivo de texto + bloc de notas:** el origen escribía `report`/desglose en `.txt` con padding manual y los abría con un proceso externo del sistema operativo; sin exportación estructurada ni selección libre de fechas (operaba sobre el corte de jornada en memoria). rafi debe presentar el desglose como tabla en pantalla, con rango de fechas configurable y exportación (CSV/PDF) e impresión (RF-CFG-003).
- **Modificadores:** se recortaban del nombre (separador `##`) antes de contar y no se modelaban como entidad; rafi debe decidir explícitamente si un modificador que es producto del catálogo se cuenta (RN-8, RF-MEN-004).
