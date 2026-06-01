# RF-USR-004: Trazabilidad de autor del pedido (tomado por / asignado)

| Campo | Valor |
|-------|-------|
| **Módulo** | Usuarios |
| **Estado en origen** | ✅ Real |
| **Origen legado** | SRV `Server.py` acción `new_p`/`new_p_calle` (graba `tomado_por` con el usuario autenticado) y acción `delivery_p` (graba `asignado` con el repartidor); KIT (comanda) resuelve el nombre del empleado a partir de `tomado_por` contra `Usuarios`; REP (reportes) agrupa por `asignado` para el rendimiento por repartidor; entidad `Pedidos.tomado_por` / `Pedidos.asignado` (FK a `Usuarios`) |
| **Prioridad** | Media |
| **Depende de** | RF-USR-001 (sesión/autenticación), RF-PED-001 (creación de pedido), RF-DEL-001/RF-DEL-003 (asignación a reparto), RF-PED-003 (estados) |

## 1. Propósito
Registrar de forma confiable **quién** intervino en cada pedido: el usuario que lo **tomó/cargó**
(`tomado_por`) y, cuando hay entrega a domicilio, el **repartidor asignado** (`asignado`). Esta
trazabilidad alimenta la comanda de preparación (mostrar el autor), los reportes de productividad
por persona y la auditoría operativa. Aplica a cualquier negocio gastronómico.

## 2. Actores
- **Cajero/Vendedor**: al crear el pedido queda registrado como autor (`tomado_por`).
- **Administrador**: puede crear pedidos (queda como autor) y consultar reportes por persona.
- **Repartidor**: queda registrado como `asignado` cuando el pedido se libera a reparto.
- **Sistema**: persiste autor y asignado, y resuelve el nombre legible a partir del usuario para la
  comanda y los reportes.

(Ver roles en `referencia/reglas-de-negocio-transversales.md`, RN-ROL-3.)

## 3. Historias de usuario
- **Como** administrador **quiero** saber qué empleado tomó cada pedido **para** auditar y medir la
  carga de trabajo por persona.
- **Como** área de preparación **quiero** ver en la comanda el nombre de quien tomó el pedido **para**
  poder consultarle dudas sobre el pedido.
- **Como** administrador **quiero** agrupar las entregas por repartidor **para** medir el rendimiento
  y liquidar al personal de reparto.
- **Como** repartidor **quiero** que mis entregas queden asociadas a mí **para** que se reflejen en
  mi reporte.

## 4. Comportamiento funcional
La trazabilidad es un efecto colateral automático de dos eventos del ciclo de vida del pedido; no
requiere un paso manual aparte.

**A. Registro del autor (`tomado_por`) — al crear el pedido:**
1. El usuario crea un pedido autenticado (RF-USR-001, RF-PED-001).
2. Toda operación viaja acompañada de `user` + `token` (RN-SES-4); el servidor resuelve la identidad
   del usuario a partir de ese par y la persiste como **autor** del pedido (`tomado_por`).
3. El autor se fija **en la creación** y no cambia por ediciones posteriores del pedido (RF-PED-004).

**B. Registro del asignado (`asignado`) — al liberar a reparto:**
4. Cuando un pedido de entrega a domicilio se despacha/asigna a un repartidor (RF-DEL-001/003,
   acción legado `delivery_p`), el sistema guarda el **repartidor** en `asignado` (FK a Usuario) y
   pasa `estado=2` (RN-EST-5).
5. Si el pedido se reasigna a otro repartidor, `asignado` se actualiza al repartidor vigente.

**C. Resolución del nombre legible:**
6. La comanda de preparación muestra el **nombre** del autor: el sistema toma `tomado_por` y resuelve
   el nombre del usuario contra el directorio de personal (Usuario.nombre). La comanda no muestra el
   identificador interno sino el nombre.
7. Los reportes de reparto agrupan los pedidos por `asignado` y muestran el nombre del repartidor.

**D. Consumo en reportes (productividad por persona):**
8. Reporte por **autor**: cantidad/monto de pedidos tomados por cada usuario en un rango.
9. Reporte por **repartidor**: pedidos entregados agrupados por `asignado`, base para liquidación.

## 5. Reglas de negocio
- **RN-1:** Cada pedido guarda **tomado por** (autor) y, si es reparto, **asignado** (repartidor),
  ambos FK a Usuario — base de trazabilidad y de reportes por persona (RN-ROL-3).
- **RN-2:** `tomado_por` = usuario autenticado que **creó** el pedido; se fija en la creación y no se
  altera por ediciones posteriores ni por cambios de etapa.
- **RN-3:** `tomado_por` se determina a partir del par `user`+`token` de la sesión (RN-SES-4), nunca
  desde un valor enviado libremente por el cliente (no es suplantable).
- **RN-4:** `asignado` se setea al **liberar el pedido a reparto** y se actualiza ante una
  reasignación; sólo aplica a modalidad entrega a domicilio.
- **RN-5:** Para pedidos que no son de reparto (retiro en local / consumo en el local), `asignado`
  permanece vacío; no debe inventarse un repartidor.
- **RN-6:** El nombre mostrado (en comanda y reportes) se **resuelve** desde el Usuario referenciado
  (`Usuario.nombre`); nunca se almacena el nombre duplicado en el pedido.
