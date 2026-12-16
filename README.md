# EspacioComún – Prototipo

Prototipo navegable de **EspacioComún**, la aplicación para reservar los espacios comunes de un condominio (quinchos, cancha, sala multiuso y piscina). Proyecto Integrado, sección TIHV43.

Es el mismo frontend de la aplicación completa (Angular, PWA), pero **sin backend ni base de datos**: la API está simulada dentro del navegador. Así se puede mostrar el diseño y el flujo de cada rol sin instalar Docker ni PostgreSQL.

## Cómo iniciarlo

Requisito: tener [Node.js](https://nodejs.org/) instalado.

**En Windows:** doble clic en `Iniciar_prototipo.bat`. Instala las dependencias la primera vez y abre http://localhost:4300.

**Desde la terminal:**

```bash
npm ci
npx ng serve --port 4300
```

Luego abre http://localhost:4300.

## Cuentas de demostración

Se puede usar **cualquier contraseña que no esté vacía**.

| Rol | Correo | Pantalla de inicio |
|---|---|---|
| Residente | `residente@espaciocomun.test` (María González, Torre B 1203) | Espacios |
| Residente | `residente2@espaciocomun.test` (Luis Muñoz) | Espacios |
| Conserje | `conserje@espaciocomun.test` | Agenda del día |
| Administrador | `admin@espaciocomun.test` | Validar residentes |
| Comité | `comite@espaciocomun.test` | Reportes |

Las cuentas de Ana, Jorge y Camila están **pendientes**: no pueden ingresar hasta que el administrador las apruebe en *Validar residentes*. También se puede crear una cuenta nueva desde *Solicitar cuenta*.

## Qué se puede probar

- **Residente:** ver el catálogo y el calendario (día y semana), reservar un bloque, anotarse en la lista de espera, cancelar dentro del plazo y editar sus datos.
- **Conserje:** agenda del día, registrar entrega, devolución y daños, y crear reservas presenciales.
- **Administrador:** validar o rechazar cuentas, configurar reglas y espacios, crear bloqueos, revisar daños y auditoría.
- **Comité:** reportes de uso, cancelaciones e inasistencias, con exportación a CSV.

## Cómo funciona la simulación

- La API se responde desde `src/app/nucleo/simulacion.ts`, mediante un interceptor HTTP que atiende todas las llamadas a `/api` con datos en memoria.
- Los datos de ejemplo (usuarios, espacios, reglas y 60 días de historial) son siempre los mismos.
- **Al recargar la página (F5) los datos se reinician.**
- No se envían correos y no se valida la contraseña. La seguridad real (HTTPS, hash Argon2, bloqueo por intentos, doble factor) pertenece al backend de la aplicación completa y no está en este prototipo.

## Estructura

- `src/app/paginas/`: pantallas de la aplicación.
- `src/app/nucleo/`: servicios, modelos, utilidades y el simulador de la API (`simulacion.ts`).
- `src/app/app.config.ts`: configuración, donde se registra el interceptor de simulación.
