<?php

header("Content-Type: application/json; charset=utf-8");
session_start();
require_once __DIR__ . "/../conexion.php";

$conn->set_charset("utf8mb4");

function respuesta($ok, $mensaje = "", $data = [], $codigo = 200)
{
    http_response_code($codigo);
    echo json_encode([
        "ok" => $ok,
        "mensaje" => $mensaje,
        "data" => $data
    ], JSON_UNESCAPED_UNICODE);

    global $conn;
    if ($conn instanceof mysqli) {
        $conn->close();
    }
    exit;
}

function texto_longitud($valor)
{
    $texto = (string) $valor;
    if (function_exists("mb_strlen")) {
        return mb_strlen($texto, "UTF-8");
    }

    return strlen($texto);
}

function texto_limpio($valor, $maximo, $campo, $obligatorio = false)
{
    $texto = trim((string) $valor);

    if ($obligatorio && $texto === "") {
        respuesta(false, "El campo {$campo} es obligatorio.", [], 400);
    }

    if (texto_longitud($texto) > $maximo) {
        respuesta(false, "El campo {$campo} supera el limite de {$maximo} caracteres.", [], 400);
    }

    return $texto;
}

function columna_existe(mysqli $conn, $tabla, $columna)
{
    $tablaSeguro = $conn->real_escape_string($tabla);
    $columnaSegura = $conn->real_escape_string($columna);

    $sql = "SHOW COLUMNS FROM `{$tablaSeguro}` LIKE '{$columnaSegura}'";
    $resultado = $conn->query($sql);

    if ($resultado === false) {
        return false;
    }

    $existe = $resultado->num_rows > 0;
    $resultado->close();

    return $existe;
}

function asegurar_esquema_contactos(mysqli $conn)
{
    $cambios = [];

    if (!columna_existe($conn, "contactos", "apellido")) {
        $cambios[] = "ADD COLUMN apellido VARCHAR(120) NOT NULL DEFAULT '' AFTER nombre";
    }

    if (!columna_existe($conn, "contactos", "etiqueta")) {
        $cambios[] = "ADD COLUMN etiqueta VARCHAR(60) NOT NULL DEFAULT '' AFTER apellido";
    }

    if (!columna_existe($conn, "contactos", "correo")) {
        $cambios[] = "ADD COLUMN correo VARCHAR(150) NOT NULL DEFAULT '' AFTER etiqueta";
    }

    if (!columna_existe($conn, "contactos", "codigo_pais")) {
        $cambios[] = "ADD COLUMN codigo_pais VARCHAR(10) NOT NULL DEFAULT '+502' AFTER correo";
    }

    if (!columna_existe($conn, "contactos", "es_frecuente")) {
        $cambios[] = "ADD COLUMN es_frecuente TINYINT(1) NOT NULL DEFAULT 0 AFTER telefono";
    }

    if (!columna_existe($conn, "contactos", "correos_extra_json")) {
        $cambios[] = "ADD COLUMN correos_extra_json TEXT NULL AFTER telefono";
    }

    if (!columna_existe($conn, "contactos", "telefonos_extra_json")) {
        $cambios[] = "ADD COLUMN telefonos_extra_json TEXT NULL AFTER correos_extra_json";
    }

    if (!columna_existe($conn, "contactos", "eliminado_en")) {
        $cambios[] = "ADD COLUMN eliminado_en DATETIME NULL DEFAULT NULL AFTER telefonos_extra_json";
    }

    if (count($cambios) > 0) {
        $sql = "ALTER TABLE contactos " . implode(", ", $cambios);
        $ok = $conn->query($sql);

        if ($ok === false) {
            respuesta(false, "No se pudo actualizar la estructura de contactos.", [], 500);
        }
    }
}

function normalizar_correos_extra($raw)
{
    $texto = trim((string) $raw);
    if ($texto === "") {
        return [];
    }

    $datos = json_decode($texto, true);
    if (!is_array($datos)) {
        respuesta(false, "El formato de correos extra es invalido.", [], 400);
    }

    $resultado = [];

    foreach ($datos as $item) {
        $correo = strtolower(trim((string) $item));
        if ($correo === "") {
            continue;
        }

        if (texto_longitud($correo) > 150 || !filter_var($correo, FILTER_VALIDATE_EMAIL)) {
            respuesta(false, "Uno de los correos extra es invalido.", [], 400);
        }

        if (!in_array($correo, $resultado, true)) {
            $resultado[] = $correo;
        }

        if (count($resultado) > 20) {
            respuesta(false, "Solo se permiten hasta 20 correos extra.", [], 400);
        }
    }

    return $resultado;
}

