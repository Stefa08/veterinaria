# 🐾 Sistema de Veterinaria

Sistema web para gestionar una veterinaria: dueños, mascotas, veterinarios y turnos.
Proyecto final de Programación Web Dinámica.

- **Servidor:** Node.js + Express
- **Base de datos:** MySQL (6 tablas relacionadas con PK y FK)
- **Cliente:** HTML, CSS y JavaScript puro (consume la API con `fetch`)
- **Seguridad:** login con sesiones, contraseñas con hash **bcrypt**, consultas parametrizadas

## Requisitos

- Node.js 18 o superior
- MySQL 8 (o MariaDB 10.5+) en ejecución
- Postman (para probar la API)

## Instalación y ejecución

```bash
# 1. Clonar e instalar dependencias
git clone <url-del-repositorio>
cd veterinaria
npm install

# 2. Crear el archivo de variables de entorno
cp .env.example .env
#    Editar .env con tu usuario/contraseña de MySQL y un SESSION_SECRET propio

# 3. Crear la base de datos y las tablas
mysql -u root -p < database/schema.sql

# 4. Cargar datos de prueba (usuarios con contraseña hasheada, mascotas, turnos, etc.)
npm run seed

# 5. Iniciar el servidor
npm start
```

Abrir **http://localhost:3000** en el navegador.

> El archivo `.env` está en `.gitignore`: nunca se sube al repositorio.
> También se puede crear un usuario desde la pantalla «Registrarse».

## Usuarios de prueba

| Email                      | Contraseña |
|----------------------------|------------|
| admin@veterinaria.com      | Admin123   |
| recepcion@veterinaria.com  | Recep123   |

## Modelo de datos

```
especies ──< mascotas >── duenios
                │
             turnos >── veterinarios

usuarios (autenticación)
```

| Tabla          | Descripción                          | Claves foráneas                  |
|----------------|--------------------------------------|----------------------------------|
| `usuarios`     | Personal que inicia sesión (bcrypt)  | —                                |
| `especies`     | Perro, gato, ave...                  | —                                |
| `duenios`      | Dueños de las mascotas               | —                                |
| `veterinarios` | Profesionales (con matrícula única)  | —                                |
| `mascotas`     | Pacientes                            | `especie_id`, `duenio_id`        |
| `turnos`       | Cita de una mascota con un veterinario | `mascota_id`, `veterinario_id` |

- Todas las FK usan `ON DELETE RESTRICT`: no se puede borrar una especie con mascotas, ni un veterinario con turnos.
- `UNIQUE (veterinario_id, fecha_hora)` en `turnos`: un veterinario no puede tener dos turnos a la misma hora.

## API REST

Todas las rutas `/api/*` (salvo registro y login) requieren sesión iniciada; sin sesión responden **401**.

### Autenticación

| Método | Ruta                 | Descripción            | Códigos             |
|--------|----------------------|------------------------|---------------------|
| POST   | `/api/auth/register` | Registrar usuario      | 201, 400, 409       |
| POST   | `/api/auth/login`    | Iniciar sesión         | 200, 400, 401       |
| POST   | `/api/auth/logout`   | Cerrar sesión          | 200                 |
| GET    | `/api/auth/me`       | Usuario de la sesión   | 200, 401            |

### CRUDs: `especies`, `duenios`, `veterinarios`, `mascotas`, `turnos`

| Método | Ruta                 | Descripción   | Códigos                  |
|--------|----------------------|---------------|--------------------------|
| GET    | `/api/<entidad>`     | Listado       | 200, 401                 |
| GET    | `/api/<entidad>/:id` | Detalle       | 200, 400, 401, 404       |
| POST   | `/api/<entidad>`     | Alta          | 201, 400, 401, 409       |
| PUT    | `/api/<entidad>/:id` | Modificación  | 200, 400, 401, 404, 409  |
| DELETE | `/api/<entidad>/:id` | Baja          | 200, 400, 401, 404, 409  |

Ejemplo de alta de un turno:

```json
POST /api/turnos
{ "mascota_id": 1, "veterinario_id": 1, "fecha_hora": "2030-05-10 10:00", "motivo": "Vacunación", "estado": "pendiente" }
```

Códigos de error: **400** datos inválidos · **401** sin sesión / credenciales incorrectas · **404** id inexistente · **409** conflicto (valor único repetido, turno ocupado o registro con dependencias) · **500** error interno.

## Pruebas con Postman

1. Importar `postman/Veterinaria_API.postman_collection.json`.
2. Con el servidor corriendo y el seed cargado, abrir **Collection Runner** y ejecutar la colección **completa y en orden**.
3. La variable `baseUrl` vale `http://localhost:3000`.

Incluye tests automáticos y cubre: login OK/erróneo, rutas sin sesión (401), datos inválidos (400), ids inexistentes (404), duplicados y turno ocupado (409) y bajas con dependencias (409). Postman conserva la cookie de sesión automáticamente.

## Estructura del proyecto

```
veterinaria/
├── database/        schema.sql (tablas) y seed.js (datos de prueba)
├── postman/         colección exportada
├── public/          interfaz web (HTML, CSS, JS)
├── src/
│   ├── app.js       servidor, sesión y definición de las 5 entidades
│   ├── db.js        pool de conexiones MySQL
│   ├── utils.js     validación y traducción de errores de MySQL a HTTP
│   ├── middleware/  auth.js (protección de rutas)
│   └── routes/      auth.js y crud.js (fábrica de CRUDs)
├── .env.example
└── README.md
```
