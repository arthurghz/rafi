# RF-REP-001: Reporte de ventas del día

| Campo | Valor |
|-------|-------|
| **Módulo** | Reportes |
| **Estado en origen** | ✅ Real |
| **Origen legado** | SYS `script.google.gs` pestaña de reportes (≈ líneas 2953-3040, render) + cálculos de jornada (≈ líneas 2882-2950): filtrado por estado finalizado, conteo de productos, ingresos, no facturados, desglose por repartidor y conteo por modalidad |
| **Prioridad** | Alta |
| **Depende de** | RF-PED-001 (creación de pedido), RF-PED-003 (estados), RF-PAY-003 (factura), RF-DEL-004 (repartidor), RF-CFG-004 (cierre de jornada), RF-USR-002 (roles) |

## 1. Propósito
Dar al encargado/cajero una vista consolidada del desempeño comercial de la **jornada en curso**:
cuántos productos se vendieron, cuánto se facturó, qué pedidos quedaron sin comprobante, cuánto aportó
cada repartidor y cuántos pedidos hubo por modalidad de entrega. Es el tablero operativo del día,
volátil: refleja sólo la jornada activa y se reinicia con el cierre de día (RF-CFG-004).

## 2. Actores
- **Encargado/Administrador**: consulta el reporte para supervisar la jornada y prepararse para el cierre.
- **Cajero/Vendedor**: controla la marcha del día (ventas e ingresos acumulados).
- **Sistema**: filtra los pedidos finalizados de la jornada, calcula totales y arma los desgloses.

(Ver roles en `referencia/reglas-de-negocio-transversales.md`, RN-ROL.)

## 3. Historias de usuario
- **Como** encargado **quiero** ver el total de productos vendidos e ingresos del día **para** medir el
  rendimiento de la jornada sin sumar a mano.
- **Como** encargado **quiero** ver cuánto entregó y facturó cada repartidor **para** controlar y rendir caja por persona.
- **Como** cajero **quiero** ver los pedidos sin comprobante/factura **para** detectar ventas que faltó facturar.
- **Como** administrador **quiero** un conteo de pedidos por modalidad **para** entender el mix de canales del día.

## 4. Comportamiento funcional
Flujo principal (consulta del reporte de la jornada activa):

1. El usuario autenticado (RN-SES-4) abre la vista "Ventas del día".
2. El sistema determina la **jornada activa** y su rango de fechas (RF-CFG-004).
3. Selecciona los pedidos de la jornada cuyo **estado general es Finalizado** (RN-1, ver máquina de
   estados RN-EST: `estado=3`). Los pedidos vigentes/en tránsito o eliminados no computan.
4. Calcula los siguientes indicadores sobre ese conjunto:
   - **Productos vendidos:** cantidad total de ítems vendidos, contados de forma genérica por
     categoría de producto, sin lógica atada a un rubro (RN-2, RN-CAT-1/2).
   - **Ingresos totales:** suma de `precio` de los pedidos finalizados, en Guaraníes (RN-3).
   - **Pedidos sin comprobante/factura:** pedidos finalizados con `factura = No` (RN-4); se cuentan y/o
     listan aparte como subconjunto informativo.
   - **Desglose por repartidor:** para los pedidos finalizados con repartidor asignado, conteo e
     ingresos agrupados por persona (RN-5, RF-DEL-004).
   - **Conteo por modalidad:** cantidad de pedidos finalizados por cada modalidad de entrega
     configurada — a domicilio / retiro / consumo en local (RN-6).
5. Renderiza los totales globales y cada desglose.
6. El reporte queda como insumo del **cierre de día** (RF-CFG-004), que persiste y reinicia los acumuladores.

Variante — **recarga/refresco**: el reporte es de sólo lectura y recalcula en cada apertura, reflejando
el estado de los pedidos en ese instante (RN-9).

## 5. Reglas de negocio
- **RN-1:** Un pedido entra al reporte sólo si su estado general es **Finalizado** (en el origen
  `estado=3`; ver RN-EST). Pedidos en otros estados o eliminados no aportan a los indicadores.
- **RN-2:** "Productos vendidos" = suma de las cantidades de todos los ítems de los pedidos
  finalizados de la jornada, sin atarse a ningún tipo de producto de un rubro (RN-CAT-1/2).
- **RN-3:** "Ingresos totales" = suma de `precio` de los pedidos finalizados de la jornada (cada
  `precio` ya resuelto según RN-FAC-1 y reglas de pedido), en Guaraníes (Gs), enteros sin decimales.
- **RN-4:** "Sin comprobante/factura" = pedidos finalizados con `factura = No` (RN-FAC-1). Son un
  subconjunto **informativo**: siguen sumando a los ingresos totales (RN-3).
- **RN-5:** El **desglose por repartidor** agrupa los pedidos finalizados por su repartidor asignado
  (`asignado`, RF-DEL-004) y suma conteo e ingresos por cada uno. Los pedidos sin repartidor (retiro o
  consumo en local) se agrupan aparte sin alterar el total global.
- **RN-6:** El **conteo por modalidad** cuenta los pedidos finalizados por cada modalidad de entrega
  configurada (`para`); no se cablean valores fijos.
- **RN-7:** El reporte computa **sólo la jornada activa**; nunca acumula entre jornadas. El cierre de
  día reinicia los acumuladores (RF-CFG-004).
- **RN-8:** Todos los montos se expresan en Guaraníes (Gs), enteros sin decimales (convención de mercado).
- **RN-9:** El reporte es de **sólo lectura**: no modifica pedidos ni estados; recalcula en cada apertura/recarga.
- **RN-10:** El total global debe cuadrar con la suma de los desgloses (por repartidor + sin
  repartidor) y el conteo de pedidos debe cuadrar con la suma del conteo por modalidad.