- **RN-7:** El borrado/baja de un usuario **no** debe romper la trazabilidad de pedidos históricos:
  el pedido sigue mostrando quién lo tomó/entregó (preservar referencia o nombre histórico).
- **RN-8:** Los roles habilitados para figurar como autor son los de toma de pedidos
  (Cajero/Vendedor, Administrador); el rol Repartidor es el que figura como `asignado` (ver roles,
  RN-ROL-3 y RN-ROL-4).

## 6. Datos y entidades
Lee/escribe **Pedido** (`Pedidos`): campos `tomado_por` (FK Usuario, "Tomado por") y `asignado`
(FK Usuario, "Asignado a"). Lee **Usuario** (`Usuarios`): `nombre`/`usuario` para resolver el nombre
legible, `rol` para validar elegibilidad. Ver `referencia/modelo-de-dominio.md`.

- `tomado_por`: obligatorio en la creación; se completa con la identidad de sesión.
- `asignado`: opcional; se completa sólo al asignar a reparto.

## 7. Estados y transiciones
Esta funcionalidad no define una máquina de estados propia: **observa** la del pedido.
- En la transición de creación se fija `tomado_por` (estado inicial `estado=1`, RN-EST-1).
- En la transición a reparto se fija `asignado` y `estado=2` (RN-EST-5).
- Al finalizar (`estado=3`) ambos campos quedan congelados como registro histórico.

## 8. Casos borde y manejo de errores
- **Sesión expirada al crear:** el servidor refresca el token (RN-SES-2) y aun así resuelve el autor;
  no debe quedar un pedido sin `tomado_por`.
- **Pedido sin autor:** estado inválido; un pedido creado siempre debe tener `tomado_por`.
- **Reparto sin repartidor:** no se debe pasar a `estado=2` sin un `asignado` válido (RN-4).
- **Reasignación:** al cambiar de repartidor, el reporte debe reflejar al repartidor vigente, no al
  anterior (sobrescribir `asignado`, no acumular).
- **Usuario dado de baja referenciado por pedidos antiguos:** los reportes y la comanda deben seguir
  mostrando el nombre (RN-7); no debe producirse error de referencia rota.
- **Identidad suplantada:** ignorar cualquier `tomado_por`/`asignado` que venga en el payload del
  cliente; derivarlos siempre del lado servidor (RN-3).

## 9. Criterios de aceptación
- [ ] DADO un usuario autenticado, CUANDO crea un pedido, ENTONCES `tomado_por` queda con su
      identidad de sesión (no con un valor enviado por el cliente).
- [ ] DADO un pedido creado, CUANDO se edita después, ENTONCES `tomado_por` no cambia.
- [ ] DADO un pedido de entrega a domicilio, CUANDO se libera a reparto con un repartidor, ENTONCES
      `asignado` queda con ese repartidor y `estado=2`.
- [ ] DADO un pedido de retiro/consumo en local, ENTONCES `asignado` permanece vacío.
- [ ] DADO un pedido con `tomado_por`, CUANDO se abre la comanda, ENTONCES se muestra el **nombre**
      del autor resuelto desde el usuario.
- [ ] DADO un rango de fechas, CUANDO se pide el reporte por repartidor, ENTONCES los pedidos se
      agrupan por `asignado` con el nombre del repartidor.
- [ ] DADO un repartidor reasignado, ENTONCES el reporte atribuye el pedido al repartidor vigente.
- [ ] DADO un usuario dado de baja referenciado por pedidos históricos, ENTONCES la comanda y los
      reportes siguen mostrando su nombre sin error.

## 10. Fuera de alcance
- Creación del pedido en sí → RF-PED-001.
- Mecánica de asignación a reparto y lotes → RF-DEL-001/RF-DEL-003.
- Autenticación, emisión/refresh de token y control de inactividad → RF-USR-001.
- Generación visual de la comanda → módulo Preparación (RF-COC-*).
- Cálculo y presentación completa de los reportes → módulo Reportes (RF-REP-*); aquí sólo se define
  el dato de trazabilidad que esos reportes consumen.
- Edición posterior del pedido → RF-PED-004.

## 11. Notas de migración / diferencias con el origen
- En el origen `tomado_por` y `asignado` son enteros (FK a `Usuarios`) y el nombre legible se
  **resuelve por lookup** en cada terminal (KIT para la comanda, REP para reportes). En rafi conviene
  exponer la relación como un objeto Usuario (id + nombre + rol) desde el servidor para evitar que
  cada cliente repita el lookup y arme su propio mapeo.
- El origen no contempla qué pasa con la trazabilidad cuando un usuario se da de baja; en rafi
  garantizar la persistencia histórica del autor/repartidor (RN-7), por ejemplo con baja lógica del
  usuario o guardando un nombre histórico.
- El registro del autor dependía de que el cliente enviara correctamente `user`+`token`; rafi debe
  derivar `tomado_por` **siempre del lado servidor** a partir de la sesión, nunca confiar en un
  `tomado_por` del payload (RN-3), eliminando un vector de suplantación.
- La elegibilidad de roles para autor/asignado estaba implícita en la UI; en rafi debe ser parte de
  los permisos configurables (RN-ROL-4), no cableada.
- `asignado` se sobrescribe al reasignar y no deja rastro del repartidor anterior; si el negocio
  necesita historial de reasignaciones (auditoría/liquidación), rafi debería registrar el cambio en
  un log en vez de sólo pisar el campo.
