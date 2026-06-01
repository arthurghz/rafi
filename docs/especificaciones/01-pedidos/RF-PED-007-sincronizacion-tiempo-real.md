# RF-PED-007: Sincronización en tiempo real

| Campo | Valor |
|---|---|
| **Módulo** | 01-pedidos |
| **Estado en origen** | ✅ Real |
| **Origen legado** | `sglg-server` (proceso difusor / `broadcast` a terminales conectadas) · clientes `sglg-system` (SYS), `sglg-kitchen` (KIT), `sglg-app` (APP) · sobre de mensaje `{type,user,token}` / respuesta `{type,status,metadata.demora}` · framing con cabecera binaria de 10 bytes |
| **Prioridad** | Alta |
| **Depende de** | RF-PED-001 (Creación de pedido), RF-PED-002 (Estados del pedido), RF-INT-001 (Protocolo de mensajería — Sección 8), RF-USR-001 (Sesión y token de autenticación) |

---

## 1. Objetivo

Mantener una vista **coherente y actualizada en tiempo real** del estado de los pedidos
entre todas las terminales conectadas de la plataforma (caja/mostrador, estaciones de
preparación y aplicación de reparto/cliente), de modo que cualquier cambio relevante —alta
de un pedido, cambio de estado, avance de etapa de preparación, asignación de repartidor,
estimación de demora— se **propague automáticamente** a las terminales interesadas sin que
el operador deba refrescar manualmente.

La sincronización es el mecanismo que convierte a rafi en un sistema **multiusuario y
multiestación consistente**: el pedido es una única entidad de dominio y todas las pantallas
observan la misma fuente de verdad.

---

## 2. Alcance

**Incluye:**

- Conexión persistente entre cada terminal cliente y el servidor de sincronización.
- **Difusión (broadcast)** de eventos de dominio del pedido a todas las terminales conectadas.
- Identificación de cada mensaje por **tipo de evento**, **usuario emisor** y **token de sesión**.
- Respuesta/confirmación por evento con **estado** del procesamiento y **metadatos** (p. ej. la
  demora estimada recalculada).
- Filtrado de la información mostrada según la **estación de preparación** o el **rol** de la
  terminal receptora (la difusión es general; la vista es filtrada).
- Reconexión y recuperación de estado tras una caída de red.

**No incluye:**

- La definición byte a byte del protocolo de transporte ni la tabla de tipos de mensaje, que
  viven en **RF-INT-001, Sección 8 (Protocolo de mensajería)** y se referencian aquí, no se duplican.
- La lógica de transición de estados del pedido (ver RF-PED-002) ni el cálculo de la demora
  estimada (ver RF-PED-006). Esta spec sólo **transporta y propaga** esos resultados.
- La autenticación y emisión del token (ver RF-USR-001); aquí sólo se **valida y transporta**.

---

## 3. Actores y roles

| Actor | Interacción con la sincronización |
|---|---|
| Terminal de caja/mostrador (cliente SYS) | Emite altas y cambios de estado; recibe difusión de todos los pedidos. |
| Estación de preparación (cliente KIT) | Recibe difusión filtrada por su estación; emite avances de etapa; recibe estimación de demora. |
| Aplicación de reparto/cliente (cliente APP) | Recibe difusión filtrada por asignación; emite cambios de estado de entrega. |
| Servidor de sincronización (difusor) | Recibe el evento de un cliente, lo persiste/valida y lo **difunde a todas las terminales conectadas**; devuelve la respuesta con `status` y `metadata`. |

Los permisos efectivos de cada terminal (qué eventos puede emitir) se rigen por la matriz de
roles transversal — ver **RN-ROL-1/2** en `referencia/reglas-de-negocio-transversales.md`. La
vigencia y validación del token siguen **RN-SES-1/2** del mismo documento.

---

## 4. Precondiciones

1. La terminal tiene una **sesión iniciada** y dispone de un **token** vigente (RF-USR-001, RN-SES-1).
2. Existe una **conexión persistente** establecida con el servidor de sincronización según el
   transporte definido en RF-INT-001, Sección 8.
3. El servidor está operativo y mantiene el **registro de terminales conectadas** al que difunde.
4. El catálogo de **categorías de producto** (RN-CAT-1/2) y el **pipeline de etapas de preparación**
   configurable están cargados, ya que los eventos difundidos referencian categoría y etapa.

