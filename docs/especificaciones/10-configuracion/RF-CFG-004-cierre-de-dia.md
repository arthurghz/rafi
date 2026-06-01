# RF-CFG-004: Cierre de día / reinicio de jornada

| Campo | Valor |
|-------|-------|
| **Módulo** | Configuración |
| **Estado en origen** | ✅ Real |
| **Origen legado** | SRV `Server.py` acción `kill` (~1048-1076): archiva la sesión de la jornada en `/collect/{timestamp}/` (pedidos, lotes de reparto, tiempos de preparación, "vino a buscar"), limpia el estado vivo en memoria y reinicia los correlativos de numeración. |
| **Prioridad** | Media |
| **Depende de** | RF-USR-001 (sesión), RF-USR-002 (rol Administrador), RF-PED-001 (numeración correlativa), RF-PED-010 (pedidos rápidos de mostrador), RF-PED-008 ("vino a buscar"), RF-DEL-003 (lotes de reparto), RF-COC-005 (tiempos por etapa), RF-PED-007 (sincronización en tiempo real), RF-REP-001 (reporte del día) |

## 1. Propósito
Cerrar la jornada operativa: archivar todo el estado vivo del día (pedidos, lotes de reparto,
tiempos de preparación y "vino a buscar"), vaciar la memoria operativa y **reiniciar los
correlativos de numeración de pedidos** para que la siguiente jornada empiece desde cero. Lo opera
el Administrador al cierre del local.

## 2. Actores
- **Administrador**: dispara el cierre de día. Actor principal (operación sensible y destructiva del
  estado vivo).
- **Sistema**: serializa y archiva el estado de la jornada, limpia las estructuras operativas en
  memoria, reinicia los correlativos y notifica a las terminales conectadas.

(Ver roles en `referencia/reglas-de-negocio-transversales.md`, RN-ROL-1..4.)

## 3. Historias de usuario
- **Como** administrador **quiero** cerrar la jornada al final del día **para** que la numeración de
  pedidos vuelva a empezar desde el número inicial al día siguiente.
- **Como** administrador **quiero** que el estado del día quede archivado antes de borrarse **para**
  poder consultarlo o auditarlo después sin perder información.
- **Como** equipo de preparación y reparto **quiero** arrancar cada jornada con los tableros limpios
  **para** no arrastrar pedidos ni lotes de la jornada anterior.

## 4. Comportamiento funcional
Flujo principal (cierre de jornada):

1. El administrador solicita el **cierre de día** (operación que requiere sesión válida y rol con
   permiso, RF-USR-001 / RF-USR-002).
2. El sistema solicita **confirmación explícita**: es una operación destructiva del estado vivo y no
   reversible sobre la memoria operativa.
3. Al confirmar, el sistema realiza, **en este orden**:
   1. **Archivar la sesión de la jornada.** Genera un destino de archivo identificado por una
      **marca de tiempo** del momento del cierre (en el origen: carpeta `/collect/{timestamp}/`) y
      serializa allí el estado vivo del día:
      - los **pedidos** de la jornada (incluidos los pedidos rápidos de mostrador, RF-PED-010);
      - los **lotes de reparto** (`delivery_lote`, RF-DEL-003);
      - los **tiempos de preparación** por etapa (`kitchen_data`, RF-COC-005);
      - el registro de **"vino a buscar"** (`vino_a_buscar`, RF-PED-008).
   2. **Limpiar el estado vivo en memoria.** Vacía las estructuras operativas de la jornada: pedidos
      activos, pedidos rápidos de mostrador, lotes de reparto, tiempos de preparación y "vino a
      buscar". Las terminales quedan con los tableros vacíos.
   3. **Reiniciar los correlativos de numeración.** El correlativo de número de pedido vuelve a su
      valor inicial, de modo que el primer pedido de la siguiente jornada toma el número base
      (RN-1; ver RF-PED-001 RN-1).
4. El sistema **notifica** a todas las terminales conectadas (RF-PED-007) para que refresquen sus
   vistas y reflejen el estado limpio.
5. La jornada queda lista: la siguiente alta de pedido (RF-PED-001) nace con número correlativo
   reiniciado.