function normalizar_telefonos_extra($raw)
{
    $texto = trim((string) $raw);
    if ($texto === "") {
        return [];
    }

    $datos = json_decode($texto, true);
    if (!is_array($datos)) {
        respuesta(false, "El formato de telefonos extra es invalido.", [], 400);
    }

    $resultado = [];

    foreach ($datos as $item) {
        $telefono = "";
        $codigoPais = "+502";

        if (is_string($item)) {
            $telefono = trim($item);
        } elseif (is_array($item)) {
            $telefono = trim((string) ($item["telefono"] ?? ""));
            $codigoPais = trim((string) ($item["codigo_pais"] ?? "+502"));
        } else {
            continue;
        }

        if ($telefono === "") {
            continue;
        }

        if (texto_longitud($telefono) > 25) {
            respuesta(false, "Uno de los telefonos extra supera 25 caracteres.", [], 400);
        }

        if ($codigoPais === "") {
            $codigoPais = "+502";
        }

        if (texto_longitud($codigoPais) > 10) {
            respuesta(false, "Uno de los codigos de pais extra es invalido.", [], 400);
        }

        $key = $codigoPais . "|" . $telefono;
        if (array_key_exists($key, $resultado)) {
            continue;
        }

        $resultado[$key] = [
            "codigo_pais" => $codigoPais,
            "telefono" => $telefono,
        ];

        if (count($resultado) > 20) {
            respuesta(false, "Solo se permiten hasta 20 telefonos extra.", [], 400);
        }
    }

    return array_values($resultado);
}

function decodificar_correos_extra($json)
{
    $texto = trim((string) $json);
    if ($texto === "") {
        return [];
    }

    $datos = json_decode($texto, true);
    if (!is_array($datos)) {
        return [];
    }

    $resultado = [];
    foreach ($datos as $item) {
        $correo = strtolower(trim((string) $item));
        if ($correo !== "" && filter_var($correo, FILTER_VALIDATE_EMAIL) && !in_array($correo, $resultado, true)) {
            $resultado[] = $correo;
        }
    }

    return $resultado;
}

function decodificar_telefonos_extra($json)
{
    $texto = trim((string) $json);
    if ($texto === "") {
        return [];
    }

    $datos = json_decode($texto, true);
    if (!is_array($datos)) {
        return [];
    }

    $resultado = [];

    foreach ($datos as $item) {
        $telefono = "";
        $codigoPais = "+502";

        if (is_string($item)) {
            $telefono = trim($item);
        } elseif (is_array($item)) {
            $telefono = trim((string) ($item["telefono"] ?? ""));
            $codigoPais = trim((string) ($item["codigo_pais"] ?? "+502"));
        }

        if ($telefono === "") {
            continue;
        }

        if ($codigoPais === "") {
            $codigoPais = "+502";
        }

        $key = $codigoPais . "|" . $telefono;
        if (array_key_exists($key, $resultado)) {
            continue;
        }

        $resultado[$key] = [
            "codigo_pais" => $codigoPais,
            "telefono" => $telefono,
        ];
    }

    return array_values($resultado);
}

function excluir_datos_principales_en_extras($correosExtra, $telefonosExtra, $correoPrincipal, $codigoPaisPrincipal, $telefonoPrincipal)
{
    $correosFiltrados = [];
    foreach ($correosExtra as $correo) {
        if ($correo === $correoPrincipal) {
            continue;
        }

        $correosFiltrados[] = $correo;
    }

    $telefonosFiltrados = [];
    foreach ($telefonosExtra as $telefono) {
        $codigoPaisExtra = trim((string) ($telefono["codigo_pais"] ?? ""));
        $numeroExtra = trim((string) ($telefono["telefono"] ?? ""));

        if ($codigoPaisExtra === $codigoPaisPrincipal && $numeroExtra === $telefonoPrincipal) {
            continue;
        }

        $telefonosFiltrados[] = [
            "codigo_pais" => $codigoPaisExtra !== "" ? $codigoPaisExtra : "+502",
            "telefono" => $numeroExtra,
        ];
    }

    return [$correosFiltrados, $telefonosFiltrados];
}

function normalizar_bandera($valor)
{
    if ($valor === true || $valor === 1 || $valor === "1" || $valor === "true") {
        return 1;
    }

    return 0;
}