---

## 5. Flujo principal

> **DADO** una terminal con sesión activa y conexión persistente
> **CUANDO** ocurre un evento de dominio sobre un pedido (alta, cambio de estado, avance de etapa,
> asignación, recálculo de demora)
> **ENTONCES** ese evento se propaga a todas las terminales interesadas en tiempo real.

1. La terminal emisora construye un **sobre de mensaje** con la forma `{type, user, token}`,
   donde:
   - `type` identifica el **tipo de evento** (su catálogo está en RF-INT-001, Sección 8; no se
     cablean números mágicos en esta spec).
   - `user` identifica al **usuario emisor**.
   - `token` es el **token de sesión** para autorización del evento.
   - El cuerpo del evento (pedido, ítems, categoría, etapa, etc.) acompaña al sobre según el
     framing de Sección 8 (cabecera binaria de tamaño fijo + carga útil).
2. El cliente envía el sobre por la conexión persistente al servidor.
3. El servidor **valida el token** (RN-SES-1/2) y los **permisos de rol** del emisor (RN-ROL-1/2).
4. El servidor aplica el efecto de dominio (delega a RF-PED-002 para transición de estado, a
   RF-PED-006 para estimación de demora) y **persiste** el resultado.
5. El servidor **difunde (broadcast)** el evento resultante a **todas las terminales conectadas**.
6. Cada terminal receptora **filtra y proyecta** el evento según su estación/rol:
   - Una estación de preparación sólo refleja pedidos cuya etapa actual corresponde a esa estación.
   - La aplicación de reparto sólo refleja pedidos asignados o en estado entregable.
7. El servidor devuelve a la terminal emisora una **respuesta** con la forma
   `{type, status, metadata.demora}`:
   - `type`: eco del tipo de evento procesado.
   - `status`: resultado del procesamiento (aceptado / rechazado).
   - `metadata.demora`: **demora estimada** (re)calculada por categoría de producto, para que la
     terminal la muestre de inmediato (ver RF-PED-006).

---

## 6. Flujos alternativos y excepciones

- **6.1 Token inválido o expirado.** Si la validación falla (RN-SES-2), el servidor responde con
  `status` de rechazo, **no difunde** el evento y la terminal debe reautenticar (RF-USR-001). No
  se altera estado de dominio.
- **6.2 Permiso de rol insuficiente.** Si el emisor no tiene permiso para el `type` solicitado
  (RN-ROL-2), el servidor rechaza con `status` de error y no difunde.
- **6.3 Caída de la conexión.** Si la conexión persistente se interrumpe, la terminal entra en
  estado "desconectada", **deja de mostrar como vigente** la información que ya no puede confirmar
  y dispara la reconexión (ver 6.4).
- **6.4 Reconexión y recuperación de estado.** Al restablecer la conexión, la terminal vuelve a
  autenticar el token y **solicita el estado actual** de los pedidos pertinentes para reconstruir
  su vista (resincronización completa), evitando quedar con datos obsoletos.
- **6.5 Evento mal formado / cabecera inválida.** Si el framing no respeta la cabecera fija de
  Sección 8 (longitud declarada vs. carga útil), el servidor descarta el mensaje y responde con
  `status` de error; la conexión puede cerrarse para resincronizar (ver RN-INT-x en
  `reglas-de-negocio-transversales.md`).
- **6.6 Difusión a terminal no interesada.** El broadcast llega a todas las terminales; las que no
  tienen interés en ese pedido (por estación/rol) lo **descartan en el filtro de proyección** sin
  efecto visible. Es comportamiento esperado, no error.

---

## 7. Reglas de negocio

- **RN-1.** Todo evento de dominio sobre un pedido se transporta en un sobre `{type, user, token}`:
  el `type` clasifica el evento, `user` identifica al emisor y `token` autoriza la operación. Ningún
  evento se acepta sin token vigente (RN-SES-1).
- **RN-2.** El servidor **difunde a TODAS las terminales conectadas** (broadcast); la pertinencia se
  resuelve en el receptor mediante **filtro por estación de preparación o por rol**, no en el emisor.
  El servidor no mantiene suscripciones por terminal: la fuente de verdad es única y la difusión es
  total.
