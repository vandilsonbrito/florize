import type { StaticImageData } from 'next/image';
import icone from './florize-icone.svg';
import negativo from './florize-negativo.svg';
import principal from './florize-principal.svg';
import simbolo from './florize-simbolo.svg';

type Variant = 'principal' | 'negativo' | 'simbolo' | 'icone';

const FILES: Record<Variant, StaticImageData> = { principal, negativo, simbolo, icone };

export interface LogoProps {
  variant: Variant;
  /** In pixels. */
  height: number;
  alt?: string;
}

/** `principal` on light backgrounds, `negativo` on rosa-antigo or tinta. Not below 24 px of height. */
export function Logo({ variant, height, alt = 'Florize' }: LogoProps) {
  const file = FILES[variant];
  const width = Math.round((height * file.width) / file.height);
  // eslint-disable-next-line @next/next/no-img-element -- next/image has nothing to improve in an SVG
  return <img src={file.src} alt={alt} width={width} height={height} />;
}
