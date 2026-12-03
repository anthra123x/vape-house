import { HeroStatueVape } from '@/components/storefront/HeroStatueVape';
import { AcidAsterisk, BrushLink, HandUnderline, LimeHighlight, TapeStrip, WallInkCoil } from '@/components/urban/UrbanPrimitives';
import { Link } from '@inertiajs/react';

interface HomeHeroSectionProps {
    isAuthenticated: boolean;
    promotionsEnabled: boolean;
}

export function HomeHeroSection({ isAuthenticated, promotionsEnabled }: HomeHeroSectionProps) {
    return (
        <section className="relative overflow-x-clip pt-8 pb-6 sm:pt-12 sm:pb-4">
            <div className="mx-auto grid max-w-7xl items-center gap-10 px-4 sm:px-6 lg:grid-cols-12 lg:px-8">
                <div className="relative lg:col-span-6 lg:pb-10">
                    <h1 className="anim-hero-enter wall-ink font-display text-6xl leading-[0.92] tracking-tight text-[#0D0D0C] uppercase sm:text-7xl xl:text-[5.25rem]">
                        <span className="block">VAPERS DE</span>
                        <span className="mt-1 block">
                            <LimeHighlight animate blendMultiply={false}>
                                OTRO NIVEL
                            </LimeHighlight>
                        </span>
                        <span className="mt-1 block">EN TODA</span>
                        <span className="mt-1 flex items-center gap-3">
                            <span>COLOMBIA</span>
                            <AcidAsterisk className="h-11 w-11 sm:h-14 sm:w-14" />
                        </span>
                    </h1>

                    <p className="anim-hero-delay-1 wall-ink mt-6 max-w-md text-base leading-relaxed text-[#252420]">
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

                    <div className="anim-hero-delay-2 relative mt-8 flex flex-wrap items-center gap-4">
                        <BrushLink href={route('catalog.index')}>EXPLORAR CATÁLOGO</BrushLink>
                        {!isAuthenticated && (
                            <Link
                                href={route('register')}
                                className="wall-ink border-b-2 border-[#0D0D0C] pb-0.5 text-xs font-bold tracking-[0.14em] text-[#0D0D0C] uppercase hover:text-[#57564F]"
                            >
                                {promotionsEnabled ? 'CREAR CUENTA Y GANAR PUNTOS' : 'CREAR CUENTA 18+'}
                            </Link>
                        )}
                        <WallInkCoil className="wall-ink ml-auto hidden xl:block" />
                    </div>
                </div>

                <div className="relative lg:col-span-6 lg:-mb-10">
                    <div className="anim-collage-enter relative mx-auto max-w-[405px]">
                        {/* Feathered neon-lime acrylic paint stroke brushed behind collage edge */}
                        <svg
                            viewBox="0 0 220 260"
                            aria-hidden="true"
                            className="wall-ink pointer-events-none absolute -top-2 -right-5 z-0 h-52 w-40 rotate-6"
                        >
                            <path
                                fill="#C8DF2D"
                                opacity="0.82"
                                d="M48,18 C92,8 148,12 192,26 C204,42 198,64 206,82 C214,104 200,132 208,162 C210,192 194,218 184,234 C146,246 98,238 56,242 C32,226 38,188 28,154 C20,122 36,84 26,52 Z"
                            />
                            <path
                                fill="#C8DF2D"
                                opacity="0.52"
                                d="M188,12 L212,18 L199,32 Z M32,232 L54,248 L40,254 Z M198,176 L216,184 L204,196 Z"
                            />
                        </svg>

                        <HeroStatueVape />

                        <div className="anim-collage-scrap absolute -bottom-1 -left-4 z-30 hidden -rotate-6 sm:block">
                            <TapeStrip className="absolute -top-2 left-4 z-20 rotate-3" />
                            <div className="urban-torn-card urban-grain-dark p-3.5 text-[#EAE8E0]">
                                <p className="font-display text-lg leading-tight tracking-wide text-[#C8DF2D] uppercase">
                                    VAPOR IS
                                    <br />A CULTURE
                                </p>
                                <p className="mt-1 text-[10px] font-semibold tracking-widest text-[#A6A49B] uppercase">ENVÍOS COLOMBIA · COP</p>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </section>
    );
}