- **RN-3.** Cada evento procesado genera una respuesta `{type, status, metadata.demora}`. El campo
  `status` indica aceptación o rechazo; `metadata.demora` transporta la **demora estimada por
  categoría de producto** recalculada (RF-PED-006). La terminal emisora actualiza su vista con ese
  valor sin pedir un refresco adicional.
- **RN-4.** El framing de mensajes usa una **cabecera binaria de longitud fija (10 bytes)** seguida
  de la carga útil; la estructura exacta de la cabecera y el catálogo de `type` están definidos en
  **RF-INT-001, Sección 8** y son la referencia normativa. Esta spec no redefine esos valores.
- **RN-5.** El servidor valida **token (RN-SES-1/2)** y **permisos de rol (RN-ROL-1/2)** antes de
  aplicar efecto y antes de difundir. Un evento rechazado **no produce difusión** ni cambio de estado.
- **RN-6.** La proyección en cada estación de preparación se basa en la **etapa actual del pipeline
  configurable** del pedido; cuando un evento hace avanzar la etapa, el pedido **desaparece de la
  estación origen y aparece en la estación destino** en la siguiente difusión. No se cablean etapas
  fijas: el pipeline es configurable (ver RN-EST-x / catálogo de etapas).
- **RN-7.** Ante reconexión, la terminal **resincroniza el estado completo** de los pedidos que le
  competen antes de volver a operar, para no emitir eventos sobre una vista obsoleta.
- **RN-8.** Los eventos de estado del pedido difundidos respetan las transiciones válidas definidas
  en **RN-EST-x** (RF-PED-002): la sincronización transporta el cambio, pero no habilita
  transiciones que la máquina de estados rechace.
- **RN-9.** Las categorías de producto referenciadas en los eventos son **configurables (RN-CAT-1/2)**;
  la demora de `metadata.demora` se estima por categoría, nunca por un tipo de ítem cableado.

---

## 8. Criterios de aceptación

- [ ] **DADO** dos terminales conectadas (caja y estación de preparación), **CUANDO** la caja da de
  alta un pedido, **ENTONCES** el pedido aparece en la estación de preparación correspondiente sin
  refresco manual, en tiempo real.
- [ ] **DADO** un evento de cambio de estado emitido por una terminal, **CUANDO** el servidor lo
  procesa correctamente, **ENTONCES** el servidor lo **difunde a todas las terminales conectadas** y
  cada una actualiza (o descarta por filtro) su vista en consecuencia.
- [ ] **DADO** un evento aceptado, **CUANDO** el servidor responde, **ENTONCES** la respuesta tiene
  la forma `{type, status, metadata.demora}` con `status` de aceptación y `metadata.demora` con la
  demora estimada por categoría.
- [ ] **DADO** un evento emitido con **token expirado**, **CUANDO** el servidor lo valida,
  **ENTONCES** responde con `status` de rechazo, **no difunde** el evento y no altera el estado del
  pedido.
- [ ] **DADO** un emisor sin permiso de rol para el `type` enviado, **CUANDO** el servidor valida
  permisos, **ENTONCES** rechaza el evento sin difundirlo (RN-ROL-2).
- [ ] **DADO** un mensaje cuya **cabecera de 10 bytes** declara una longitud que no coincide con la
  carga útil, **CUANDO** el servidor lo recibe, **ENTONCES** lo descarta y responde con error,
  sin aplicar efecto.
- [ ] **DADO** un avance de etapa en el pipeline configurable, **CUANDO** se difunde el evento,
  **ENTONCES** el pedido deja de mostrarse en la estación origen y se muestra en la estación destino.
- [ ] **DADO** una terminal que pierde la conexión y la recupera, **CUANDO** se reconecta,
  **ENTONCES** reautentica el token y **resincroniza el estado completo** de sus pedidos antes de
  operar.
- [ ] **DADO** una terminal de una estación que recibe la difusión de un pedido que no le compete,
  **CUANDO** aplica su filtro de proyección, **ENTONCES** descarta el evento sin efecto visible y
  sin error.

---

## 9. Interfaz / UX (lineamientos)

- La actualización debe ser **percibida como instantánea**: el operador no presiona "actualizar".
- Indicador visible de **estado de conexión** (conectado / reconectando / desconectado); en estado
  desconectado, la terminal debe señalar que su vista puede estar desactualizada.