Variante — **consulta posterior del archivo:** el material archivado por marca de tiempo sirve de
respaldo de la jornada y de fuente para reportes (RF-REP-001/002). El cierre **no** depende de que
el reporte se haya emitido.

## 5. Reglas de negocio
- **RN-1:** El cierre de día **reinicia el correlativo** del número de pedido a su valor base; tras
  el cierre, el primer pedido de la nueva jornada vuelve a la numeración inicial (esto es lo que
  RF-PED-001 RN-1 describe como "se reinicia en el cierre de jornada").
- **RN-2:** Antes de limpiar, el sistema **archiva** el estado de la jornada en un destino
  identificado por **marca de tiempo** (`{timestamp}`), de forma que dos cierres del mismo día no se
  pisen. El archivo incluye: pedidos (con pedidos rápidos de mostrador), lotes de reparto, tiempos
  de preparación y "vino a buscar".
- **RN-3:** El cierre **limpia el estado vivo** (memoria operativa): pedidos activos, pedidos
  rápidos de mostrador, lotes (`delivery_lote`), tiempos (`kitchen_data`) y "vino a buscar"
  (`vino_a_buscar`). No es una operación parcial: o archiva-y-limpia completo, o no se aplica
  (RN-6).
- **RN-4:** El orden es **archivar → limpiar → reiniciar correlativos**. Nunca se limpia ni se
  reinicia numeración sin haber archivado primero (RN-2 antes que RN-3 y antes que RN-1).
- **RN-5:** Es una operación **restringida al rol con permiso** (Administrador en el origen). No debe
  poder dispararse desde una sesión sin privilegio (RF-USR-002, RN-ROL-4).
- **RN-6 (atomicidad):** El cierre se trata como una unidad: si falla el archivado, **no** se debe
  limpiar la memoria ni reiniciar correlativos (evitar pérdida de datos no respaldados).
- **RN-7:** Tras el cierre, el sistema **difunde** el nuevo estado a las terminales conectadas
  (RF-PED-007) para que reflejen los tableros vacíos sin requerir reinicio manual.
- **RN-8:** El cierre **no** borra el catálogo, los clientes, los usuarios ni la configuración del
  negocio (zonas, pipeline de etapas, categorías): sólo afecta el **estado operativo de la jornada**
  y la numeración correlativa.

## 6. Datos y entidades
Lee y archiva el **estado vivo de la jornada** (estructuras operativas, ver
`referencia/modelo-de-dominio.md` → "Estructuras operativas"):

- **Pedidos** de la jornada (`Pedidos`) incluidos los **pedidos rápidos de mostrador**
  (`pedidos_calle`).
- **Lotes de reparto** (`delivery_lote`): `{clave_lote: [id_pedidos]}`.
- **Tiempos de preparación** (`kitchen_data`): timestamps por etapa y pedido.
- **"Vino a buscar"** (`vino_a_buscar`): `{id_pedido: repartidor}`.

Escribe:
- El **archivo de la jornada** en un destino con marca de tiempo (origen: `/collect/{timestamp}/`).
- El **contador correlativo** de número de pedido (lo reinicia a su valor base; ver `id_pedidos` en
  el modelo de dominio).

No modifica: catálogo, clientes, usuarios ni parámetros de configuración del negocio.

## 7. Estados y transiciones
El cierre de día **no** transiciona pedidos individuales por la máquina de estados (RN-EST-*): no
"finaliza" pedidos uno por uno. Su efecto es a nivel de **jornada**: el conjunto de estado vivo pasa
de "poblado" a "vacío/archivado" y el correlativo pasa de su valor actual al valor base.

> Implicación de diseño: en el origen, los pedidos no finalizados al momento del cierre simplemente
> desaparecen del estado vivo (quedan sólo en el archivo). rafi debería decidir explícitamente qué
> hacer con pedidos abiertos al cierre (ver sección 11).

## 8. Casos borde y manejo de errores
- **Pedidos abiertos al momento del cierre:** quedan archivados pero salen del estado vivo. Conviene
  advertir al administrador cuántos pedidos no finalizados se archivarán (ver sección 11).
- **Fallo al escribir el archivo:** abortar el cierre sin limpiar memoria ni reiniciar correlativos
  (RN-6); informar el error.
