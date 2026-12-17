# EspacioComún – Prototipo

Prototipo navegable de **EspacioComún**, la aplicación para reservar los espacios comunes de un condominio (quinchos, cancha, sala multiuso y piscina). Proyecto Integrado, sección TIHV43.

Es el mismo frontend de la aplicación completa (Angular, PWA), pero **sin backend ni base de datos**: la API está simulada dentro del navegador. Así se puede mostrar el diseño y el flujo de cada rol sin instalar Docker ni PostgreSQL.

## Cómo iniciarlo

**Requisito:** tener [Node.js](https://nodejs.org/) instalado (versión LTS reciente; se probó con Node 24) y un navegador como Chrome.

### En Windows (lo más fácil)

1. Descarga o clona el repositorio.
2. Haz doble clic en **`Iniciar_prototipo.bat`**.
3. La primera vez instala las dependencias (puede tardar unos minutos). Luego abre el navegador en http://localhost:4300.
4. Para cerrarlo, cierra la ventana negra que quedó abierta.

### Desde la terminal

```bash
git clone https://github.com/EdgarOjeda22/EspacioComun-Prototipo..git
cd EspacioComun-Prototipo
npm ci
npx ng serve --port 4300
```

Cuando termine de compilar, abre http://localhost:4300 en el navegador.

> El nombre del repositorio termina en un punto (`EspacioComun-Prototipo.`). El repositorio es privado: hay que haber iniciado sesión en GitHub.

### Si algo no funciona

- **El puerto 4300 está ocupado:** cierra la ventana anterior del prototipo o usa otro puerto, por ejemplo `npx ng serve --port 4301`.
- **Se cierra o va lento:** el equipo necesita memoria libre para compilar. Cierra otros programas y pestañas.
- **Quedó una versión antigua en pantalla:** recarga con `Ctrl + F5`.

## Cuentas de prueba

Todas las cuentas usan la contraseña **`Espacio2026Demo`**. Estas cuentas también aparecen en la pantalla de ingreso.

| Rol | Correo | Pantalla de inicio |
|---|---|---|
| Residente | `residente@espaciocomun.test` (María González, Torre B 1203) | Espacios |
| Residente | `residente2@espaciocomun.test` (Luis Muñoz, Torre A 405) | Espacios |
| Conserje | `conserje@espaciocomun.test` | Agenda del día |
| Administrador | `admin@espaciocomun.test` | Validar residentes |
| Comité | `comite@espaciocomun.test` | Reportes |

- **El administrador además pide un código de verificación (doble factor):** escribe `123456`.
- **Cinco intentos fallidos bloquean la cuenta 15 minutos.** Si te pasa, recarga la página (F5) y se desbloquea.
- La sesión se cierra tras **30 minutos sin actividad**.
- Las cuentas de Ana, Jorge y Camila están **pendientes**: no pueden ingresar hasta que el administrador las apruebe en *Validar residentes*. También se puede crear una cuenta desde *Solicitar cuenta* (la contraseña debe tener al menos 12 caracteres).

## Qué se puede probar

- **Residente:** ver el catálogo y el calendario (día y semana), reservar un bloque, anotarse en la lista de espera, cancelar dentro del plazo, ver **Próximas** e **Historial** en *Mis reservas*, y editar sus datos.
- **Conserje:** agenda del día, registrar entrega, devolución y daños (con foto), y crear reservas presenciales.
- **Administrador:** validar o rechazar cuentas, configurar reglas y espacios, crear bloqueos, consultar **quién reservó** (pantalla *Reservas*, solo lectura), revisar daños y la auditoría. No puede cancelar reservas: para liberar un espacio usa un bloqueo, que avisa a los residentes.
- **Comité:** reportes de uso, cancelaciones e inasistencias, con exportación a CSV.
- **Todos los roles:** la pantalla **Correos** muestra los correos que el sistema enviaría (confirmación, recordatorio 24 horas antes, cancelación, lista de espera, validación de cuenta, bloqueos).

### Recorrido sugerido para una demostración

1. Ingresa como **residente**, reserva un bloque y revisa *Mis reservas* y *Correos*.
2. Ingresa como **conserje** y registra la entrega y devolución de una reserva, con un daño.
3. Ingresa como **administrador** (con el código `123456`): revisa *Reservas*, *Daños* y *Auditoría*, y aprueba una cuenta pendiente.
4. Ingresa como **comité** y revisa *Reportes*.

## Cómo funciona la simulación

- La API se responde desde `src/app/nucleo/simulacion.ts`, mediante un interceptor HTTP que atiende todas las llamadas a `/api` con datos en memoria.
- Los datos de ejemplo (usuarios, espacios, reglas y 60 días de historial) son siempre los mismos.
- **Al recargar la página (F5) los datos se reinician.** Para no perder lo que hiciste, navega con el menú y no recargues.
- **Las reglas de seguridad se simulan:** bloqueo por intentos, doble factor del administrador, cierre de sesión por inactividad, contraseña mínima de 12 caracteres, recordatorios, inasistencias automáticas y vencimiento de la lista de espera.
- **Los correos no salen a internet:** se muestran en la pantalla *Correos*.
- **Lo que no está en el prototipo:** base de datos real (PostgreSQL), cifrado de contraseñas (Argon2), HTTPS, envío real de correos y copias de seguridad. Eso pertenece al backend de la aplicación completa.
- Las fotos de los espacios y del daño son ilustraciones incluidas en `public/fotos/`.

## Estructura

- `src/app/paginas/`: pantallas de la aplicación.
- `src/app/nucleo/`: servicios, modelos, utilidades y el simulador de la API (`simulacion.ts`).
- `src/app/app.config.ts`: configuración, donde se registra el interceptor de simulación.
- `public/fotos/`: imágenes de ejemplo.
- `CAMBIOS_PARA_EL_INFORME.md`: lista de cambios del prototipo que faltan en el informe.
