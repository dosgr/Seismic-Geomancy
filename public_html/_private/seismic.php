<?php
declare(strict_types=1);

if (PHP_SAPI !== 'cli' && !defined('SG_PRIVATE_ACCESS')) {
    http_response_code(404);
    exit;
}

const SG_USGS = 'https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/4.5_week.geojson';
const SG_GFZ = 'https://geofon.gfz.de/fdsnws/event/1/query';

// A PHP handler returns 404 even if an intermediary overlooks the directory ban.
const SG_STORAGE_PREFIX = "<?php http_response_code(404); exit; __halt_compiler();\n";

function sg_payload(string $path): ?string {
    if (!is_file($path)) return null;
    $bytes = file_get_contents($path);
    if (!is_string($bytes) || !str_starts_with($bytes, SG_STORAGE_PREFIX)) return null;
    return substr($bytes, strlen(SG_STORAGE_PREFIX));
}

function sg_read(string $path): ?array {
    $payload = sg_payload($path);
    if ($payload === null) return null;
    $data = json_decode($payload, true, 16);
    return is_array($data) ? $data : null;
}

function sg_write(string $path, array $value): void {
    $temp = dirname($path) . '/write-' . bin2hex(random_bytes(16)) . '.php';
    $body = SG_STORAGE_PREFIX . json_encode($value, JSON_THROW_ON_ERROR | JSON_UNESCAPED_UNICODE);
    $handle = fopen($temp, 'xb');
    if ($handle === false) throw new RuntimeException('Could not create temporary cache');
    try {
        try {
            if (fwrite($handle, $body) !== strlen($body)) throw new RuntimeException('Could not write cache');
        } finally {
            fclose($handle);
        }
        if (!chmod($temp, 0600) || !rename($temp, $path)) throw new RuntimeException('Could not update cache');
    } finally {
        if (is_file($temp)) unlink($temp);
    }
}

// Called under the refresh lock, so log initialization and append are serialized.
function sg_log(string $path, array $record): void {
    $body = json_encode($record, JSON_THROW_ON_ERROR) . "\n";
    if (!is_file($path)) $body = SG_STORAGE_PREFIX . $body;
    elseif (sg_payload($path) === null) throw new RuntimeException('Invalid monitoring file');
    if (file_put_contents($path, $body, FILE_APPEND | LOCK_EX) !== strlen($body) || !chmod($path, 0600)) {
        throw new RuntimeException('Monitoring log unavailable');
    }
}

function sg_id(mixed $id): bool {
    return is_string($id) && preg_match('/\A[A-Za-z0-9_-]{1,48}\z/D', $id) === 1;
}

function sg_row(string $source, mixed $id, mixed $t, mixed $rev, mixed $lat, mixed $lon,
                mixed $depth, mixed $mag, mixed $type, array $aliases, mixed $place): ?array {
    if (!sg_id($id) || !is_int($t) || $t < 0 || ($rev !== null && !is_int($rev))) return null;
    foreach ([$lat,$lon,$depth,$mag] as $field) {
        if (!is_numeric($field) || !is_finite((float)$field)) return null;
    }
    if (abs((float)$lat)>90 || abs((float)$lon)>180 || abs((float)$depth)>1000 || abs((float)$mag)>12) return null;
    $mt = is_string($type) && preg_match('/\A[A-Za-z0-9_-]{1,16}\z/D', $type) ? $type : null;
    $aliases = array_values(array_unique(array_filter([$id,...$aliases], 'sg_id')));
    sort($aliases,SORT_STRING);
    $scale = static fn($value, $by) => (int)round((float)$value * $by, 0, PHP_ROUND_HALF_UP);
    return ['source'=>$source,'id'=>$id,'t'=>$t,'rev'=>$rev,'lat'=>$scale($lat,1000000),
            'lon'=>$scale($lon,1000000),'depth'=>$scale($depth,1000),'mag'=>$scale($mag,1000),
            'mt'=>$mt,'aliases'=>$aliases,'place'=>is_string($place)?substr($place,0,400):''];
}