- Al recibir un evento, la terminal debe **resaltar el cambio** (p. ej. nuevo pedido entrante,
  pedido que avanzó de etapa) para llamar la atención del operador.
- La **demora estimada** recibida en `metadata.demora` se muestra junto al pedido, en Guaraníes/tiempo
  según corresponda, en cuanto llega la respuesta.
- Cada estación de preparación es una **vista filtrada** del mismo flujo: la UI sólo lista los
  pedidos cuya etapa actual pertenece a esa estación.

---

## 10. Datos y dominio

- **Entidades de dominio observadas:** Pedido, Ítem de pedido (con su **categoría configurable** y
  **fracciones** si el producto es divisible), Etapa de preparación (pipeline configurable),
  Asignación de reparto. Ver `referencia/modelo-de-dominio.md`.
- **Sobre de mensaje (emisión):** `{ type, user, token }` + carga útil (evento de dominio), enmarcados
  por cabecera fija de 10 bytes (Sección 8 de RF-INT-001).
- **Respuesta (servidor → emisor):** `{ type, status, metadata }`, con `metadata.demora` como dato
  derivado (estimación por categoría, RF-PED-006).
- **Estado replicado en cada terminal:** proyección filtrada del conjunto de pedidos vigentes; no es
  fuente de verdad, se reconstruye por resincronización.
- **Reglas transversales aplicables:** sesión/token (RN-SES-x), roles (RN-ROL-x), estados (RN-EST-x),
  categorías (RN-CAT-x), protocolo/integración (RN-INT-x), facturación cuando el evento implica cierre
  (RN-FAC-x). Ver `referencia/reglas-de-negocio-transversales.md`.

---

## 11. Notas de migración

- **Difusión total sin suscripciones (origen `sglg-server`).** El difusor legado envía cada evento a
  **todas** las terminales conectadas y delega el filtrado al cliente. Es simple pero **no escala**:
  cada terminal recibe tráfico irrelevante. rafi debería incorporar **suscripción/encaminamiento por
  estación y por rol** en el servidor (canales/temas por estación de preparación), conservando la
  semántica de fuente única de verdad pero reduciendo difusión innecesaria.
- **Cabecera binaria de 10 bytes y `type` numéricos (origen).** El framing legado usa una cabecera de
  longitud fija con tipos de mensaje numéricos. Es frágil ante evolución del protocolo y mezcla
  transporte con dominio. rafi debería **versionar el protocolo** y mover el catálogo de tipos a una
  definición declarativa (ver RF-INT-001, Sección 8) en lugar de constantes dispersas en los clientes
  SYS/KIT/APP.
- **`metadata.demora` acoplada al rubro original.** En el origen, la demora se estimaba a partir del
  tipo de producto del rubro legado. En rafi la estimación debe ser **por categoría de producto
  configurable** (RN-CAT-1/2, RF-PED-006); el transporte (`metadata.demora`) se conserva, pero su
  cálculo no debe cablear ningún producto ni etapa de un rubro específico.
- **Etapas de preparación fijas → pipeline configurable.** El filtrado por "terminal de cocina/horno"
  del origen está atado a etapas fijas. rafi debe expresar las estaciones como **vistas filtradas
  sobre un pipeline de etapas configurable** (RN-EST-x), de modo que un negocio gastronómico cualquiera
  defina sus propias etapas y estaciones.
- **Recuperación de estado ante reconexión.** Conviene auditar si el origen reconstruye correctamente
  la vista tras una caída; de no hacerlo, es **deuda técnica**: rafi debe garantizar resincronización
  completa (RN-7) para evitar operar sobre vistas obsoletas.
- **Validación de token/rol en el servidor.** Verificar que el difusor legado valide token y permisos
  **antes** de difundir (no sólo al conectar). rafi debe validar por evento (RN-5) para impedir que un
  token caducado o un rol sin permiso provoque difusiones espurias.

---

> **Referencias cruzadas:** RF-PED-001 (Creación de pedido) · RF-PED-002 (Estados del pedido) ·
> RF-PED-006 (Estimación de demora) · RF-INT-001 (Protocolo de mensajería, Sección 8) ·
> RF-USR-001 (Sesión y token).
> **Reglas transversales:** RN-SES-x, RN-ROL-x, RN-EST-x, RN-CAT-x, RN-INT-x, RN-FAC-x —
> ver `referencia/reglas-de-negocio-transversales.md`.
