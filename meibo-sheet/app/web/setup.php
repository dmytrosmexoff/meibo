<?php
// First-run setup: choose the built-in base or connect an external base and copy its data into the built-in one.
// Open only while there are no accounts yet (first run, under the owner's control). Once an account exists, the page is closed.
require __DIR__ . '/db.php';
require __DIR__ . '/sync.php';
header('Content-Type: text/html; charset=utf-8');
header('Cache-Control: no-store');
header('X-Robots-Tag: noindex, nofollow');
function h($s) { return htmlspecialchars((string)$s, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8'); }
$main = db_connect();
$users = (int)$main->query('SELECT COUNT(*) FROM users')->fetchColumn();
if ($users > 0) {
    echo '<!DOCTYPE html><html lang="ru"><meta charset="utf-8"><body style="font:15px system-ui;margin:24px"><h3>Настройка уже выполнена</h3><p><a href="index.html">Открыть приложение</a></p></body></html>';
    exit;
}
$msg = ''; $ok = false; $fields = ['host'=>'localhost','port'=>'3306','name'=>'meibo','user'=>'','pass'=>''];
if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    $fields = ['host'=>trim((string)($_POST['host'] ?? '')),'port'=>trim((string)($_POST['port'] ?? '3306')),'name'=>trim((string)($_POST['name'] ?? '')),
               'user'=>trim((string)($_POST['user'] ?? '')),'pass'=>(string)($_POST['pass'] ?? '')];
    $action = (string)($_POST['action'] ?? '');
    if ($action === 'builtin') { header('Location: index.html'); exit; }
    $in = ['host'=>$fields['host'],'port'=>$fields['port'],'name'=>$fields['name'],'user'=>$fields['user'],'pass'=>$fields['pass']];
    $f = [];
    $err = check_b_fields($in, $f);
    if ($err !== null) { $msg = $err; }
    else {
        $info = [];
        $err = try_connect($f['host'], $f['port'], $f['name'], $f['user'], $f['pass'], $info);
        if ($err !== null) { $msg = $err; }
        elseif ($action === 'test') { $msg = 'Подключение успешно. MySQL ' . $info['version'] . '. ' . ($info['db_exists'] ? 'База «' . $f['name'] . '» найдена.' : 'База будет создана при копировании.'); $ok = true; }
        elseif ($action === 'save') {
            try {
                $ext = db_open($f['host'], $f['port'], $f['name'], $f['user'], $f['pass'], 8);
                db_copy_all($ext, $main);
                foreach (['host','port','name','user','pass'] as $k) { settings_put($main, 'b_' . $k, $f[$k]); }
                settings_put($main, 'b_enabled', '1');
                settings_put($main, 'last_sync_at', '0');
                header('Location: index.html'); exit;
            } catch (Throwable $e) { $msg = 'Не удалось скопировать данные: ' . $e->getMessage(); }
        }
    }
}
?><!DOCTYPE html><html lang="ru"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Первый запуск</title>
<style>body{font:15px/1.4 system-ui,sans-serif;background:#eef1f4;margin:0;padding:20px}.box{background:#fff;max-width:520px;margin:0 auto;padding:20px;border-radius:10px}
label{display:block;margin:10px 0 4px;font-weight:600}input{width:100%;box-sizing:border-box;padding:8px;border:1px solid #bbb;border-radius:6px;font:inherit}
button{font:inherit;padding:9px 14px;border:1px solid #99a;border-radius:6px;background:#f5f6f8;cursor:pointer;margin:12px 8px 0 0}button.p{background:#00806a;color:#fff;border-color:#00806a}
.msg{margin:12px 0;padding:10px;border-radius:6px;background:#f2f4f7}.ok{background:#e4f6e8}.er{background:#fde8e8}.sm{color:#667;font-size:13px}</style></head>
<body><div class="box"><h2 style="margin-top:0">Первый запуск</h2>
<p class="sm">Шаг 1. Выберите основную базу. Внутренняя база создаётся приложением и остаётся основной. Внешняя база (необязательно) копируется во внутреннюю при подключении и остаётся резервной.</p>
<?php if ($msg !== ''): ?><div class="msg <?php echo $ok ? 'ok' : 'er'; ?>"><?php echo h($msg); ?></div><?php endif; ?>
<form method="post">
  <p><button class="p" name="action" value="builtin">Использовать только встроенную базу</button></p>
  <hr>
  <p class="sm">Внешняя база (например, MySQL на другом сервере). Если MySQL без логина и пароля (XAMPP), укажите root и пустой пароль.</p>
  <label>Хост</label><input name="host" value="<?php echo h($fields['host']); ?>">
  <label>Порт</label><input name="port" value="<?php echo h($fields['port']); ?>">
  <label>Имя базы</label><input name="name" value="<?php echo h($fields['name']); ?>">
  <label>Логин</label><input name="user" value="<?php echo h($fields['user']); ?>">
  <label>Пароль</label><input name="pass" type="password" value="">
  <button name="action" value="test">Проверить подключение</button>
  <button class="p" name="action" value="save">Подключить и скопировать во внутреннюю</button>
</form>
<p class="sm">После настройки приложение откроется, и можно зарегистрироваться: первый зарегистрированный станет администратором.</p>
</div></body></html>
