<?php
declare(strict_types=1);

namespace App\Controllers;

use App\Core\Db;
use App\Core\HttpException;
use App\Core\Request;

/** Serves images stored in the database (uploads.driver = db) */
final class MediaController
{
    public function show(Request $req): never
    {
        $name = $req->param('name');
        if (!preg_match('/^[a-f0-9]{24}\\.(jpg|png|webp)$/', $name)) {
            throw HttpException::notFound('Rasm topilmadi');
        }
        $m = Db::one('SELECT mime, data FROM media WHERE name = ?', [$name]);
        if (!$m) {
            throw HttpException::notFound('Rasm topilmadi');
        }
        $bytes = base64_decode((string)$m['data'], true);
        header_remove('Cache-Control');
        header('Content-Type: ' . (in_array($m['mime'], ['image/jpeg', 'image/png', 'image/webp'], true) ? $m['mime'] : 'application/octet-stream'));
        header('Content-Length: ' . strlen((string)$bytes));
        header('Cache-Control: public, max-age=31536000, immutable');
        header("Content-Security-Policy: default-src 'none'; sandbox");
        echo $bytes;
        exit;
    }
}
