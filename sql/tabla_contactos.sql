CREATE DATABASE IF NOT EXISTS agendas
CHARACTER SET utf8mb4
COLLATE utf8mb4_unicode_ci;

USE agendas;

CREATE TABLE IF NOT EXISTS usuarios_agenda (
    id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    correo VARCHAR(150) NOT NULL UNIQUE,
    password_hash VARCHAR(255) NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS contactos (
    id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    usuario_id INT UNSIGNED NOT NULL,
    nombre VARCHAR(120) NOT NULL,
    apellido VARCHAR(120) NOT NULL DEFAULT '',
    etiqueta VARCHAR(60) NOT NULL DEFAULT '',
    correo VARCHAR(150) NOT NULL DEFAULT '',
    codigo_pais VARCHAR(10) NOT NULL DEFAULT '+502',
    telefono VARCHAR(25) NOT NULL,
    es_frecuente TINYINT(1) NOT NULL DEFAULT 0,
    correos_extra_json TEXT NULL,
    telefonos_extra_json TEXT NULL,
    eliminado_en DATETIME NULL DEFAULT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    KEY idx_usuario_nombre (usuario_id, nombre),
    KEY idx_usuario_correo (usuario_id, correo),
    KEY idx_usuario_frecuente (usuario_id, es_frecuente),
    KEY idx_usuario_eliminado (usuario_id, eliminado_en),
    CONSTRAINT fk_contactos_usuario_agenda FOREIGN KEY (usuario_id) REFERENCES usuarios_agenda(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Si ya tenias la tabla contactos creada, no necesitas ejecutar ALTER manualmente:
-- api/contactos.php detecta y agrega automaticamente las columnas faltantes.