function obtener_contacto_resumen(mysqli $conn, $id, $usuarioId)
{
    $stmt = $conn->prepare("SELECT id, es_frecuente, eliminado_en FROM contactos WHERE id = ? AND usuario_id = ?");
    if ($stmt === false) {
        respuesta(false, "No se pudo validar el contacto.", [], 500);
    }

    $stmt->bind_param("ii", $id, $usuarioId);
    $stmt->execute();
    $resultado = $stmt->get_result();
    $fila = $resultado->fetch_assoc();
    $stmt->close();

    return $fila ?: null;
}

function resolver_filtro_seccion($seccion)
{
    switch ($seccion) {
        case "contactos":
            return [
                "where" => " AND eliminado_en IS NULL",
                "order" => " ORDER BY es_frecuente DESC, nombre ASC, apellido ASC",
            ];
        case "frecuentes":
            return [
                "where" => " AND eliminado_en IS NULL AND es_frecuente = 1",
                "order" => " ORDER BY nombre ASC, apellido ASC",
            ];
        case "otros":
            return [
                "where" => " AND eliminado_en IS NULL AND es_frecuente = 0",
                "order" => " ORDER BY nombre ASC, apellido ASC",
            ];
        case "papelera":
            return [
                "where" => " AND eliminado_en IS NOT NULL",
                "order" => " ORDER BY eliminado_en DESC, nombre ASC, apellido ASC",
            ];
        default:
            respuesta(false, "La seccion solicitada no es valida.", [], 400);
    }
}

$usuarioId = (int) ($_SESSION["usuario_id"] ?? 0);
if ($usuarioId <= 0) {
    respuesta(false, "Debes iniciar sesion para usar la agenda.", [], 401);
}

asegurar_esquema_contactos($conn);

$accion = $_REQUEST["accion"] ?? "";

if ($accion === "listar") {
    $buscar = trim($_GET["buscar"] ?? "");
    $seccion = trim((string) ($_GET["seccion"] ?? "contactos"));
    $filtroSeccion = resolver_filtro_seccion($seccion);
    $sql = "SELECT id, nombre, apellido, etiqueta, correo, codigo_pais, telefono, correos_extra_json, telefonos_extra_json, es_frecuente, eliminado_en FROM contactos WHERE usuario_id = ?";
    $sql .= $filtroSeccion["where"];

    if ($buscar !== "") {
        $sql .= " AND (nombre LIKE ? OR apellido LIKE ? OR telefono LIKE ? OR codigo_pais LIKE ? OR correo LIKE ? OR etiqueta LIKE ?)";
        $like = "%" . $buscar . "%";
    }

    $sql .= $filtroSeccion["order"];
    $stmt = $conn->prepare($sql);

    if ($stmt === false) {
        respuesta(false, "No se pudo preparar la consulta.", [], 500);
    }

    if ($buscar !== "") {
        $stmt->bind_param("issssss", $usuarioId, $like, $like, $like, $like, $like, $like);
    } else {
        $stmt->bind_param("i", $usuarioId);
    }

    $stmt->execute();
    $resultado = $stmt->get_result();
    $contactos = [];

    while ($fila = $resultado->fetch_assoc()) {
        $fila["correos_extra"] = decodificar_correos_extra($fila["correos_extra_json"] ?? "");
        $fila["telefonos_extra"] = decodificar_telefonos_extra($fila["telefonos_extra_json"] ?? "");
        unset($fila["correos_extra_json"], $fila["telefonos_extra_json"]);
        $contactos[] = $fila;
    }

    $stmt->close();
    respuesta(true, "Lista obtenida correctamente.", $contactos);
}

if ($accion === "agregar") {
    $nombre = texto_limpio($_POST["nombre"] ?? "", 120, "nombre", true);
    $apellido = texto_limpio($_POST["apellido"] ?? "", 120, "apellido", false);
    $etiqueta = texto_limpio($_POST["etiqueta"] ?? "", 60, "etiqueta", false);
    $correo = strtolower(texto_limpio($_POST["correo"] ?? "", 150, "correo", false));
    $codigoPais = texto_limpio($_POST["codigo_pais"] ?? "+502", 10, "codigo_pais", false);
    $telefono = texto_limpio($_POST["telefono"] ?? "", 25, "telefono", true);
    $esFrecuente = normalizar_bandera($_POST["es_frecuente"] ?? 0);

    if ($correo !== "" && !filter_var($correo, FILTER_VALIDATE_EMAIL)) {
        respuesta(false, "El correo principal es invalido.", [], 400);
    }

    if ($codigoPais === "") {
        $codigoPais = "+502";
    }

    $correosExtra = normalizar_correos_extra($_POST["correos_extra"] ?? "[]");
    $telefonosExtra = normalizar_telefonos_extra($_POST["telefonos_extra"] ?? "[]");
    [$correosExtra, $telefonosExtra] = excluir_datos_principales_en_extras(
        $correosExtra,
        $telefonosExtra,
        $correo,
        $codigoPais,
        $telefono
    );

    $correosExtraJson = json_encode($correosExtra, JSON_UNESCAPED_UNICODE);
    $telefonosExtraJson = json_encode($telefonosExtra, JSON_UNESCAPED_UNICODE);

    $stmt = $conn->prepare("INSERT INTO contactos (usuario_id, nombre, apellido, etiqueta, correo, codigo_pais, telefono, correos_extra_json, telefonos_extra_json, es_frecuente) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)");
    if ($stmt === false) {
        respuesta(false, "No se pudo preparar el registro.", [], 500);
    }

    $stmt->bind_param("issssssssi", $usuarioId, $nombre, $apellido, $etiqueta, $correo, $codigoPais, $telefono, $correosExtraJson, $telefonosExtraJson, $esFrecuente);
    $ok = $stmt->execute();
    $stmt->close();

    if (!$ok) {
        respuesta(false, "No se pudo agregar el contacto.", [], 500);
    }

    respuesta(true, "Contacto agregado correctamente.");
}

