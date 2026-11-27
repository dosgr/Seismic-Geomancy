<?php
declare(strict_types=1);
ini_set('display_errors', '0');
header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');
header('X-Content-Type-Options: nosniff');
header('X-Robots-Tag: noindex');
if (!in_array($_SERVER['REQUEST_METHOD']??'', ['GET','HEAD'], true)) {
    header('Allow: GET, HEAD');
    http_response_code(405);
    exit;
}
try {
    $root = dirname(__DIR__) . '/_private';
    $active = $_SERVER['SG_PROTECTED_INSTALL'] ?? $_SERVER['REDIRECT_SG_PROTECTED_INSTALL'] ?? '';
    if ($active !== '1' || !is_file($root . '/.htaccess')
        || trim((string)file_get_contents($root . '/.htaccess')) !== 'Require all denied') {
        throw new RuntimeException('Private directory protection is unavailable');
    }
    define('SG_PRIVATE_ACCESS', true);
    require $root . '/seismic.php';
    if (!function_exists('curl_init')) throw new RuntimeException('PHP cURL is required');
    $snapshot=sg_refresh(require $root.'/config.php');
    if (!$snapshot) {
        http_response_code(503);
        header('Retry-After: 120');
    }
    echo json_encode($snapshot??['status'=>'unavailable'],JSON_THROW_ON_ERROR|JSON_INVALID_UTF8_SUBSTITUTE);
} catch (Throwable $error) {
    error_log('Seismic Geomancy snapshot: '.get_class($error));
    http_response_code(503);
    echo '{"status":"unavailable"}';
}
