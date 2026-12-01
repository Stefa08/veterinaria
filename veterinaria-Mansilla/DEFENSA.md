# Resumen para la defensa oral

## 1. Presentación (30 segundos)

> «Desarrollé un sistema de gestión para una veterinaria. El personal inicia sesión y puede administrar dueños, mascotas, veterinarios y especies, y agendar turnos evitando que un veterinario tenga dos turnos a la misma hora. Usa Node.js con Express en el servidor, MySQL como base de datos y HTML, CSS y JavaScript en el cliente, que consume una API REST con `fetch`.»

## 2. Arquitectura

```
Navegador (HTML/CSS/JS)  ──fetch (JSON)──▶  API REST Express  ──SQL parametrizado──▶  MySQL
        ▲                                        │
        └──────── cookie de sesión ◀─────────────┘
```

- **Cliente (`public/`)**: una sola página con dos vistas (login y app). Las pantallas de cada entidad se generan desde un objeto de configuración (`ENTIDADES`): columnas, campos y tipo de cada campo. Así no se repite código.
- **Servidor (`src/`)**: `app.js` define las entidades y monta las rutas; `routes/crud.js` genera los endpoints; `middleware/auth.js` protege; `utils.js` valida.
- **Base de datos (`database/`)**: `schema.sql` crea las tablas; `seed.js` carga datos de prueba.

## 3. Base de datos (requisito 1)

6 tablas: `usuarios`, `especies`, `duenios`, `veterinarios`, `mascotas`, `turnos`.

- **Mascotas → especie y dueño**: relación 1 a N (un dueño tiene varias mascotas).
- **Turnos**: tabla que une mascotas con veterinarios (una mascota tiene muchos turnos y un veterinario atiende muchos turnos).
- `usuarios` es la tabla de autenticación del personal; las otras 5 están todas relacionadas entre sí.
- Claves foráneas con `ON DELETE RESTRICT`: protegen la integridad (no se borra una especie con mascotas). La API traduce ese error de MySQL a **409**.
- `UNIQUE` en emails, matrícula y nombre de especie. Además `UNIQUE (veterinario_id, fecha_hora)` en turnos: **la propia base impide la doble reserva**, aunque dos recepcionistas guarden a la vez.
- `ENUM` en el estado del turno (pendiente / atendido / cancelado).

## 4. Login seguro (requisito 2)

- **Registro**: valida los datos y guarda `bcrypt.hash(password, 10)`. La contraseña **nunca** se guarda en texto plano.
- **Login**: busca por email y usa `bcrypt.compare`. Si falla, el mensaje es el mismo exista o no el email (no se filtra qué usuarios existen).
- **Sesión**: `express-session` con cookie `httpOnly` (el JS del navegador no puede leerla) y `sameSite: lax`. Se regenera la sesión al loguearse (evita *session fixation*).
- **Protección**: el middleware `requireAuth` se aplica a todas las rutas de datos; sin sesión devuelve **401**.
- El `.env` con las credenciales no se sube a GitHub.

## 5. CRUDs (requisito 3)

Cinco entidades completas (alta, baja, modificación, listado y detalle): **especies, dueños, veterinarios, mascotas y turnos** (se pedían 3).

Implementé una **fábrica de CRUDs** (`routes/crud.js`): recibe la tabla, los campos y las reglas de validación, y devuelve las 5 rutas REST. Evita repetir el mismo código cinco veces y garantiza que todas se comporten igual. Para mascotas y turnos, el listado hace `JOIN` y devuelve también los nombres (especie, dueño, mascota, veterinario).

## 6. API REST (requisito 4)

- **Consultas parametrizadas** (`?` con `pool.execute`): los valores viajan separados del SQL, lo que previene **SQL Injection**.
- **Validación** en el servidor (`validar()`): campos obligatorios, tipos, longitudes, email, ids enteros positivos, valores permitidos del estado y fechas reales (rechaza «2030-02-30» o «25:99»). El cliente también valida, pero **el servidor nunca confía en el cliente**.
- **Códigos HTTP**: 200 OK · 201 creado · 400 datos inválidos · 401 sin sesión · 404 no existe · 409 conflicto · 500 error interno (el detalle se registra en el servidor pero no se muestra al usuario).
- Manejo de JSON mal formado (400) y de rutas inexistentes (404).