if ($accion === "editar") {
    $id = (int) ($_POST["id"] ?? 0);
    $nombre = texto_limpio($_POST["nombre"] ?? "", 120, "nombre", true);
    $apellido = texto_limpio($_POST["apellido"] ?? "", 120, "apellido", false);
    $etiqueta = texto_limpio($_POST["etiqueta"] ?? "", 60, "etiqueta", false);
    $correo = strtolower(texto_limpio($_POST["correo"] ?? "", 150, "correo", false));
    $codigoPais = texto_limpio($_POST["codigo_pais"] ?? "+502", 10, "codigo_pais", false);
    $telefono = texto_limpio($_POST["telefono"] ?? "", 25, "telefono", true);
    $esFrecuente = normalizar_bandera($_POST["es_frecuente"] ?? 0);

    if ($id <= 0) {
        respuesta(false, "Datos invalidos para actualizar.", [], 400);
    }

    if ($correo !== "" && !filter_var($correo, FILTER_VALIDATE_EMAIL)) {
        respuesta(false, "El correo principal es invalido.", [], 400);
    }

    if ($codigoPais === "") {
        $codigoPais = "+502";
    }

    $correosExtra = normalizar_correos_extra($_POST["correos_extra"] ?? "[]");
    $telefonosExtra = normalizar_telefonos_extra($_POST["telefonos_extra"] ?? "[]");
    [$correosExtra, $telefonosExtra] = excluir_datos_principales_en_extras(
        $correosExtra,
        $telefonosExtra,
        $correo,
        $codigoPais,
        $telefono
    );

    $correosExtraJson = json_encode($correosExtra, JSON_UNESCAPED_UNICODE);
    $telefonosExtraJson = json_encode($telefonosExtra, JSON_UNESCAPED_UNICODE);

    $stmt = $conn->prepare("UPDATE contactos SET nombre = ?, apellido = ?, etiqueta = ?, correo = ?, codigo_pais = ?, telefono = ?, correos_extra_json = ?, telefonos_extra_json = ?, es_frecuente = ? WHERE id = ? AND usuario_id = ? AND eliminado_en IS NULL");
    if ($stmt === false) {
        respuesta(false, "No se pudo preparar la actualizacion.", [], 500);
    }

    $stmt->bind_param("ssssssssiii", $nombre, $apellido, $etiqueta, $correo, $codigoPais, $telefono, $correosExtraJson, $telefonosExtraJson, $esFrecuente, $id, $usuarioId);
    $ok = $stmt->execute();
    $affected = $stmt->affected_rows;
    $stmt->close();

    if (!$ok) {
        respuesta(false, "No se pudo actualizar el contacto.", [], 500);
    }

    if ($affected === 0) {
        $contacto = obtener_contacto_resumen($conn, $id, $usuarioId);
        if ($contacto === null) {
            respuesta(false, "No se encontro el contacto.", [], 404);
        }

        if (!empty($contacto["eliminado_en"])) {
            respuesta(false, "No puedes editar un contacto que esta en Eliminados.", [], 400);
        }

        respuesta(true, "Contacto actualizado correctamente.");
    }

    respuesta(true, "Contacto actualizado correctamente.");
}

