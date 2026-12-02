<?php

namespace App\Domains\Inventory\Exceptions;

use App\Domains\Shared\Exceptions\DomainException;

class InsufficientStockException extends DomainException
{
    public function __construct(string $message)
    {
        parent::__construct($message, 'stock', 422);
    }
}

