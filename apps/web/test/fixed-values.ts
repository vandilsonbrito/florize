const COLOUR_NAMES = `
  aliceblue antiquewhite aqua aquamarine azure beige bisque black blanchedalmond blue blueviolet
  brown burlywood cadetblue chartreuse chocolate coral cornflowerblue cornsilk crimson cyan darkblue
  darkcyan darkgoldenrod darkgray darkgreen darkgrey darkkhaki darkmagenta darkolivegreen darkorange
  darkorchid darkred darksalmon darkseagreen darkslateblue darkslategray darkslategrey darkturquoise
  darkviolet deeppink deepskyblue dimgray dimgrey dodgerblue firebrick floralwhite forestgreen fuchsia
  gainsboro ghostwhite gold goldenrod gray green greenyellow grey honeydew hotpink indianred indigo
  ivory khaki lavender lavenderblush lawngreen lemonchiffon lightblue lightcoral lightcyan
  lightgoldenrodyellow lightgray lightgreen lightgrey lightpink lightsalmon lightseagreen lightskyblue
  lightslategray lightslategrey lightsteelblue lightyellow lime limegreen linen magenta maroon
  mediumaquamarine mediumblue mediumorchid mediumpurple mediumseagreen mediumslateblue
  mediumspringgreen mediumturquoise mediumvioletred midnightblue mintcream mistyrose moccasin
  navajowhite navy oldlace olive olivedrab orange orangered orchid palegoldenrod palegreen
  paleturquoise palevioletred papayawhip peachpuff peru pink plum powderblue purple rebeccapurple red
  rosybrown royalblue saddlebrown salmon sandybrown seagreen seashell sienna silver skyblue slateblue
  slategray slategrey snow springgreen steelblue tan teal thistle tomato turquoise violet wheat white
  whitesmoke yellow yellowgreen`;

const COLOUR = new RegExp(
  [
    '#[0-9a-f]{3,8}\\b',
    '\\b(rgba?|hsla?|hwb|lab|lch|oklab|oklch|color)\\(',
    // Not part of a longer name, as in `var(--red-text)`, nor the function `tan()`.
    `(?<![\\w-])(${COLOUR_NAMES.trim().split(/\s+/).join('|')})(?![\\w(-])`,
  ].join('|'),
  'i',
);
// In these, a word is a name chosen by the author.
const WITH_FREE_NAMES = /^(grid|animation|composes)/;
const SPACE =
  /^(margin|padding|(row-|column-)?gap|inset|top|right|bottom|left|scroll-(margin|padding))/;
const RADIUS = /^border.*radius$/;
const LENGTH = /(?<![\w.-])-?(\d*\.?\d+)(px|rem)\b/g;
const PX_PER_REM = 16;

export interface Scale {
  spaces: number[];
  radii: number[];
}

/** The sizes that have a token, in pixels. */
export function readScale(tokens: string): Scale {
  const read = (name: string) =>
    [...tokens.matchAll(new RegExp(`--${name}-[\\w-]+:\\s*(\\d+)px`, 'g'))].map((match) =>
      Number(match[1]),
    );
  return { spaces: read('espaco'), radii: read('raio') };
}

/** The declarations that write a colour, a font, or a space or radius of the scale by hand. */
export function findFixedValues(css: string, scale: Scale): string[] {
  const code = css.replace(/\/\*[\s\S]*?\*\//g, '');
  // Followed by `;` or `}`: what comes before `{` is a selector, as in `a:hover`.
  const declarations = code.matchAll(/(?<=[{;]\s*)([\w-]+)\s*:\s*([^;{}]+)(?=[;}])/g);
  return [...declarations]
    .map(([, property = '', value = '']) => ({ property, value: value.trim() }))
    .filter(({ property, value }) => isFixed(property, value, scale))
    .map(({ property, value }) => `${property}: ${value}`);
}

/** The colours written by hand in the code of a component, as in `fill="#fff"`. */
export function findFixedColours(tsx: string): string[] {
  const code = tsx.replace(/\/\*[\s\S]*?\*\/|(?<!:)\/\/.*/g, '');
  return [...code.matchAll(new RegExp(COLOUR, 'gi'))].map(([colour]) => colour);
}

function isFixed(property: string, value: string, { spaces, radii }: Scale): boolean {
  if (property === 'font-family') return !/^(inherit|var\(--font-sans\))$/.test(value);
  if (property === 'font') return value !== 'inherit' && !/ var\(--font-sans\)$/.test(value);
  if (SPACE.test(property)) return hasLengthOf(spaces, value);
  if (RADIUS.test(property)) return hasLengthOf(radii, value);
  // The text of `content` and the address of `url()` are not colours.
  const words = value.replace(/"[^"]*"|'[^']*'|url\([^)]*\)/g, '');
  return !WITH_FREE_NAMES.test(property) && COLOUR.test(words);
}

function hasLengthOf(sizes: number[], value: string): boolean {
  return [...value.matchAll(LENGTH)].some(([, number, unit]) =>
    sizes.includes(Number(number) * (unit === 'rem' ? PX_PER_REM : 1)),
  );
}
