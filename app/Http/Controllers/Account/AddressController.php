<?php

namespace App\Http\Controllers\Account;

use App\Domains\Identity\Models\UserAddress;
use App\Domains\Identity\Services\AddressBookService;
use App\Http\Controllers\Controller;
use App\Http\Requests\Account\StoreAddressRequest;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;

class AddressController extends Controller
{
    public function __construct(
        private readonly AddressBookService $addressBook,
    ) {}

    public function store(StoreAddressRequest $request): RedirectResponse
    {
        $this->addressBook->create($request->user(), $request->toDto());

        return back()->with('success', 'Dirección guardada en tu libreta.');
    }

    public function setDefault(Request $request, UserAddress $address): RedirectResponse
    {
        $this->addressBook->setDefault($request->user(), $address);

        return back()->with('success', 'Dirección principal actualizada.');
    }

    public function destroy(Request $request, UserAddress $address): RedirectResponse
    {
        $this->addressBook->delete($request->user(), $address);

        return back()->with('success', 'Dirección eliminada.');
    }
}

