<?php
declare(strict_types=1);

namespace App\Core;

final class HttpException extends \RuntimeException
{
    public function __construct(
        public readonly int $status,
        string $message,
        public readonly array $errors = [],
        public readonly ?string $errorCode = null,
    ) {
        parent::__construct($message, $status);
    }

    public static function notFound(string $message = 'Topilmadi'): self
    {
        return new self(404, $message);
    }

    public static function unauthorized(string $message = 'Avtorizatsiya talab qilinadi'): self
    {
        return new self(401, $message);
    }

    public static function forbidden(string $message = 'Ruxsat yo\'q'): self
    {
        return new self(403, $message);
    }

    public static function unprocessable(string $message, array $errors = [], ?string $code = null): self
    {
        return new self(422, $message, $errors, $code);
    }
}
