<?php

namespace App\Domains\Promotions\Exceptions;

use App\Domains\Shared\Exceptions\DomainException;

class InvalidCouponException extends DomainException
{
    public function __construct(string $message)
    {
        parent::__construct($message, 'coupon_code', 422);
    }
}

