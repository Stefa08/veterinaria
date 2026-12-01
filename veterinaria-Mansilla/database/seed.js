// Carga datos de prueba. Ejecutar DESPUÉS de schema.sql:  npm run seed
// Los usuarios se crean desde Node para guardar la contraseña hasheada con bcrypt.
require('dotenv').config();
const bcrypt = require('bcrypt');
const pool = require('../src/db');

async function main() {
  const usuarios = [
    ['Administrador', 'admin@veterinaria.com', 'Admin123'],
    ['Recepción', 'recepcion@veterinaria.com', 'Recep123'],
  ];
  for (const [nombre, email, pass] of usuarios) {
    const hash = await bcrypt.hash(pass, 10);
    await pool.execute(
      'INSERT IGNORE INTO usuarios (nombre, email, password_hash) VALUES (?, ?, ?)',
      [nombre, email, hash]
    );
  }

  await pool.query(`INSERT IGNORE INTO especies (id, nombre) VALUES
    (1,'Perro'),(2,'Gato'),(3,'Ave'),(4,'Conejo')`);

  await pool.query(`INSERT IGNORE INTO duenios (id, nombre, email, telefono) VALUES
    (1,'Lucía Fernández','lucia@mail.com','2477-111111'),
    (2,'Martín Gómez','martin@mail.com','2477-222222')`);

  await pool.query(`INSERT IGNORE INTO veterinarios (id, nombre, matricula, especialidad) VALUES
    (1,'Dra. Carolina Ruiz','MP-1001','Clínica general'),
    (2,'Dr. Pablo Sosa','MP-1002','Cirugía')`);

  await pool.query(`INSERT IGNORE INTO mascotas (id, nombre, raza, anio_nacimiento, especie_id, duenio_id) VALUES
    (1,'Firulais','Labrador',2019,1,1),
    (2,'Michi','Siamés',2021,2,1),
    (3,'Kiwi','Canario',2023,3,2)`);

  await pool.query(`INSERT IGNORE INTO turnos (id, mascota_id, veterinario_id, fecha_hora, motivo, estado) VALUES
    (1,1,1,'2030-03-12 10:00:00','Vacunación anual','pendiente'),
    (2,2,2,'2030-03-12 11:30:00','Control post-operatorio','pendiente')`);

  console.log('Datos de prueba cargados.');
  console.log('Usuarios: admin@veterinaria.com / Admin123  |  recepcion@veterinaria.com / Recep123');
  await pool.end();
}

main().catch((e) => {
  console.error('Error en el seed:', e.message);
  process.exit(1);
});
