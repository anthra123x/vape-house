import { GoogleAuthButton } from '@/components/auth/GoogleAuthButton';
import { AUTH_INPUT_CLASS, AUTH_LABEL_CLASS, AuthPasswordField, UrbanAuthSplitShell } from '@/components/auth/UrbanAuthSplitShell';
import { UrbanStoreLayout } from '@/layouts/UrbanStoreLayout';
import { useStorefrontSession } from '@/lib/storefrontContext';
import { Head, Link, useForm, usePage } from '@inertiajs/react';
import { ArrowRight, Gift, ShieldCheck, Sparkles, Zap } from 'lucide-react';
import { FormEventHandler } from 'react';

interface LoginProps {
    status?: string;
    canResetPassword: boolean;
}

export default function Login({ status, canResetPassword }: LoginProps) {
    const pageErrors = (usePage().props as { errors?: Record<string, string> }).errors;
    const { store } = useStorefrontSession();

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

    const clubPerks = store.promotionsEnabled
        ? [
              { icon: Sparkles, label: 'Acumula puntos con cada pedido' },
              { icon: Gift, label: 'Cupones y regalos desbloqueables' },
              { icon: Zap, label: 'Direcciones guardadas y compra rápida' },
          ]
        : [
              { icon: ShieldCheck, label: `Verificación ${store.minAge}+ activa en tu cuenta` },
              { icon: Zap, label: 'Direcciones guardadas para envíos en Colombia' },
              { icon: Sparkles, label: 'Seguimiento directo de guías y pedidos' },
          ];

    return (
        <UrbanStoreLayout>
            <Head title="Iniciar Sesión" />

            <UrbanAuthSplitShell
                badgeText={`CLUB VAPRZ · ${store.minAge}+`}
                headlinePrefix="ENTRA AL"
                headlineHighlight="CLUB"
                asideCopy={
                    store.promotionsEnabled
                        ? 'Accede a tu cuenta para redimir puntos, aplicar códigos activos y seguir tus envíos en Colombia.'
                        : 'Ingresa a tu cuenta para gestionar direcciones en Colombia y seguir el estado de tus órdenes.'
                }
                mobileCopy={
                    store.promotionsEnabled
                        ? 'Inicia sesión para aplicar cupones, acumular puntos y desbloquear regalos.'
                        : 'Inicia sesión para gestionar tus direcciones y pedidos.'
                }
                perks={clubPerks}
                formEyebrow="Acceso de miembros"
                formTitle="Inicia sesión"
            >
                {status && (
                    <div className="mt-4 border border-[#C8DF2D]/40 bg-[#C8DF2D]/10 px-3.5 py-2.5 text-xs font-semibold text-[#C8DF2D]">{status}</div>
                )}

                <div className="mt-6">
                    <GoogleAuthButton label="CONTINUAR CON GOOGLE" variant="dark" error={pageErrors?.google} />
                </div>

                <div className="my-6 flex items-center gap-3 text-[10px] font-bold tracking-[0.18em] text-[#78756C] uppercase">
                    <span className="h-px flex-1 bg-white/10" />
                    <span>o con tu correo</span>
                    <span className="h-px flex-1 bg-white/10" />
                </div>

                <form onSubmit={submit} className="space-y-4">
                    <div>
                        <label htmlFor="email" className={AUTH_LABEL_CLASS}>
                            Correo electrónico
                        </label>
                        <input
                            id="email"
                            type="email"
                            required
                            autoComplete="email"
                            placeholder="tu@correo.com"
                            value={data.email}
                            onChange={(e) => setData('email', e.target.value)}
                            className={AUTH_INPUT_CLASS}
                        />
                        {errors.email && <p className="mt-1.5 text-xs text-red-400">{errors.email}</p>}
                    </div>

                    <AuthPasswordField
                        id="password"
                        label="Contraseña"
                        value={data.password}
                        onChange={(val) => setData('password', val)}
                        autoComplete="current-password"
                        error={errors.password}
                        labelRightSlot={
                            canResetPassword ? (
                                <Link
                                    href={route('password.request')}
                                    className="text-xs text-[#A6A49B] underline underline-offset-4 transition-colors hover:text-[#C8DF2D]"
                                >
                                    ¿Olvidaste tu clave?
                                </Link>
                            ) : null
                        }
                    />

                    <label className="flex cursor-pointer items-center gap-2.5 pt-1 text-xs text-[#B8B5AC]">
                        <input
                            type="checkbox"
                            checked={data.remember}
                            onChange={(e) => setData('remember', e.target.checked)}
                            className="h-4 w-4 cursor-pointer accent-[#C8DF2D] [color-scheme:dark]"
                        />
                        <span>Mantener sesión abierta</span>
                    </label>

                    <button
                        type="submit"
                        disabled={processing}
                        className="mt-2 inline-flex w-full cursor-pointer items-center justify-center gap-2 bg-[#C8DF2D] px-5 py-3.5 text-xs font-extrabold tracking-[0.16em] text-[#0D0D0C] uppercase transition-colors duration-200 hover:bg-[#D6EE36] disabled:cursor-not-allowed disabled:opacity-50"
                    >
                        <span>{processing ? 'INGRESANDO...' : 'INGRESAR'}</span>
                        <ArrowRight className="h-4 w-4" />
                    </button>
                </form>

                <p className="mt-6 border-t border-white/10 pt-5 text-center text-xs text-[#A6A49B]">
                    ¿Aún no tienes cuenta?{' '}
                    <Link href={route('register')} className="font-bold text-[#C8DF2D] uppercase underline underline-offset-4 hover:text-[#D6EE36]">
                        Regístrate aquí
                    </Link>
                </p>
            </UrbanAuthSplitShell>
        </UrbanStoreLayout>
    );
}
