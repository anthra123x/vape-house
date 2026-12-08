<?php

namespace App\Http\Requests\Admin;

use Illuminate\Foundation\Http\FormRequest;

class UpdateProductGalleryRequest extends FormRequest
{
    public function authorize(): bool
    {
        return (bool) $this->user()?->isAdmin();
    }

    public function rules(): array
    {
        return [
            'gallery_paths' => ['required', 'array', 'min:1', 'max:24'],
            'gallery_paths.*' => ['required', 'string', 'max:255', 'regex:'.StoreProductRequest::GALLERY_PATH_REGEX],
        ];
    }
}
