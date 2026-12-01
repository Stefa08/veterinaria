-- =====================================================
-- Sistema de Veterinaria - Esquema de base de datos
-- Ejecutar: mysql -u root -p < database/schema.sql
-- =====================================================
DROP DATABASE IF EXISTS veterinaria;
CREATE DATABASE veterinaria CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE veterinaria;

-- 1) Usuarios del sistema (personal que inicia sesión)
CREATE TABLE usuarios (
  id            INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  nombre        VARCHAR(80)  NOT NULL,
  email         VARCHAR(120) NOT NULL UNIQUE,
  password_hash VARCHAR(100) NOT NULL,          -- hash bcrypt, nunca texto plano
  creado_en     TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;

-- 2) Especies (perro, gato, ave...)
CREATE TABLE especies (
  id     INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  nombre VARCHAR(60) NOT NULL UNIQUE
) ENGINE=InnoDB;

-- 3) Dueños de las mascotas
CREATE TABLE duenios (
  id       INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  nombre   VARCHAR(100) NOT NULL,
  email    VARCHAR(120) NOT NULL UNIQUE,
  telefono VARCHAR(30)  NULL
) ENGINE=InnoDB;

-- 4) Mascotas (N mascotas -> 1 especie, N mascotas -> 1 dueño)
CREATE TABLE mascotas (
  id                INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  nombre            VARCHAR(80) NOT NULL,
  raza              VARCHAR(80) NULL,
  anio_nacimiento   SMALLINT    NULL,
  especie_id        INT UNSIGNED NOT NULL,
  duenio_id         INT UNSIGNED NOT NULL,
  CONSTRAINT fk_mascotas_especie FOREIGN KEY (especie_id) REFERENCES especies(id) ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT fk_mascotas_duenio  FOREIGN KEY (duenio_id)  REFERENCES duenios(id)  ON DELETE RESTRICT ON UPDATE CASCADE
) ENGINE=InnoDB;

-- 5) Veterinarios
CREATE TABLE veterinarios (
  id           INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  nombre       VARCHAR(100) NOT NULL,
  matricula    VARCHAR(20)  NOT NULL UNIQUE,
  especialidad VARCHAR(80)  NULL
) ENGINE=InnoDB;

-- 6) Turnos (une mascotas con veterinarios en una fecha y hora)
CREATE TABLE turnos (
  id             INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  mascota_id     INT UNSIGNED NOT NULL,
  veterinario_id INT UNSIGNED NOT NULL,
  fecha_hora     DATETIME     NOT NULL,
  motivo         VARCHAR(200) NOT NULL,
  estado         ENUM('pendiente','atendido','cancelado') NOT NULL DEFAULT 'pendiente',
  CONSTRAINT fk_turnos_mascota     FOREIGN KEY (mascota_id)     REFERENCES mascotas(id)     ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT fk_turnos_veterinario FOREIGN KEY (veterinario_id) REFERENCES veterinarios(id) ON DELETE RESTRICT ON UPDATE CASCADE,
  -- Un veterinario no puede tener dos turnos a la misma hora
  CONSTRAINT uq_turno_vet_hora UNIQUE (veterinario_id, fecha_hora)
) ENGINE=InnoDB;
