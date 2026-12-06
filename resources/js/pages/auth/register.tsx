import { GoogleAuthButton } from '@/components/auth/GoogleAuthButton';
import { AUTH_INPUT_CLASS, AUTH_LABEL_CLASS, AuthPasswordField, UrbanAuthSplitShell } from '@/components/auth/UrbanAuthSplitShell';
import { UrbanDatePicker } from '@/components/urban/UrbanDatePicker';
import { UrbanStoreLayout } from '@/layouts/UrbanStoreLayout';
import { SharedData } from '@/types';
import { Head, Link, useForm, usePage } from '@inertiajs/react';
import { ArrowRight, Gift, ShieldCheck, Sparkles, Zap } from 'lucide-react';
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

    const registerPerks = store.promotionsEnabled
        ? [
              { icon: Sparkles, label: 'Bono y acumulación de puntos desde tu primera orden' },
              { icon: Gift, label: 'Acceso directo a cupones y regalos automáticos' },
              { icon: ShieldCheck, label: `Registro verificado para mayores de ${store.minAge} años` },
          ]
        : [
              { icon: ShieldCheck, label: `Validación exclusiva para mayores de ${store.minAge} años` },
              { icon: Zap, label: 'Guarda direcciones en Colombia para comprar más rápido' },
              { icon: Sparkles, label: 'Historial completo y seguimiento de tus pedidos' },
          ];

    return (
        <UrbanStoreLayout>
            <Head title="Crear Cuenta 18+" />

            <UrbanAuthSplitShell
                containerClassName="lg:max-w-5xl"
                badgeText={`REGISTRO ${store.minAge}+ · COLOMBIA`}
                headlinePrefix="CREA TU"
                headlineHighlight="CUENTA"
                asideCopy={
                    store.promotionsEnabled
                        ? `Únete al Club VAPRZ para mayores de ${store.minAge} años. Accede a historial de órdenes, cupones y puntos.`
                        : `Registro exclusivo para mayores de ${store.minAge} años en Colombia. Administra tus direcciones y pedidos.`
                }
                mobileCopy={`Registro exclusivo para mayores de ${store.minAge} años en Colombia.`}
                perks={registerPerks}
                formEyebrow="Nuevo miembro"
                formTitle="Completa tu registro"
            >
                <div className="mt-6">
                    <GoogleAuthButton label="REGISTRARME CON GOOGLE" variant="dark" error={pageErrors?.google} />
                </div>

                <div className="my-6 flex items-center gap-3 text-[10px] font-bold tracking-[0.18em] text-[#78756C] uppercase">
                    <span className="h-px flex-1 bg-white/10" />
                    <span>o crea tu clave</span>
                    <span className="h-px flex-1 bg-white/10" />
                </div>

                <form onSubmit={submit} className="space-y-4">
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                        <div>
                            <label htmlFor="name" className={AUTH_LABEL_CLASS}>
                                Nombre completo
                            </label>
                            <input
                                id="name"
                                type="text"
                                required
                                autoComplete="name"
                                placeholder="Mateo Rojas"
                                value={data.name}
                                onChange={(e) => setData('name', e.target.value)}
                                className={AUTH_INPUT_CLASS}
                            />
                            {errors.name && <p className="mt-1.5 text-xs text-red-400">{errors.name}</p>}
                        </div>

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
                    </div>

                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                        <div>
                            <label htmlFor="phone" className={AUTH_LABEL_CLASS}>
                                Celular (opcional)
                            </label>
                            <input
                                id="phone"
                                type="text"
                                value={data.phone}
                                onChange={(e) => setData('phone', e.target.value)}
                                placeholder="300 000 0000"
                                className={AUTH_INPUT_CLASS}
                            />
                        </div>
                        <div>
                            <label htmlFor="birth_date" className={AUTH_LABEL_CLASS}>
                                Nacimiento ({store.minAge}+) *
                            </label>
                            <UrbanDatePicker
                                id="birth_date"
                                value={data.birth_date}
                                onChange={(val) => setData('birth_date', val)}
                                required
                                align="right"
                                variant="dark"
                                className="mt-1.5"
                            />
                            {errors.birth_date && <p className="mt-1.5 text-xs text-red-400">{errors.birth_date}</p>}
                        </div>
                    </div>

                    <div className="grid grid-cols-3 gap-3">
                        <div>
                            <label htmlFor="document_type" className={AUTH_LABEL_CLASS}>
                                Tipo doc.
                            </label>
                            <select
                                id="document_type"
                                value={data.document_type}
                                onChange={(e) => setData('document_type', e.target.value)}
                                className={`${AUTH_INPUT_CLASS} px-2.5 [color-scheme:dark]`}
                            >
                                <option value="CC">CC</option>
                                <option value="CE">CE</option>
                                <option value="PPT">PPT</option>
                                <option value="PAS">PAS</option>
                            </select>
                        </div>
                        <div className="col-span-2">
                            <label htmlFor="document_id" className={AUTH_LABEL_CLASS}>
                                Cédula / Doc. (opcional)
                            </label>
                            <input
                                id="document_id"
                                type="text"
                                value={data.document_id}
                                onChange={(e) => setData('document_id', e.target.value)}
                                placeholder="1020304050"
                                className={AUTH_INPUT_CLASS}
                            />
                            {errors.document_id && <p className="mt-1.5 text-xs text-red-400">{errors.document_id}</p>}
                        </div>
                    </div>

                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                        <AuthPasswordField
                            id="password"
                            label="Contraseña"
                            value={data.password}
                            onChange={(val) => setData('password', val)}
                            autoComplete="new-password"
                            error={errors.password}
                        />
                        <AuthPasswordField
                            id="password_confirmation"
                            label="Confirmar contraseña"
                            value={data.password_confirmation}
                            onChange={(val) => setData('password_confirmation', val)}
                            autoComplete="new-password"
                            error={errors.password_confirmation}
                        />
                    </div>

                    <div>
                        <label className="flex cursor-pointer items-start gap-2.5 pt-1 text-[11px] leading-snug text-[#B8B5AC]">
                            <input
                                type="checkbox"
                                checked={data.accept_privacy}
                                onChange={(e) => setData('accept_privacy', e.target.checked)}
                                className="mt-0.5 h-4 w-4 shrink-0 cursor-pointer accent-[#C8DF2D] [color-scheme:dark]"
                            />
                            <span>
                                Autorizo el tratamiento de mis datos personales según la{' '}
                                <Link
                                    href={route('legal.privacy')}
                                    className="font-bold text-[#C8DF2D] underline underline-offset-4 hover:text-[#D6EE36]"
                                >
                                    Política de Privacidad
                                </Link>{' '}
                                y acepto los{' '}
                                <Link
                                    href={route('legal.terms')}
                                    className="font-bold text-[#C8DF2D] underline underline-offset-4 hover:text-[#D6EE36]"
                                >
                                    Términos y Condiciones
                                </Link>
                                .
                            </span>
                        </label>
                        {errors.accept_privacy && <p className="mt-1.5 text-xs text-red-400">{errors.accept_privacy}</p>}
                    </div>

                    <button
                        type="submit"
                        disabled={processing}
                        className="mt-2 inline-flex w-full cursor-pointer items-center justify-center gap-2 bg-[#C8DF2D] px-5 py-3.5 text-xs font-extrabold tracking-[0.16em] text-[#0D0D0C] uppercase transition-colors duration-200 hover:bg-[#D6EE36] disabled:cursor-not-allowed disabled:opacity-50"
                    >
                        <span>{processing ? 'CREANDO...' : 'CREAR CUENTA'}</span>
                        <ArrowRight className="h-4 w-4" />
                    </button>
                </form>

                <p className="mt-6 border-t border-white/10 pt-5 text-center text-xs text-[#A6A49B]">
                    ¿Ya tienes cuenta?{' '}
                    <Link href={route('login')} className="font-bold text-[#C8DF2D] uppercase underline underline-offset-4 hover:text-[#D6EE36]">
                        Inicia sesión
                    </Link>
                </p>
            </UrbanAuthSplitShell>
        </UrbanStoreLayout>
    );
}