function sg_normalize(string $source,string $body): array {
    $rows = [];
    $generated = null;
    if ($source === 'USGS') {
        $raw = json_decode($body,true,32,JSON_THROW_ON_ERROR);
        if (!is_array($raw) || ($raw['type']??null)!=='FeatureCollection' || !is_array($raw['features']??null))
            throw new RuntimeException('Unrecognized response');
        $generated = $raw['metadata']['generated']??null;
        foreach ($raw['features'] as $row) {
            $p = $row['properties']??[];
            $xy = $row['geometry']['coordinates']??[];
            if (($p['type']??null)!=='earthquake') continue;
            $event = sg_row($source,$row['id']??null,$p['time']??null,$p['updated']??null,
                $xy[1]??null,$xy[0]??null,$xy[2]??null,$p['mag']??null,$p['magType']??null,
                explode(',',(string)($p['ids']??'')),$p['place']??'');
            if ($event) $rows[] = $event;
        }
    } else {
        foreach (preg_split('/\R/',trim($body)) as $line) {
            if ($line === '' || str_starts_with($line,'#')) continue;
            $f = explode('|',$line);
            if (count($f)!==14 || $f[13]!=='earthquake') continue;
            try {
                $time = new DateTimeImmutable($f[1],new DateTimeZone('UTC'));
            } catch (Exception $error) {
                continue;
            }
            $event = sg_row($source,$f[0],(int)$time->format('Uv'),null,$f[2],$f[3],$f[4],$f[10],$f[9],[],$f[12]);
            if ($event) $rows[] = $event;
        }
    }
    return [$rows,is_int($generated)?$generated:null];
}

function sg_select(array $rows): array {
    usort($rows, static fn($a,$b) => ($b['rev']??0)<=>($a['rev']??0) ?: strcmp($a['id'],$b['id']));
    $groups = [];
    foreach ($rows as $event) {
        $aliases = $event['aliases'];
        $winner = $event;
        foreach ($groups as $index=>$group) {
            if (!array_intersect($aliases,$group['aliases'])) continue;
            $aliases = array_merge($aliases,$group['aliases']);
            if (($group['rev']??0)>($winner['rev']??0) ||
                (($group['rev']??0)===($winner['rev']??0) && strcmp($group['id'],$winner['id'])<0))
                $winner = $group;
            unset($groups[$index]);
        }
        $winner['aliases']=array_values(array_unique($aliases));
        sort($winner['aliases'],SORT_STRING);
        $groups[]=$winner;
    }
    usort($groups, static fn($a,$b) => $b['t']<=>$a['t'] ?: strcmp($a['id'],$b['id']));
    $cells=[]; $first=[]; $rest=[];
    foreach ($groups as $event) {
        $cell=min(5,intdiv($event['lat']+90000000,30000000)).'/'.(intdiv($event['lon']+180000000,30000000)%12);
        if (isset($cells[$cell])) $rest[]=$event;
        else $first[]=$event;
        $cells[$cell]=true;
    }
    return array_slice(array_merge($first,$rest),0,8);
}

function sg_canonical(array $selected): string {
    usort($selected,static fn($a,$b)=>strcmp($a['source'],$b['source'])?:strcmp($a['id'],$b['id']));
    $lines=['SG-CAT-v2'];
    foreach ($selected as $row) {
        $values=[];
        foreach (['source','id','t','rev','lat','lon','depth','mag','mt'] as $key) $values[]=$row[$key]??'-';
        $aliases=$row['aliases'];
        sort($aliases,SORT_STRING);
        $values[]=implode(',',$aliases);
        $lines[]=implode('|',$values);
    }
    return implode("\n",$lines)."\n";
}

function sg_request(string $url): array {
    $request=curl_init($url);
    if ($request===false) throw new RuntimeException('Unable to initialize cURL');
    $data='';
    curl_setopt_array($request,[
        CURLOPT_PROTOCOLS=>CURLPROTO_HTTPS,CURLOPT_FOLLOWLOCATION=>false,
        CURLOPT_CONNECTTIMEOUT=>5,CURLOPT_TIMEOUT=>7,CURLOPT_USERAGENT=>'DOS.gr Seismic Geomancy (https://dos.gr/)',
        CURLOPT_ENCODING=>'',
        CURLOPT_WRITEFUNCTION=>static function($handle,string $chunk) use (&$data): int {
            if (strlen($data)+strlen($chunk)>1_000_000) return 0;
            $data.=$chunk;
            return strlen($chunk);
        },
    ]);
    $ok=curl_exec($request);
    $status=(int)curl_getinfo($request,CURLINFO_RESPONSE_CODE);
    $duration=(int)round((float)curl_getinfo($request,CURLINFO_TOTAL_TIME)*1000);
    return [$ok && $status===200 ? $data : null, $status, $duration];
}

