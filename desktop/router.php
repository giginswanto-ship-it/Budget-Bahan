<?php

$uri = urldecode(parse_url($_SERVER['REQUEST_URI'], PHP_URL_PATH) ?? '/');
$publicDir = realpath(__DIR__ . '/../public');

if ($uri !== '/' && $publicDir !== false) {
    $filePath = realpath($publicDir . $uri);
    if ($filePath !== false && str_starts_with($filePath, $publicDir) && is_file($filePath)) {
        return false;
    }
}

require_once __DIR__ . '/../public/index.php';
