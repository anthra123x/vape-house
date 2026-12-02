import { LimeHighlight } from '@/components/urban/UrbanPrimitives';
import { UrbanStoreLayout } from '@/layouts/UrbanStoreLayout';
import { SharedData } from '@/types';
import { Head, usePage } from '@inertiajs/react';

export default function LegalRetract() {
    const { store } = usePage<SharedData>().props;

    return (
        <UrbanStoreLayout>
            <Head title="Derecho de Retracto y Reversión" />

            <section className="mx-auto max-w-4xl px-4 py-12 sm:px-6 lg:px-8">
                <div className="border-2 border-[#0D0D0C] bg-[#F4F2EA] p-7 shadow-[8px_8px_0px_0px_#0D0D0C] sm:p-10">
                    <span className="bg-[#0D0D0C] px-2.5 py-1 text-[10px] font-bold tracking-[0.16em] text-[#C8DF2D] uppercase">
                        ESTATUTO DEL CONSUMIDOR · LEY 1480/2011 ART. 47 &amp; 51
                    </span>
                    <h1 className="font-display mt-3 text-4xl uppercase sm:text-5xl">
                        DERECHO DE <LimeHighlight>RETRACTO</LimeHighlight>
                    </h1>

                    <div className="mt-6 space-y-5 text-sm leading-relaxed text-[#2E2E2A]">
                        <section>
                            <h2 className="font-display text-xl text-[#0D0D0C] uppercase">1. Plazo y Condiciones (Art. 47 Ley 1480/2011)</h2>
                            <p className="mt-1">
                                En compras realizadas por comercio electrónico cuentas con un término máximo de{' '}
                                <strong>cinco (5) días hábiles</strong> contados a partir de la entrega del bien para ejercer el derecho de retracto.
                                El producto debe devolverse en las mismas condiciones en que se recibió, sin uso, con su empaque y sellos de seguridad
                                originales intactos. Los costos de transporte de devolución corren por cuenta del consumidor conforme a la ley.
                            </p>
                        </section>

                        <section>
                            <h2 className="font-display text-xl text-[#0D0D0C] uppercase">2. Exclusiones Sanitarias y Bienes de Uso Personal</h2>
                            <p className="mt-1">
                                Conforme al numeral 7 del artículo 47 de la Ley 1480 de 2011, no procede el retracto sobre productos de uso personal o
                                consumibles (e-liquids, sales de nicotina, cartuchos, resistencias o dispositivos desechables) cuyo sello de garantía
                                o empaque hermético haya sido abierto o manipulado, salvo reclamación por garantía de calidad o idoneidad.
                            </p>
                        </section>

                        <section>
                            <h2 className="font-display text-xl text-[#0D0D0C] uppercase">3. Reversión del Pago y Canal de Solicitud</h2>
                            <p className="mt-1">
                                Una vez recibido y verificado el producto en buen estado, {store.legal.businessName} (NIT {store.legal.nit}) realizará
                                la devolución del dinero dentro de los treinta (30) días calendario siguientes. Para radicar una solicitud de retracto
                                o reversión (Art. 51), escribe a{' '}
                                <a href={`mailto:${store.legal.email}`} className="font-semibold underline">
                                    {store.legal.email}
                                </a>{' '}
                                indicando tu número de orden.
                            </p>
                        </section>
                    </div>
                </div>
            </section>
        </UrbanStoreLayout>
    );
}
