import { HeroStatueVape } from '@/components/storefront/HeroStatueVape';
import { AcidAsterisk, BrushLink, HandUnderline, LimeHighlight, TapeStrip } from '@/components/urban/UrbanPrimitives';
import { Link } from '@inertiajs/react';

interface HomeHeroSectionProps {
    isAuthenticated: boolean;
    promotionsEnabled: boolean;
}

export function HomeHeroSection({ isAuthenticated, promotionsEnabled }: HomeHeroSectionProps) {
    return (
        <section className="relative overflow-hidden pt-8 pb-12 sm:pt-12 sm:pb-16">
            <div className="mx-auto grid max-w-7xl items-center gap-10 px-4 sm:px-6 lg:grid-cols-12 lg:px-8">
                <div className="lg:col-span-6">
                    <h1 className="anim-hero-enter font-display text-6xl leading-[0.92] tracking-tight text-[#0D0D0C] uppercase sm:text-7xl xl:text-[5.25rem]">
                        <span className="block">VAPERS DE</span>
                        <span className="mt-1 block">
                            <LimeHighlight animate>OTRO NIVEL</LimeHighlight>
                        </span>
                        <span className="mt-1 block">EN TODA</span>
                        <span className="mt-1 flex items-center gap-3">
                            <span>COLOMBIA</span>
                            <AcidAsterisk className="h-11 w-11 sm:h-14 sm:w-14" />
                        </span>
                    </h1>

                    <p className="anim-hero-delay-1 mt-6 max-w-md text-base leading-relaxed text-[#2F2E2A]">
                        Desechables de alto puff, pods metálicos y sales originales en Colombia.{' '}
                        {promotionsEnabled ? (
                            <>
                                Activa tu cuenta para desbloquear{' '}
                                <span className="relative inline-block font-bold text-[#0D0D0C]">
                                    cupones, regalos y puntos
                                    <HandUnderline className="absolute -bottom-1.5 left-0" />
                                </span>{' '}
                                en cada pedido.
                            </>
                        ) : (
                            'Catálogo regulado 18+ con IVA incluido y verificación de documento al entregar.'
                        )}
                    </p>

                    <div className="anim-hero-delay-2 mt-8 flex flex-wrap items-center gap-4">
                        <BrushLink href={route('catalog.index')}>EXPLORAR CATÁLOGO</BrushLink>
                        {!isAuthenticated && (
                            <Link
                                href={route('register')}
                                className="border-b-2 border-[#0D0D0C] pb-0.5 text-xs font-bold tracking-[0.14em] text-[#0D0D0C] uppercase hover:text-[#57564F]"
                            >
                                {promotionsEnabled ? 'CREAR CUENTA Y GANAR PUNTOS' : 'CREAR CUENTA 18+'}
                            </Link>
                        )}
                    </div>
                </div>

                <div className="relative lg:col-span-6">
                    <div className="anim-collage-enter relative mx-auto max-w-[405px]">
                        <div className="anim-collage-scrap absolute -bottom-3 -left-4 z-20 hidden -rotate-6 border border-white/20 bg-[#0D0D0C] p-3.5 text-[#EAE8E0] shadow-xl sm:block">
                            <TapeStrip className="absolute -top-2 left-4 rotate-3" />
                            <p className="font-display text-lg leading-tight tracking-wide text-[#C8DF2D] uppercase">
                                VAPOR IS
                                <br />A CULTURE
                            </p>
                            <p className="mt-1 text-[10px] font-semibold tracking-widest text-[#A6A49B] uppercase">ENVÍOS COLOMBIA · COP</p>
                        </div>

                        <HeroStatueVape />
                    </div>
                </div>
            </div>
        </section>
    );
}
