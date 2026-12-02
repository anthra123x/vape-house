import { GoogleAuthButton } from '@/components/auth/GoogleAuthButton';
import { BrushButton, LimeHighlight, TapeStrip } from '@/components/urban/UrbanPrimitives';
import { UrbanStoreLayout } from '@/layouts/UrbanStoreLayout';
import { Head, Link, useForm, usePage } from '@inertiajs/react';
import { FormEventHandler } from 'react';

interface LoginProps {
    status?: string;
    canResetPassword: boolean;
}

export default function Login({ status, canResetPassword }: LoginProps) {
    const pageErrors = (usePage().props as { errors?: Record<string, string> }).errors;
    const { data, setData, post, processing, errors, reset } = useForm<{
        email: string;
        password: string;
        remember: boolean;
    }>({
        email: '',
        password: '',
        remember: false,
    });

    const submit: FormEventHandler = (e) => {
        e.preventDefault();
        post(route('login'), {
            onFinish: () => reset('password'),
        });
    };

    return (
        <UrbanStoreLayout>
            <Head title="Iniciar Sesión" />

            <section className="mx-auto max-w-md px-4 py-14 sm:px-6">
                <div className="relative border-2 border-[#0D0D0C] bg-[#F4F2EA] p-7 shadow-[10px_10px_0px_0px_#0D0D0C]">
                    <TapeStrip className="absolute -top-2 left-8 -rotate-3" />

                    <h1 className="font-display text-4xl uppercase">
                        ENTRA AL <LimeHighlight>CLUB</LimeHighlight>
                    </h1>
                    <p className="mt-2 text-xs text-[#57564F]">Inicia sesión para aplicar cupones, acumular puntos y desbloquear regalos.</p>

                    {status && <div className="mt-4 border border-[#0D0D0C] bg-[#C8DF2D] p-2.5 text-xs font-bold">{status}</div>}

                    <div className="mt-6">
                        <GoogleAuthButton label="CONTINUAR CON GOOGLE" error={pageErrors?.google} />
                    </div>

                    <div className="my-5 flex items-center gap-3 text-[10px] font-bold tracking-[0.18em] text-[#57564F] uppercase">
                        <span className="h-px flex-1 bg-[#0D0D0C]/20" />
                        <span>o con tu correo</span>
                        <span className="h-px flex-1 bg-[#0D0D0C]/20" />
                    </div>

                    <form onSubmit={submit} className="space-y-4 text-xs">
                        <div>
                            <label htmlFor="email" className="block font-bold uppercase">
                                Correo electrónico
                            </label>
                            <input
                                id="email"
                                type="email"
                                required
                                autoFocus
                                autoComplete="email"
                                value={data.email}
                                onChange={(e) => setData('email', e.target.value)}
                                className="mt-1 w-full border border-[#0D0D0C] bg-[#EAE8E0] px-3 py-2 text-sm"
                            />
                            {errors.email && <p className="mt-1 text-[#B91C1C]">{errors.email}</p>}
                        </div>

                        <div>
                            <div className="flex items-center justify-between">
                                <label htmlFor="password" className="font-bold uppercase">
                                    Contraseña
                                </label>
                                {canResetPassword && (
                                    <Link href={route('password.request')} className="underline">
                                        ¿Olvidaste tu clave?
                                    </Link>
                                )}
                            </div>
                            <input
                                id="password"
                                type="password"
                                required
                                autoComplete="current-password"
                                value={data.password}
                                onChange={(e) => setData('password', e.target.value)}
                                className="mt-1 w-full border border-[#0D0D0C] bg-[#EAE8E0] px-3 py-2 text-sm"
                            />
                            {errors.password && <p className="mt-1 text-[#B91C1C]">{errors.password}</p>}
                        </div>

                        <label className="flex items-center gap-2">
                            <input type="checkbox" checked={data.remember} onChange={(e) => setData('remember', e.target.checked)} />
                            <span>Mantener sesión abierta</span>
                        </label>

                        <BrushButton type="submit" disabled={processing} className="w-full py-3">
                            {processing ? 'INGRESANDO...' : 'INGRESAR'}
                        </BrushButton>
                    </form>

                    <p className="mt-5 text-center text-xs text-[#57564F]">
                        ¿Aún no tienes cuenta?{' '}
                        <Link href={route('register')} className="font-bold text-[#0D0D0C] uppercase underline">
                            Regístrate aquí
                        </Link>
                    </p>
                </div>
            </section>
        </UrbanStoreLayout>
    );
}
