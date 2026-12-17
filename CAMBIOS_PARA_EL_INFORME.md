# Cambios del prototipo que faltan en el informe

Lista viva: cada vez que cambiemos algo en el prototipo se agrega aquí.
Estado: **Pendiente** = el informe todavía no lo dice. Marca como **Hecho** cuando lo pases al informe.

> Los textos sugeridos son borradores. Revísalos y ajústalos con tus palabras.
> Donde el informe no define una regla (por ejemplo cuánto tiempo se guarda el historial), hay que **decidirla en el equipo**; aquí no se inventa.

---

## 1. Administrador ve quién reservó (solo lectura) — Pendiente
- **Qué cambió:** nueva pantalla «Reservas» en el menú del administrador. Lista las reservas con fecha, horario, espacio, nombre y teléfono de quien reservó, departamento y estado. Filtra por fechas, espacio y estado. En «Daños» ahora también aparece el nombre y el teléfono.
- **Qué NO puede hacer:** cancelar reservas. Para liberar un espacio sigue usando un bloqueo con aviso. El RUT no se muestra.
- **Dónde actualizar:**
  - Roles y privilegios (3.5.5): el administrador «consulta quién reservó para atender reclamos y daños; no cancela reservas».
  - Historias de usuario / requerimientos (3.4): agregar una HU nueva (por ejemplo «Como administrador quiero consultar las reservas para atender reclamos y daños»).
  - Mockups (Anexo A) y mapa del sitio: agregar la pantalla nueva.
  - Datos personales: justificar que es parte de su función (el informe dice que no debe usar datos personales fuera de ella).
- **Frase sugerida:** «El administrador puede consultar, en modo de solo lectura, quién reservó cada espacio, con su nombre, teléfono y departamento, para atender reclamos y daños. No puede cancelar reservas ni ver el RUT; cada consulta queda registrada en la auditoría.»
- **Decisión pendiente del equipo:** que el residente vea que el administrador puede consultar sus datos (aviso de privacidad / Ley 21.719).

## 2. Cada consulta del administrador queda en la auditoría — Pendiente
- **Qué cambió:** al abrir la lista de reservas se registra «Consultó quién reservó los espacios», con el período consultado.
- **Dónde:** auditoría / seguridad (3.5.4 y 3.5.6) y RNF de trazabilidad.

## 3. Historial de reservas para el residente — Pendiente
- **Qué cambió:** «Mis reservas» se separa en **Próximas** e **Historial** (usadas, canceladas e inasistencias, de la más nueva a la más antigua). Se quitó el límite de 14 días.
- **Por qué:** el informe dice que cada residente ve su historial, pero no define cuánto tiempo se guarda.
- **Dónde:** requerimiento funcional de historial, HU de «Mis reservas».
- **Decisión pendiente del equipo:** **por cuánto tiempo se guarda el historial** (el informe solo dice que se anonimiza al desactivar la cuenta).

## 4. Seguridad de ingreso simulada — Pendiente
- **Qué cambió:**
  - 5 intentos fallidos bloquean la cuenta 15 minutos y se envía un correo.
  - El administrador debe ingresar un código de verificación (doble factor).
  - La sesión se cierra tras 30 minutos sin actividad.
  - Contraseñas de menos de 12 caracteres se rechazan (registro y cambio de contraseña).
  - Cambiar la contraseña exige la actual.
- **Dónde:** políticas de autenticación, sesión y autorización (3.5.6); pruebas de seguridad (3.8.5): indicar que estas reglas **se probaron en el prototipo**.
- **Aclarar en el informe (límite del prototipo):** el prototipo simula estas reglas con datos en memoria. El código del doble factor es fijo y no hay cifrado real de contraseñas (Argon2) ni HTTPS; eso corresponde a la versión real.

## 5. Correos simulados — Pendiente
- **Qué cambió:** nueva pantalla «Correos» (todos los roles) que muestra los correos que el sistema enviaría: confirmación de reserva, recordatorio 24 horas antes, cancelación, aviso de lista de espera, validación o rechazo de cuenta, bloqueo de cuenta, bloqueo de espacio.
- **Regla probada:** no se envía recordatorio si se reservó con menos de 24 horas de anticipación.
- **Dónde:** requerimientos de notificaciones (RF), flujo de reserva (Anexo C), pruebas.
- **Aclarar:** en el prototipo los correos no salen a internet; se muestran en pantalla.

## 6. Tareas automáticas simuladas — Pendiente
- **Qué cambió:** al pasar la hora de una reserva sin entrega registrada, se marca como **inasistencia**. Los turnos de la lista de espera vencen a las 2 horas y avisan al siguiente.
- **Dónde:** reglas de negocio (inasistencias, lista de espera) y pruebas.
- **Aclarar:** en producción lo haría una tarea programada del servidor.

## 7. Departamento solo para residentes — Pendiente
- **Qué cambió:** administrador, conserje y comité ya no tienen departamento ni lo muestran en «Mis datos».
- **Dónde:** modelo de datos y diccionario de datos (Anexo B). El informe ya lo dice; verificar que los mockups y datos de ejemplo coincidan.

## 8. Auditoría legible — Pendiente
- **Qué cambió:** la auditoría muestra frases como «Cambió las reglas de uso de un espacio» en lugar de código. Columnas: Fecha y hora, Quién, Qué hizo, Detalle.
- **Dónde:** pantalla de auditoría (mockups) y RNF de usabilidad (que alguien sin conocimientos técnicos entienda el registro).

## 9. Fotos de ejemplo — Pendiente
- **Qué cambió:** los 5 espacios y el daño de muestra tienen imágenes ilustradas.
- **Dónde:** capturas del prototipo y datos de prueba. Son ilustraciones, no fotos reales.

## 10. Cuentas de prueba en la pantalla de ingreso — Pendiente
- **Qué cambió:** la pantalla de ingreso muestra las cuentas de prueba (residente, conserje, comité, administrador) con su contraseña.
- **Dónde:** plan de pruebas (datos de prueba) y manual de ejecución. **Aclarar** que esta caja existe solo en el prototipo y se elimina en la versión real.

---

## Diferencias que el informe debería reconocer (límites del prototipo)
- Datos en memoria: se reinician al recargar la página.
- No hay base de datos real (PostgreSQL con restricción de exclusión), correos reales, copias de seguridad, HTTPS ni cifrado Argon2.
- Los reportes y el despliegue en la nube se describen en el informe, pero el prototipo corre localmente.

## Pendientes de decisión del equipo
1. Tiempo de conservación del historial de reservas.
2. Si se informa al residente que el administrador puede consultar quién reservó.
3. Cómo se presentan los límites del prototipo (sección de alcance y restricciones, 3.1.3).
