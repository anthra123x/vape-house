import { LimeHighlight } from '@/components/urban/UrbanPrimitives';
import { UrbanStoreLayout } from '@/layouts/UrbanStoreLayout';
import { SharedData } from '@/types';
import { Head, usePage } from '@inertiajs/react';

export default function LegalPrivacy() {
    const { store } = usePage<SharedData>().props;

    return (
        <UrbanStoreLayout>
            <Head title="Política de Privacidad y Habeas Data" />

            <section className="mx-auto max-w-4xl px-4 py-12 sm:px-6 lg:px-8">
                <div className="border-2 border-[#0D0D0C] bg-[#F4F2EA] p-7 shadow-[8px_8px_0px_0px_#0D0D0C] sm:p-10">
                    <span className="bg-[#0D0D0C] px-2.5 py-1 text-[10px] font-bold tracking-[0.16em] text-[#C8DF2D] uppercase">
                        LEY 1581 DE 2012 · DECRETO 1377 DE 2013
                    </span>
                    <h1 className="font-display mt-3 text-4xl uppercase sm:text-5xl">
                        POLÍTICA DE <LimeHighlight>PRIVACIDAD</LimeHighlight>
                    </h1>

                    <div className="mt-6 space-y-5 text-sm leading-relaxed text-[#2E2E2A]">
                        <section>
                            <h2 className="font-display text-xl text-[#0D0D0C] uppercase">1. Responsable del Tratamiento</h2>
                            <p className="mt-1">
                                <strong>{store.legal.businessName}</strong> (NIT {store.legal.nit}), con domicilio en {store.legal.address} y canal
                                oficial{' '}
                                <a href={`mailto:${store.legal.email}`} className="font-semibold underline">
                                    {store.legal.email}
                                </a>
                                .
                            </p>
                        </section>

                        <section>
                            <h2 className="font-display text-xl text-[#0D0D0C] uppercase">2. Finalidades de los Datos Recolectados</h2>
                            <ul className="mt-1 list-disc space-y-1.5 pl-5">
                                <li>Validación obligatoria de mayoría de edad ({store.minAge}+) mediante fecha de nacimiento y documento (CC/CE).</li>
                                <li>
                                    Gestión de pedidos, facturación, despacho con transportadoras colombianas y verificación presencial de identidad.
                                </li>
                                <li>Notificaciones transaccionales sobre estado de órdenes, guías de envío y soporte postventa.</li>
                            </ul>
                        </section>

                        <section>
                            <h2 className="font-display text-xl text-[#0D0D0C] uppercase">3. Derechos del Titular (ARCO)</h2>
                            <p className="mt-1">
                                Como titular puedes conocer, actualizar, rectificar y suprimir tus datos personales o revocar la autorización en
                                cualquier momento escribiendo a{' '}
                                <a href={`mailto:${store.legal.email}`} className="font-semibold underline">
                                    {store.legal.email}
                                </a>{' '}
                                o eliminando tu cuenta desde la sección de perfil.
                            </p>
                        </section>
                    </div>
                </div>
            </section>
        </UrbanStoreLayout>
    );
}