function sg_collect(string $source,int $now,?callable $request=null): array {
    $url=$source==='USGS'?SG_USGS:SG_GFZ.'?starttime='.gmdate('Y-m-d\TH:i:s',$now-604800).
        '&endtime='.gmdate('Y-m-d\TH:i:s',$now).'&format=text&orderby=time&limit=100';
    [$raw,$status,$ms]=($request??'sg_request')($url);
    $result=['source'=>$source,'http'=>$status,'latency_ms'=>$ms,'captured'=>gmdate('c',$now)];
    if ($raw===null) return [null,$result+['status'=>'transport']];
    $result['raw_sha256']=hash('sha256',$raw);
    try {
        [$rows,$generated]=sg_normalize($source,$raw);
        $eligible=array_values(array_filter($rows,static fn($r)=>$r['t']>=($now-604800)*1000 && $r['t']<=($now+60)*1000));
        $events=sg_select($eligible);
        $result['records']=count($eligible);
        if (count($events)<3 || ($generated!==null && ($generated<($now-3600)*1000 || $generated>($now+60)*1000)))
            return [null,$result+['status'=>'insufficient_or_stale']];
        $digest=hash('sha256',sg_canonical($events));
        $latest=max(array_column($events,'t'));
        $cells=[];
        foreach ($events as $row) $cells[min(5,intdiv($row['lat']+90000000,30000000)).'/'.(intdiv($row['lon']+180000000,30000000)%12)]=true;
        return [['events'=>$events,'source'=>$source,'fetched'=>$now,'generated'=>$generated,
                 'snapshot_digest'=>$digest,'raw_digest'=>$result['raw_sha256']],
                $result+['status'=>'ok','selected'=>count($events),'cells'=>count($cells),'digest'=>$digest,
                        'latest_age_s'=>$now-intdiv($latest,1000)]];
    } catch (JsonException $error) {
        return [null,$result+['status'=>'schema']];
    }
}

function sg_refresh(array $config,bool $monitor=false,?callable $request=null,?int $clock=null): ?array {
    $dir=$config['storage'];
    if (is_link($dir) || (!is_dir($dir) && !@mkdir($dir, 0700) && !is_dir($dir))) {
        throw new RuntimeException('Cache unavailable');
    }
    $now=$clock??time();
    $path=$dir.'/cache.php';
    $old=sg_read($path);
    $lock=fopen($dir.'/refresh.lock','c');
    if ($lock===false) throw new RuntimeException('Cache lock unavailable');
    try {
        if (!flock($lock,LOCK_EX|LOCK_NB)) return sg_visible($old,$now,$config);
        $old=sg_read($path);
        $schedule=sg_read($dir.'/attempt.php')??[];
        $bucket=intdiv($now,900);
        $started=$schedule['monitor_start']??$now;
        if ($monitor && $now-$started >= $config['monitor_days']*86400) $monitor=false;
        if ($monitor) {
            if (($schedule['last_bucket']??-1)===$bucket)
                return sg_visible($old,$now,$config);
            $schedule['monitor_start']=$started;
            $schedule['last_bucket']=$bucket;
        } elseif ($now-($schedule['last_attempt']??0)<$config['interval']) {
            return sg_visible($old,$now,$config);
        }
        $schedule['last_attempt']=$now;
        sg_write($dir.'/attempt.php',$schedule);
        [$usgs,$usLog]=sg_collect('USGS',$now,$request);
        $gfz=null;
        if ($monitor || !$usgs) [$gfz,$gfzLog]=sg_collect('GFZ',$now,$request);
        $next=$usgs??$gfz;
        if ($next) sg_write($path,$next);
        if ($monitor) {
            $record=['bucket'=>$bucket,'UTC'=>gmdate('c',$now),'providers'=>[$usLog,$gfzLog],
                     'selected_source'=>$next['source']??null,'serving_cache'=>!$next && (bool)sg_visible($old,$now,$config)];
            sg_log($dir . '/monitor.php', $record);
        }
        return sg_visible($next??$old,$now,$config);
    } finally {
        fclose($lock);
    }
}

function sg_visible(?array $snapshot,int $now,array $config): ?array {
    if (!$snapshot || $now-$snapshot['fetched']>$config['max_age']) return null;
    $snapshot['age']=$now-$snapshot['fetched'];
    $snapshot['label']=$snapshot['age']<=$config['interval']*3?'recent':'cached';
    return $snapshot;
}