**Punto fuerte a mencionar — errores de MySQL traducidos a HTTP**: `ER_DUP_ENTRY` → 409 (email repetido o **turno ocupado**), `ER_NO_REFERENCED_ROW_2` → 400 (mascota o especie que no existe), `ER_ROW_IS_REFERENCED_2` → 409 (borrar algo con dependencias). Las reglas de negocio quedan garantizadas por la base, no solo por el código.

## 7. Interfaz (requisito 5)

- Todo el intercambio con el servidor usa `fetch` con JSON y un único *wrapper* `api()`.
- Los `<select>` de mascotas y turnos se llenan con datos de la API (tablas relacionadas); el turno usa un selector de fecha y hora.
- Mensajes claros de éxito y error (los errores del servidor se muestran al usuario), confirmación antes de eliminar, estados con colores, formulario en modal, diseño adaptable a celular.
- Si la sesión expira (401), la app vuelve sola al login.
- **Seguridad en el cliente**: todo texto que viene de la base se escapa (`esc()`) antes de insertarlo en el HTML → previene **XSS**.

## 8. Pruebas con Postman (requisito 6)

Colección con **76 requests** y tests automáticos, ordenada para correrse con el Runner:

1. Sin sesión → 401 en rutas protegidas.
2. Registro y login (OK, datos inválidos, clave incorrecta, email duplicado).
3. Cada CRUD: crear, listar, obtener, modificar y casos de error (datos inválidos 400, id inexistente 404, id inválido 400, duplicado 409).
4. Turnos: mismo veterinario y hora (409), estado inválido (400), mascota inexistente (400).
5. Bajas en orden de dependencias, con intentos que dan 409.
6. Logout y comprobación de que ya no hay acceso.

## 9. Preguntas probables y cómo responderlas

| Pregunta | Respuesta corta |
|---|---|
| ¿Por qué bcrypt y no SHA-256/MD5? | bcrypt es lento a propósito y trae *salt* propio, lo que dificulta ataques de fuerza bruta y tablas precomputadas. SHA/MD5 son rápidos, no sirven para contraseñas. |
| ¿Cómo evitás SQL Injection? | Con consultas parametrizadas (`?`). Además valido los ids antes de usarlos. |
| ¿Qué es una clave foránea y para qué sirve? | Una columna que referencia la PK de otra tabla; garantiza integridad referencial (no hay mascotas con un dueño inexistente). |
| ¿Cómo evitás que dos turnos coincidan? | Con una restricción `UNIQUE (veterinario_id, fecha_hora)`. Si dos personas reservan a la vez, MySQL deja pasar uno solo y la API responde 409 al otro. |
| ¿Sesión o JWT? | Elegí sesiones con cookie `httpOnly`: son simples, seguras para una app web con su propio frontend y se pueden invalidar en el servidor. JWT conviene más con múltiples servicios o apps móviles. |
| ¿Por qué 401 y no 403? | 401: no está autenticado. 403 sería: autenticado pero sin permisos (no hay roles en este sistema). |
| ¿Por qué 409 si el enunciado menciona otros códigos? | Es el código correcto para conflictos (duplicado, turno ocupado o dependencias); los pedidos (200, 201, 400, 401, 404, 500) están todos cubiertos. |
| ¿Qué mejorarías? | Roles (administrador / recepción), registrar qué usuario cargó cada turno, historia clínica por mascota, filtros por fecha y veterinario, paginación, tests automatizados en Node, HTTPS + `cookie.secure` en producción, *rate limiting* en el login y un store de sesiones persistente (hoy es en memoria). |

## 10. Demo sugerida (3 minutos)

1. Mostrar el diagrama de tablas y `schema.sql`.
2. Intentar abrir `/api/mascotas` sin sesión → 401.
3. Iniciar sesión en la web con `admin@veterinaria.com`.
4. Crear un dueño y una mascota (se elige especie y dueño desde listas).
5. Agendar un turno; intentar agendar otro al mismo veterinario a la misma hora → mensaje de error.
6. Cambiar el estado del turno a «atendido» (cambia de color).
7. Intentar borrar una especie con mascotas → error 409.
8. Correr la colección de Postman completa y mostrar que todos los tests pasan.