## 6. Datos y entidades
Lee: **Pedido** (`estado`, `precio`, `factura`, `para`, `asignado`, fecha/jornada) y sus **Ítems**
(cantidad/categoría para el conteo de productos). Lee **Usuario** para el nombre del repartidor.
Ver `referencia/modelo-de-dominio.md`.

No escribe entidades propias: es una **vista calculada** sobre los pedidos de la jornada. La
materialización/persistencia del consolidado ocurre en el cierre de día (RF-CFG-004), no aquí.

## 7. Estados y transiciones
No cambia estados. **Lee** el estado general del pedido (RN-EST) para filtrar por Finalizado (RN-1).
Si un pedido finalizado se reabre por corrección manual, deja de computar en la siguiente apertura del
reporte (refleja el estado actual, RN-9).

## 8. Casos borde y manejo de errores
- **Jornada sin pedidos finalizados:** todos los acumuladores se muestran en cero (productos = 0,
  ingresos = Gs 0) sin error.
- **Pedido finalizado sin repartidor:** retiro o consumo en local no tienen repartidor; se agrupan bajo
  "sin repartidor"/no aplica y no se pierden del total global (RN-5).
- **Repartidor sin pedidos:** un repartidor del catálogo sin pedidos finalizados aparece en cero o se omite (criterio configurable).
- **Pedido reabierto tras finalizar:** deja de computar; el reporte refleja el estado al momento de calcularse (RN-9).
- **Cierre de jornada durante la consulta:** una recarga muestra la nueva jornada (en cero); el reporte
  nunca mezcla jornadas (RN-7).
- **Sin jornada activa:** el sistema avisa y ofrece abrir/iniciar la jornada (RF-CFG-004).
- **Sin permiso:** un usuario sin permiso de reportes no accede a la vista (RN-ROL).

## 9. Criterios de aceptación
- [ ] DADA una jornada con 3 pedidos finalizados y 1 vigente, CUANDO se abre el reporte, ENTONCES los
      ingresos suman sólo los 3 finalizados y el vigente no aparece.
- [ ] DADOS pedidos finalizados con 12 unidades de ítems en total, ENTONCES "productos vendidos" muestra 12.
- [ ] DADOS pedidos finalizados de dos repartidores, ENTONCES cada uno muestra su conteo e ingresos y
      la suma de desgloses (incluido "sin repartidor") iguala el total global (RN-10).
- [ ] DADOS pedidos finalizados en modalidades retiro y a domicilio, ENTONCES se muestra el conteo por
      cada modalidad configurada y su suma iguala el total de pedidos (RN-10).
- [ ] DADOS pedidos finalizados con `factura = No`, ENTONCES se listan/cuentan aparte y siguen sumando a los ingresos (RN-4).
- [ ] DADA una jornada sin pedidos finalizados, ENTONCES todos los acumuladores se muestran en cero sin error.
- [ ] DADO un cierre de día, CUANDO se reabre el reporte, ENTONCES los acumuladores aparecen reiniciados (RN-7).
- [ ] DADOS los montos, ENTONCES se muestran en Guaraníes sin decimales (RN-8).
- [ ] DADO el reporte, ENTONCES su consulta no altera ningún pedido ni estado (RN-9).

## 10. Fuera de alcance
- El **cierre de día** que persiste y reinicia los acumuladores → RF-CFG-004.
- El **reporte de productos vendidos** detallado (ranking por producto) → RF-REP-002.
- Histórico multi-jornada, exportación y dashboards ejecutivos → Aspiracional (ver catálogo).
- Estado real de **cobranza** (pagado/pendiente) → módulo Pagos (RF-PAY-*); este reporte no mide pago.

## 11. Notas de migración / diferencias con el origen
- **Código numérico de estado cableado:** el origen filtraba por `estado = 3` para "finalizado". En
  rafi debe usarse el estado terminal de finalización según la máquina de estados (RN-EST), no un
  número mágico.
- **Bandera de factura mal etiquetada:** el origen tomaba `factura = "No"` y lo rotulaba como "no
  pagados". En realidad `factura` indica si el pedido **requiere comprobante** (RN-FAC-1), no si está
  pagado. rafi debe separar "sin comprobante/factura" del **estado de pago** (cobranza), que son
  conceptos distintos; conviene evaluar agregar un indicador real de cobranza.
- **Cálculo embebido en la UI:** en el origen los acumuladores se calculaban inline al renderizar la
  pestaña, recorriendo la hoja completa en cada apertura. rafi debe centralizar el cálculo en un
  servicio de reportes y separar cálculo de presentación.
- **Reporte volátil acoplado al cierre:** el reporte "se reinicia" con el cierre porque comparte los
  acumuladores de la jornada. Definir el límite claro entre RF-REP-001 (vista de la jornada activa) y
  RF-CFG-004 (cierre que persiste y reinicia), evitando que el reporte dependa de efectos colaterales del cierre.
- **Acoplamiento a un rubro:** el conteo de "productos" en el origen suponía un único tipo de producto.
  En rafi debe sumar cantidades de cualquier categoría (RN-CAT-1/2), sin lógica específica de rubro.
- **Repartidor como texto:** revisar si el origen agrupaba por nombre suelto; en rafi el desglose debe
  apoyarse en la referencia al usuario/repartidor (`asignado`, RF-DEL-004) para evitar duplicados por tipeo.
