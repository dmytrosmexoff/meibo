<?php
// The read token for MeiboCrm. The value generated on the admin page ('База данных') is used first;
// the environment value READ_TOKEN is the fallback. Placeholders count as "not set".
function read_token_value($db) {
    try {
        $st = $db->prepare("SELECT v FROM admin_settings WHERE k = 'read_token'");
        $st->execute();
        $v = $st->fetchColumn();
        if ($v !== false && $v !== '') return (string)$v;
    } catch (Throwable $e) { /* table not created yet */ }
    $env = (string)getenv('READ_TOKEN');
    return ($env === 'CHANGE-ME-READ-TOKEN') ? '' : $env;
}
