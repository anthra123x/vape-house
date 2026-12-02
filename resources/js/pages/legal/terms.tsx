import { LimeHighlight } from '@/components/urban/UrbanPrimitives';
import { UrbanStoreLayout } from '@/layouts/UrbanStoreLayout';
import { SharedData } from '@/types';
import { Head, Link, usePage } from '@inertiajs/react';

export default function LegalTerms() {
    const { store } = usePage<SharedData>().props;

    return (
        <UrbanStoreLayout>
            <Head title="Términos y Condiciones" />

            <section className="mx-auto max-w-4xl px-4 py-12 sm:px-6 lg:px-8">
                <div className="border-2 border-[#0D0D0C] bg-[#F4F2EA] p-7 shadow-[8px_8px_0px_0px_#0D0D0C] sm:p-10">
                    <span className="bg-[#0D0D0C] px-2.5 py-1 text-[10px] font-bold tracking-[0.16em] text-[#C8DF2D] uppercase">
                        LEY 1480/2011 · LEY 2354/2024 · SIC RES. 106801/2025
                    </span>
                    <h1 className="font-display mt-3 text-4xl uppercase sm:text-5xl">
                        TÉRMINOS Y <LimeHighlight>CONDICIONES</LimeHighlight>
                    </h1>

                    <div className="mt-6 space-y-5 text-sm leading-relaxed text-[#2E2E2A]">
                        <section>
                            <h2 className="font-display text-xl text-[#0D0D0C] uppercase">1. Identificación del Proveedor (Art. 50 Ley 1480/2011)</h2>
                            <p className="mt-1">
                                Comercio electrónico operado por <strong>{store.legal.businessName}</strong> · NIT <strong>{store.legal.nit}</strong>{' '}
                                · Domicilio de notificaciones: {store.legal.address} · Correo:{' '}
                                <a href={`mailto:${store.legal.email}`} className="font-semibold underline">
                                    {store.legal.email}
                                </a>
                                .
                            </p>
                        </section>

                        <section>
                            <h2 className="font-display text-xl text-[#0D0D0C] uppercase">
                                2. Venta Exclusiva para Mayores de 18 Años (SIC Res. 106801/2025)
                            </h2>
                            <p className="mt-1">
                                De conformidad con la Ley 1335 de 2009 y la Ley 2354 de 2024, la venta de sistemas electrónicos de administración de
                                nicotina (SEAN/SSSN), vaporizadores y líquidos está estrictamente prohibida a menores de {store.minAge} años en
                                Colombia. Implementamos doble validación etaria: al ingresar al portal mediante fecha de nacimiento y en el checkout
                                con número de cédula (CC/CE/PPT) y validación física del documento original por parte de la transportadora al momento
                                de la entrega.
                            </p>
                        </section>

                        <section>
                            <h2 className="font-display text-xl text-[#0D0D0C] uppercase">3. Precios, IVA ({store.ivaRate}%) y Pagos</h2>
                            <p className="mt-1">
                                Todos los precios publicados están expresados en Pesos Colombianos (COP) e incluyen el IVA vigente del {store.ivaRate}
                                % (Artículo 468 del Estatuto Tributario), discriminado en el resumen de compra y comprobante de orden. El costo de
                                envío se calcula antes de confirmar el pedido según la transportadora elegida.
                            </p>
                        </section>

                        <section>
                            <h2 className="font-display text-xl text-[#0D0D0C] uppercase">4. Garantías, Retracto y Privacidad</h2>
                            <p className="mt-1">
                                Los dispositivos electrónicos cuentan con garantía legal por defectos de fábrica. Para conocer el procedimiento de{' '}
                                <Link href={route('legal.retract')} className="font-bold underline">
                                    Derecho de Retracto y Reversión del Pago
                                </Link>{' '}
                                o nuestra{' '}
                                <Link href={route('legal.privacy')} className="font-bold underline">
                                    Política de Tratamiento de Datos Personales
                                </Link>
                                , consulta los enlaces respectivos.
                            </p>
                        </section>
                    </div>
                </div>
            </section>
        </UrbanStoreLayout>
    );
}