- **Doble disparo / reentrancia:** un segundo cierre inmediato encuentra el estado ya vacío; debe ser
  **idempotente** (no falla, no duplica archivos: la marca de tiempo distingue cada ejecución, RN-2).
- **Cierre por usuario sin permiso:** rechazar (RN-5).
- **Terminales desconectadas durante el cierre:** al reconectarse deben recibir el estado limpio vía
  sincronización (RF-PED-007); no deben re-inyectar pedidos viejos desde caché local.
- **Colisión de numeración tras reinicio:** el archivo de la jornada anterior preserva sus números;
  el reinicio del correlativo sólo afecta a la nueva jornada. Reportes deben desambiguar por fecha,
  no sólo por número (los números se repiten entre jornadas).

## 9. Criterios de aceptación
- [ ] DADO un administrador autenticado, CUANDO confirma el cierre de día, ENTONCES el sistema
      archiva pedidos, lotes de reparto, tiempos de preparación y "vino a buscar" en un destino con
      marca de tiempo **antes** de limpiar nada.
- [ ] DADO un cierre confirmado, ENTONCES el estado vivo (pedidos, pedidos rápidos de mostrador,
      lotes, tiempos, "vino a buscar") queda vacío en todas las terminales.
- [ ] DADO un cierre confirmado, CUANDO se crea el primer pedido de la nueva jornada, ENTONCES su
      número correlativo vuelve al valor base (numeración reiniciada).
- [ ] DADO un usuario sin permiso, CUANDO intenta cerrar la jornada, ENTONCES la operación es
      rechazada y el estado no cambia.
- [ ] DADO que falla la escritura del archivo, ENTONCES no se limpia la memoria ni se reinician los
      correlativos.
- [ ] DADO un cierre completado, ENTONCES las terminales conectadas reciben la notificación y
      muestran los tableros vacíos sin reinicio manual.
- [ ] DADO dos cierres consecutivos en el mismo día, ENTONCES cada uno produce un archivo distinto
      (marca de tiempo) y el segundo no falla ni duplica datos.

## 10. Fuera de alcance
- Emisión de reportes de ventas/productos del día → RF-REP-001 / RF-REP-002 (consumen lo archivado,
  pero el cierre no los genera).
- Avance o finalización de pedidos por la máquina de estados → RF-PED-003 / RF-COC-002.
- Backup en la nube, retención y purga del histórico archivado → decisión de producto (Aspiracionales
  del catálogo).
- Configuración de parámetros de entorno/conexión → RF-CFG-001.

## 11. Notas de migración / diferencias con el origen
- **Archivo plano por carpeta.** El origen vuelca el estado vivo a `/collect/{timestamp}/` como
  archivos sueltos. En rafi conviene persistir el cierre como un **registro de jornada** estructurado
  (entidad "Jornada/Turno" con totales, rango de números y referencias a sus pedidos) en vez de una
  carpeta de archivos, para que reportes y auditoría no dependan del sistema de archivos.
- **Numeración reiniciada y reuso de números.** Al reiniciar el correlativo, los números de pedido se
  **repiten entre jornadas**; cualquier reporte o búsqueda (RF-PED-006, RF-REP-*) debe desambiguar
  por **fecha de jornada**, no sólo por número. rafi debería conservar un identificador interno único
  (no reiniciable) además del número correlativo visible que sí se reinicia.
- **Pérdida implícita de pedidos abiertos.** En el origen, los pedidos no finalizados al cierre salen
  del estado vivo sin un cierre explícito de su ciclo. rafi debería definir una política (forzar
  finalización, marcar como cancelados, o impedir el cierre si hay pedidos abiertos) y advertirlo.
- **Atomicidad real.** El origen ejecuta archivado, limpieza y reinicio como pasos secuenciales sin
  garantía transaccional; rafi debería tratarlos como una transacción (RN-6) para no perder datos si
  algo falla a mitad de camino.
- **Cierre manual vs. programado.** El origen sólo expone el cierre manual (acción `kill`). rafi
  podría ofrecer cierre **programado** (horario de cierre del negocio, configurable) como mejora, sin
  perder el disparo manual.
- **Nombre del símbolo legado.** La acción se llama `kill` en el origen, un nombre engañoso (sugiere
  apagar el servidor): conviene renombrarla a algo del dominio ("cierre de jornada") en rafi.