if ($accion === "eliminar") {
    $id = (int) ($_POST["id"] ?? 0);

    if ($id <= 0) {
        respuesta(false, "ID invalido para eliminar.", [], 400);
    }

    $stmt = $conn->prepare("UPDATE contactos SET eliminado_en = NOW() WHERE id = ? AND usuario_id = ? AND eliminado_en IS NULL");
    if ($stmt === false) {
        respuesta(false, "No se pudo preparar la eliminacion.", [], 500);
    }

    $stmt->bind_param("ii", $id, $usuarioId);
    $ok = $stmt->execute();
    $affected = $stmt->affected_rows;
    $stmt->close();

    if (!$ok) {
        respuesta(false, "No se pudo eliminar el contacto.", [], 500);
    }

    if ($affected === 0) {
        $contacto = obtener_contacto_resumen($conn, $id, $usuarioId);
        if ($contacto === null) {
            respuesta(false, "No se encontro el contacto.", [], 404);
        }

        if (!empty($contacto["eliminado_en"])) {
            respuesta(true, "El contacto ya estaba en Eliminados.");
        }
    }

    respuesta(true, "Contacto movido a Eliminados.");
}

if ($accion === "restaurar") {
    $id = (int) ($_POST["id"] ?? 0);

    if ($id <= 0) {
        respuesta(false, "ID invalido para restaurar.", [], 400);
    }

    $stmt = $conn->prepare("UPDATE contactos SET eliminado_en = NULL WHERE id = ? AND usuario_id = ? AND eliminado_en IS NOT NULL");
    if ($stmt === false) {
        respuesta(false, "No se pudo preparar la restauracion.", [], 500);
    }

    $stmt->bind_param("ii", $id, $usuarioId);
    $ok = $stmt->execute();
    $affected = $stmt->affected_rows;
    $stmt->close();

    if (!$ok) {
        respuesta(false, "No se pudo restaurar el contacto.", [], 500);
    }

    if ($affected === 0) {
        $contacto = obtener_contacto_resumen($conn, $id, $usuarioId);
        if ($contacto === null) {
            respuesta(false, "No se encontro el contacto.", [], 404);
        }
    }

    respuesta(true, "Contacto restaurado correctamente.");
}

if ($accion === "frecuente") {
    $id = (int) ($_POST["id"] ?? 0);
    $esFrecuente = normalizar_bandera($_POST["es_frecuente"] ?? 0);

    if ($id <= 0) {
        respuesta(false, "ID invalido para actualizar.", [], 400);
    }

    $stmt = $conn->prepare("UPDATE contactos SET es_frecuente = ? WHERE id = ? AND usuario_id = ? AND eliminado_en IS NULL");
    if ($stmt === false) {
        respuesta(false, "No se pudo preparar la actualizacion de frecuentes.", [], 500);
    }

    $stmt->bind_param("iii", $esFrecuente, $id, $usuarioId);
    $ok = $stmt->execute();
    $affected = $stmt->affected_rows;
    $stmt->close();

    if (!$ok) {
        respuesta(false, "No se pudo actualizar el contacto.", [], 500);
    }

    if ($affected === 0) {
        $contacto = obtener_contacto_resumen($conn, $id, $usuarioId);
        if ($contacto === null) {
            respuesta(false, "No se encontro el contacto.", [], 404);
        }

        if (!empty($contacto["eliminado_en"])) {
            respuesta(false, "No puedes marcar como frecuente un contacto en Eliminados.", [], 400);
        }
    }

    respuesta(true, $esFrecuente === 1 ? "Contacto agregado a frecuentes." : "Contacto quitado de frecuentes.");
}

if ($accion === "eliminar_permanente") {
    $id = (int) ($_POST["id"] ?? 0);

    if ($id <= 0) {
        respuesta(false, "ID invalido para borrar definitivamente.", [], 400);
    }

    $stmt = $conn->prepare("DELETE FROM contactos WHERE id = ? AND usuario_id = ? AND eliminado_en IS NOT NULL");
    if ($stmt === false) {
        respuesta(false, "No se pudo preparar el borrado definitivo.", [], 500);
    }

    $stmt->bind_param("ii", $id, $usuarioId);
    $ok = $stmt->execute();
    $affected = $stmt->affected_rows;
    $stmt->close();

    if (!$ok) {
        respuesta(false, "No se pudo borrar definitivamente el contacto.", [], 500);
    }

    if ($affected === 0) {
        $contacto = obtener_contacto_resumen($conn, $id, $usuarioId);
        if ($contacto === null) {
            respuesta(false, "No se encontro el contacto.", [], 404);
        }

        if (empty($contacto["eliminado_en"])) {
            respuesta(false, "Solo puedes borrar definitivamente contactos que esten en Eliminados.", [], 400);
        }
    }

    respuesta(true, "Contacto eliminado definitivamente.");
}

respuesta(false, "Accion no valida.", [], 400);
