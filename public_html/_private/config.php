<?php
if (PHP_SAPI !== 'cli' && !defined('SG_PRIVATE_ACCESS')) {
    http_response_code(404);
    exit;
}
return [
    'interval' => 900,
    'max_age' => 86400,
    'storage' => __DIR__ . '/runtime',
    'monitor_days' => 14,
];
