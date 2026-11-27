<?php
declare(strict_types=1);
if (PHP_SAPI !== 'cli') {
    http_response_code(404);
    exit;
}
if (!is_file(__DIR__ . '/.htaccess') || trim((string)file_get_contents(__DIR__ . '/.htaccess')) !== 'Require all denied') {
    fwrite(STDERR, "Private directory protection file is missing or invalid.\n");
    exit(1);
}
require __DIR__.'/seismic.php';
$config=require __DIR__.'/config.php';
if (($argv[1]??'')==='report') {
    $payload=sg_payload($config['storage'].'/monitor.php');
    if (!$payload) {
        fwrite(STDERR,"No observations yet.\n");
        exit(1);
    }
    $stats=['observed'=>0,'with_live'=>0,'with_cache_only'=>0,'USGS'=>[],'GFZ'=>[]];
    $slots=[];
    foreach (explode("\n",rtrim($payload,"\n")) as $line) {
        $row=json_decode($line,true,16,JSON_THROW_ON_ERROR);
        $slots[]=$row['bucket'];
        $stats['observed']++;
        if ($row['selected_source']) $stats['with_live']++;
        if ($row['serving_cache']) $stats['with_cache_only']++;
        foreach ($row['providers'] as $provider) {
            $key=$provider['source'];
            $state=$provider['status'];
            $stats[$key][$state]=($stats[$key][$state]??0)+1;
        }
    }
    $stats['missed_slots_so_far']=max($slots)-min($slots)+1-count(array_unique($slots));
    $stats['planned_slots']=$config['monitor_days']*96;
    echo json_encode($stats,JSON_PRETTY_PRINT|JSON_THROW_ON_ERROR)."\n";
} else {
    sg_refresh($config,true);
}
