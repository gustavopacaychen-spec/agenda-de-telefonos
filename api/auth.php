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

$accion = $_REQUEST["accion"] ?? "";

if ($accion === "estado") {
    $usuarioId = (int) ($_SESSION["usuario_id"] ?? 0);
    $correo = $_SESSION["correo"] ?? "";

    respuesta(true, "Estado de sesion obtenido.", [
        "autenticado" => $usuarioId > 0,
        "usuario_id" => $usuarioId,
        "correo" => $correo
    ]);
}

if ($accion === "registro") {
    $correo = strtolower(trim($_POST["correo"] ?? ""));
    $password = trim($_POST["password"] ?? "");

    if (!filter_var($correo, FILTER_VALIDATE_EMAIL)) {
        respuesta(false, "Correo invalido.", [], 400);
    }

    if (strlen($password) < 6) {
        respuesta(false, "La contrasena debe tener al menos 6 caracteres.", [], 400);
    }

    $check = $conn->prepare("SELECT id FROM usuarios_agenda WHERE correo = ?");
    if ($check === false) {
        respuesta(false, "No se pudo validar el correo.", [], 500);
    }

    $check->bind_param("s", $correo);
    $check->execute();
    $exists = $check->get_result()->num_rows > 0;
    $check->close();

    if ($exists) {
        respuesta(false, "Ese correo ya esta registrado.", [], 409);
    }

    $hash = password_hash($password, PASSWORD_DEFAULT);
    $insert = $conn->prepare("INSERT INTO usuarios_agenda (correo, password_hash) VALUES (?, ?)");
    if ($insert === false) {
        respuesta(false, "No se pudo crear la cuenta.", [], 500);
    }

    $insert->bind_param("ss", $correo, $hash);
    $ok = $insert->execute();
    $usuarioId = (int) $insert->insert_id;
    $insert->close();

    if (!$ok || $usuarioId <= 0) {
        respuesta(false, "No se pudo crear la cuenta.", [], 500);
    }

    $_SESSION["usuario_id"] = $usuarioId;
    $_SESSION["correo"] = $correo;

    respuesta(true, "Cuenta creada y sesion iniciada correctamente.", [
        "usuario_id" => $usuarioId,
        "correo" => $correo
    ]);
}

if ($accion === "login") {
    $correo = strtolower(trim($_POST["correo"] ?? ""));
    $password = trim($_POST["password"] ?? "");

    if (!filter_var($correo, FILTER_VALIDATE_EMAIL)) {
        respuesta(false, "Correo invalido.", [], 400);
    }

    if ($password === "") {
        respuesta(false, "La contrasena es obligatoria.", [], 400);
    }

    $stmt = $conn->prepare("SELECT id, password_hash FROM usuarios_agenda WHERE correo = ?");
    if ($stmt === false) {
        respuesta(false, "No se pudo preparar el inicio de sesion.", [], 500);
    }

    $stmt->bind_param("s", $correo);
    $stmt->execute();
    $result = $stmt->get_result();
    $usuario = $result->fetch_assoc();
    $stmt->close();

    if (!$usuario) {
        respuesta(false, "Correo no registrado. Usa Crear cuenta.", [], 404);
    }

    if (!password_verify($password, $usuario["password_hash"])) {
        respuesta(false, "Contrasena incorrecta.", [], 401);
    }

    $_SESSION["usuario_id"] = (int) $usuario["id"];
    $_SESSION["correo"] = $correo;

    respuesta(true, "Sesion iniciada correctamente.", [
        "usuario_id" => (int) $usuario["id"],
        "correo" => $correo
    ]);
}

if ($accion === "logout") {
    $_SESSION = [];

    if (ini_get("session.use_cookies")) {
        $params = session_get_cookie_params();
        setcookie(session_name(), "", time() - 42000, $params["path"], $params["domain"], $params["secure"], $params["httponly"]);
    }

    session_destroy();
    respuesta(true, "Sesion cerrada correctamente.");
}

respuesta(false, "Accion no valida.", [], 400);
