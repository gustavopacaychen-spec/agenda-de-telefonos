<?php

$Servidor = "localhost";
$Usuario = "root";
$password = "";
$BaseDeDatos = "agendas";

//crear conexion
$conn = new mysqli($Servidor, $Usuario, $password, $BaseDeDatos);

//verificar conexion
if ($conn->connect_error) {
    die("Conexion fallida: " . $conn->connect_error);
}

// Nota:
// Se omite el echo y cierre automatico para reutilizar esta conexion en el CRUD.
?>
