import { GoogleAuthButton } from '@/components/auth/GoogleAuthButton';
import { UrbanDatePicker } from '@/components/urban/UrbanDatePicker';
import { BrushButton, LimeHighlight, TapeStrip } from '@/components/urban/UrbanPrimitives';
import { UrbanStoreLayout } from '@/layouts/UrbanStoreLayout';
import { SharedData } from '@/types';
import { Head, Link, useForm, usePage } from '@inertiajs/react';
import { FormEventHandler } from 'react';

export default function Register() {
    const { errors: pageErrors, store } = usePage<SharedData>().props;
    const { data, setData, post, processing, errors, reset } = useForm({
        name: '',
        email: '',
        phone: '',
        document_type: 'CC',
        document_id: '',
        birth_date: '',
        accept_privacy: false as boolean,
        password: '',
        password_confirmation: '',
    });

    const submit: FormEventHandler = (e) => {
        e.preventDefault();
        post(route('register'), {
            onFinish: () => reset('password', 'password_confirmation'),
        });
    };

    return (
        <UrbanStoreLayout>
            <Head title="Crear Cuenta 18+" />

            <section className="mx-auto max-w-md px-4 py-14 sm:px-6">
                <div className="relative border-2 border-[#0D0D0C] bg-[#F4F2EA] p-7 shadow-[10px_10px_0px_0px_#C8DF2D]">
                    <TapeStrip className="absolute -top-2 right-8 rotate-3" />

                    <h1 className="font-display text-4xl uppercase">
                        CREA TU <LimeHighlight>CUENTA</LimeHighlight>
                    </h1>
                    <p className="mt-2 text-xs text-[#57564F]">
                        Registro exclusivo para mayores de {store.minAge} años en Colombia.
                        {store.promotionsEnabled ? ' Accede a historial de órdenes, cupones y puntos.' : ' Administra tus direcciones y pedidos.'}
                    </p>

                    <div className="mt-6">
                        <GoogleAuthButton label="REGISTRARME CON GOOGLE" error={pageErrors?.google} />
                    </div>

                    <div className="my-5 flex items-center gap-3 text-[10px] font-bold tracking-[0.18em] text-[#57564F] uppercase">
                        <span className="h-px flex-1 bg-[#0D0D0C]/20" />
                        <span>o crea tu clave</span>
                        <span className="h-px flex-1 bg-[#0D0D0C]/20" />
                    </div>

                    <form onSubmit={submit} className="space-y-4 text-xs">
                        <div>
                            <label htmlFor="name" className="block font-bold uppercase">
                                Nombre completo
                            </label>
                            <input
                                id="name"
                                type="text"
                                required
                                autoFocus
                                autoComplete="name"
                                value={data.name}
                                onChange={(e) => setData('name', e.target.value)}
                                className="mt-1 w-full border border-[#0D0D0C] bg-[#EAE8E0] px-3 py-2 text-sm"
                            />
                            {errors.name && <p className="mt-1 text-[#B91C1C]">{errors.name}</p>}
                        </div>

                        <div>
                            <label htmlFor="email" className="block font-bold uppercase">
                                Correo electrónico
                            </label>
                            <input
                                id="email"
                                type="email"
                                required
                                autoComplete="email"
                                value={data.email}
                                onChange={(e) => setData('email', e.target.value)}
                                className="mt-1 w-full border border-[#0D0D0C] bg-[#EAE8E0] px-3 py-2 text-sm"
                            />
                            {errors.email && <p className="mt-1 text-[#B91C1C]">{errors.email}</p>}
                        </div>

                        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                            <div>
                                <label htmlFor="phone" className="block font-bold uppercase">
                                    Celular (opcional)
                                </label>
                                <input
                                    id="phone"
                                    type="text"
                                    value={data.phone}
                                    onChange={(e) => setData('phone', e.target.value)}
                                    placeholder="300 000 0000"
                                    className="mt-1 w-full border border-[#0D0D0C] bg-[#EAE8E0] px-3 py-2 text-sm"
                                />
                            </div>
                            <div>
                                <label htmlFor="birth_date" className="block font-bold uppercase">
                                    Nacimiento ({store.minAge}+) *
                                </label>
                                <UrbanDatePicker
                                    id="birth_date"
                                    value={data.birth_date}
                                    onChange={(val) => setData('birth_date', val)}
                                    required
                                    align="right"
                                    className="mt-1"
                                />
                                {errors.birth_date && <p className="mt-1 text-[#B91C1C]">{errors.birth_date}</p>}
                            </div>
                        </div>

                        <div className="grid grid-cols-3 gap-2">
                            <div>
                                <label htmlFor="document_type" className="block font-bold uppercase">
                                    Tipo doc.
                                </label>
                                <select
                                    id="document_type"
                                    value={data.document_type}
                                    onChange={(e) => setData('document_type', e.target.value)}
                                    className="mt-1 w-full border border-[#0D0D0C] bg-[#EAE8E0] px-2 py-2 text-sm"
                                >
                                    <option value="CC">CC</option>
                                    <option value="CE">CE</option>
                                    <option value="PPT">PPT</option>
                                    <option value="PAS">PAS</option>
                                </select>
                            </div>
                            <div className="col-span-2">
                                <label htmlFor="document_id" className="block font-bold uppercase">
                                    Cédula / Doc. (opcional)
                                </label>
                                <input
                                    id="document_id"
                                    type="text"
                                    value={data.document_id}
                                    onChange={(e) => setData('document_id', e.target.value)}
                                    placeholder="1020304050"
                                    className="mt-1 w-full border border-[#0D0D0C] bg-[#EAE8E0] px-3 py-2 text-sm"
                                />
                                {errors.document_id && <p className="mt-1 text-[#B91C1C]">{errors.document_id}</p>}
                            </div>
                        </div>

                        <div>
                            <label htmlFor="password" className="block font-bold uppercase">
                                Contraseña
                            </label>
                            <input
                                id="password"
                                type="password"
                                required
                                autoComplete="new-password"
                                value={data.password}
                                onChange={(e) => setData('password', e.target.value)}
                                className="mt-1 w-full border border-[#0D0D0C] bg-[#EAE8E0] px-3 py-2 text-sm"
                            />
                            {errors.password && <p className="mt-1 text-[#B91C1C]">{errors.password}</p>}
                        </div>

                        <div>
                            <label htmlFor="password_confirmation" className="block font-bold uppercase">
                                Confirmar contraseña
                            </label>
                            <input
                                id="password_confirmation"
                                type="password"
                                required
                                autoComplete="new-password"
                                value={data.password_confirmation}
                                onChange={(e) => setData('password_confirmation', e.target.value)}
                                className="mt-1 w-full border border-[#0D0D0C] bg-[#EAE8E0] px-3 py-2 text-sm"
                            />
                            {errors.password_confirmation && <p className="mt-1 text-[#B91C1C]">{errors.password_confirmation}</p>}
                        </div>

                        <label className="flex items-start gap-2 pt-1 text-[11px] leading-snug text-[#43423C]">
                            <input
                                type="checkbox"
                                checked={data.accept_privacy}
                                onChange={(e) => setData('accept_privacy', e.target.checked)}
                                className="mt-0.5 h-4 w-4 accent-[#0D0D0C]"
                            />
                            <span>
                                Autorizo el tratamiento de mis datos personales según la{' '}
                                <Link href={route('legal.privacy')} className="font-bold text-[#0D0D0C] underline">
                                    Política de Privacidad
                                </Link>{' '}
                                y acepto los{' '}
                                <Link href={route('legal.terms')} className="font-bold text-[#0D0D0C] underline">
                                    Términos y Condiciones
                                </Link>
                                .
                            </span>
                        </label>
                        {errors.accept_privacy && <p className="text-[#B91C1C]">{errors.accept_privacy}</p>}

                        <BrushButton type="submit" disabled={processing} className="w-full py-3">
                            {processing ? 'CREANDO...' : 'CREAR CUENTA'}
                        </BrushButton>
                    </form>

                    <p className="mt-5 text-center text-xs text-[#57564F]">
                        ¿Ya tienes cuenta?{' '}
                        <Link href={route('login')} className="font-bold text-[#0D0D0C] uppercase underline">
                            Inicia sesión
                        </Link>
                    </p>
                </div>
            </section>
        </UrbanStoreLayout>
    );
}
