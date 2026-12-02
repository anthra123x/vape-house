<?php

namespace App\Domains\Shared\Exceptions;

use RuntimeException;

class DomainException extends RuntimeException
{
    public function __construct(
        string $message,
        public readonly string $errorKey = 'domain',
        public readonly int $statusCode = 422,
    ) {
        parent::__construct($message);
    }
}

