/**
 * `arte-ilustrada` — a post whose background and picture are painted outside Tyto.
 *
 * From the back: the background (`fundo`), art painted in another program at the format's
 * size (Tyto ADR 0220, `full`); the logo at the top; a column with the title, the picture
 * (`imagem`, painted outside Tyto as wide as the column, `inline`) and a line under it; the
 * brand kit's signature at the foot; the house's seal under the grid's foot.
 *
 * Both pictures are placed as any picture is, by the size their refs carry (Tyto ADR 0158).
 * With no file yet the refs are placeholders sized from the manifest's declaration, and Tyto
 * draws each as an outlined box here; the app's guide command writes the layered PSD a person
 * paints over.
 *
 * Every element is a piece of `@tyto/template-kit` or `@tyto/house-style` (Tyto ADR 0230). The
 * logo and the signature are the brand kit's (Tyto ADR 0063), a placeholder without one; every
 * colour is a declared value (Tyto ADR 0153).
 */

import { colorValue, frame, solid } from '@tyto/core/template';
import { drawLogo, sealOf, signatureOf } from '@tyto/house-style';
import {
  anchorOf,
  at,
  barePicture,
  reportOverflow,
  richTextOf,
  sealed,
  signatureLine,
  grownTextIn,
} from '@tyto/template-kit';

import type { AssetRef, TemplateBuild, TemplateContext } from '@tyto/core';
import type { NodeDraft } from '@tyto/core/template';
import type { Block } from '@tyto/template-kit';

/* ------------------------------------------------------------------------- the tokens -- */

/** The colours a configuration may change, by declared value name. */
export const COLOR_DEFAULTS = {
  /** The paper under the background, seen only where the painted art is transparent. */
  paper: '#f4f1ea',
  titulo: '#1f1f1f',
  texto: '#3a3a3a',
  assinatura: '#3a3a3a',
  /** The logo's two tones: the kit's primary, then its secondary. */
  logo: '#1f1f1f',
  'logo-shade': '#5a5a5a',
} as const;

type ColorName = keyof typeof COLOR_DEFAULTS;

const FACE = { family: 'CircularXX', source: 'system' } as const;
const LIGHT = 300;
const BOLD = 700;

/** The column every text and the picture share: the formats' width less two margins. */
export const MARGIN = 80;
export const COLUMN = 920;

const TITLE = { size: 64, lineHeight: 1.1 } as const;
const BODY = { size: 30, lineHeight: 1.3 } as const;
const SIGNATURE_SIZE = 24;
const LOGO_HEIGHT = 64;
const GAP = 40;

/**
 * Where each format puts its pieces, from the top and from the foot. The story keeps clear of
 * the bands the app's own chrome covers at its top and foot.
 */
export const LAYOUTS: Readonly<
  Record<
    string,
    {
      readonly logoTop: number;
      readonly columnTop: number;
      /** From the page's foot up to the signature's capitals. */
      readonly signatureFromFoot: number;
      /** The picture's height when its ref carries none: the declared suggestion. */
      readonly picture: number;
      /** The tallest the painted picture may be before it is fitted whole. */
      readonly pictureCap: number;
    }
  >
> = {
  grid: { logoTop: 80, columnTop: 200, signatureFromFoot: 72, picture: 560, pictureCap: 640 },
  story: { logoTop: 220, columnTop: 380, signatureFromFoot: 260, picture: 860, pictureCap: 980 },
};

/* --------------------------------------------------------------------------- the build -- */

export const build: TemplateBuild = (context: TemplateContext) => {
  const ink = (name: ColorName): string => colorValue(context, name, COLOR_DEFAULTS[name]);
  const layout = LAYOUTS[context.format] ?? LAYOUTS['grid']!;
  // The house's seal, the brief's `selo`, under the grid's foot (TYTO-201): the signature and
  // the column's room rise by its band.
  const page = sealed(context.size, sealOf(context));
  const signatureCapTop = page.size.h - layout.signatureFromFoot;

  const children: NodeDraft[] = [];
  const background = imageOf(context, 'fundo');
  if (background !== undefined) children.push(at(0, 0, fullBleed(background, context.size)));

  children.push(
    at(
      MARGIN,
      layout.logoTop,
      drawLogo(context.brand, LOGO_HEIGHT, { primary: ink('logo'), secondary: ink('logo-shade') }),
    ),
  );

  // The column's pieces are placed one under the next but each at the frame's top level, never
  // in one group: a guide puts a node in the layer of its top-level ancestor (Tyto ADR 0220),
  // so a group holding the painted picture would carry the title into the picture's layer.
  let top = layout.columnTop;
  for (const item of columnItems(context, ink, layout)) {
    children.push(at(MARGIN, top, item));
    top += item.height + GAP;
  }
  reportOverflow(context.report, top - GAP, signatureCapTop - GAP);

  const signature = signatureLine(
    signatureOf(context.brand),
    { width: COLUMN, height: Infinity },
    { font: FACE, weight: LIGHT, color: ink('assinatura') },
    { size: SIGNATURE_SIZE, align: 'left' },
    { name: 'assinatura' },
  );
  children.push(at(MARGIN, signatureCapTop - anchorOf(signature).capTop, signature));

  return frame({
    format: context.format,
    size: context.size,
    idPrefix: context.idPrefix,
    background: solid(ink('paper')),
    children: [...children, ...page.seal],
  });
};

/* ------------------------------------------------------------------------- the pieces -- */

/** The image a slot holds, or nothing. */
function imageOf(context: TemplateContext, name: string): AssetRef | undefined {
  const value = context.slots[name]?.value;
  return value?.kind === 'image' ? value.asset : undefined;
}

/** The background over the whole format, covering it at the format's own shape. */
function fullBleed(asset: AssetRef, size: { readonly w: number; readonly h: number }): Block {
  const shape = size.w / size.h;
  return barePicture(
    asset,
    { width: size.w, height: size.h },
    { widest: shape, tallest: shape, fallback: shape, fit: 'cover' },
    { name: 'fundo' },
  );
}

/** The column's pieces, top to bottom: the title, the picture, the line under it. */
function columnItems(
  context: TemplateContext,
  ink: (name: ColorName) => string,
  layout: (typeof LAYOUTS)[string],
): Block[] {
  const room = { width: COLUMN, height: Infinity };
  const items: Block[] = [
    grownTextIn(
      richTextOf(context, 'titulo') ?? [],
      room,
      { font: FACE, size: TITLE.size, weight: BOLD, color: ink('titulo') },
      { lineHeight: TITLE.lineHeight },
      { measure: context.measure, text: { name: 'titulo' } },
    ),
  ];

  const picture = imageOf(context, 'imagem');
  if (picture !== undefined) {
    items.push(
      barePicture(
        picture,
        { width: COLUMN, height: layout.pictureCap },
        {
          widest: 3,
          tallest: COLUMN / layout.pictureCap,
          fallback: COLUMN / layout.picture,
          fit: 'auto',
        },
        { name: 'imagem' },
      ),
    );
  }

  const body = richTextOf(context, 'texto');
  if (body !== undefined) {
    items.push(
      grownTextIn(
        body,
        room,
        { font: FACE, size: BODY.size, weight: LIGHT, color: ink('texto') },
        { lineHeight: BODY.lineHeight },
        { measure: context.measure, text: { name: 'texto' } },
      ),
    );
  }
  return items;
}
