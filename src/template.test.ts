import { readFileSync } from 'node:fs';

import { defineTemplate, formatCatalogue, parseManifest } from '@tyto/core';
import { compileTemplate } from '@tyto/template-kit/testing';
import { describe, expect, it } from 'vitest';

import { COLUMN, LAYOUTS, MARGIN, build } from './template.js';

/**
 * The composition's rules on the Scene: the formats it declares, the two pieces of external
 * art placed where the manifest's declaration sizes them, and every text inside its artwork.
 */

const read = (path: string): string => readFileSync(new URL(path, import.meta.url), 'utf8');

const manifest = parseManifest(read('../templates/arte-ilustrada/manifest.yaml'), 'manifest.yaml');
if (!manifest.ok) throw new Error(manifest.error.map((item) => item.message).join('\n'));
const template = defineTemplate(manifest.value, build);
const formats = formatCatalogue({
  grid: { w: 1080, h: 1350, kind: 'grid' },
  story: { w: 1080, h: 1920, kind: 'story' },
});

interface Placed {
  readonly kind: string;
  readonly name?: string;
  readonly x: number;
  readonly y: number;
  readonly w: number;
  readonly h: number;
}

/** Every node of a frame with its absolute place, read from the scene's JSON. */
function placed(node: unknown, x = 0, y = 0, found: Placed[] = []): Placed[] {
  if (typeof node !== 'object' || node === null) return found;
  const record = node as Record<string, unknown>;
  const transform = record['transform'] as { x?: number; y?: number } | undefined;
  const left = x + (transform?.x ?? 0);
  const top = y + (transform?.y ?? 0);
  const size = (record['size'] ?? record['box']) as { w?: number; h?: number } | undefined;
  if (typeof record['kind'] === 'string') {
    found.push({
      kind: record['kind'],
      ...(typeof record['name'] === 'string' ? { name: record['name'] } : {}),
      x: left,
      y: top,
      w: size?.w ?? 0,
      h: size?.h ?? 0,
    });
  }
  for (const child of (record['children'] as unknown[] | undefined) ?? []) {
    placed(child, left, top, found);
  }
  return found;
}

const brief = (body: string): string =>
  ['---', 'template: arte-ilustrada', 'formats: [grid, story]', '---', '', body, ''].join('\n');

async function frames(source: string) {
  const result = await compileTemplate({ brief: source, template, formats });
  if (!result.ok) throw new Error(result.error.map((item) => item.message).join('\n'));
  return result.value;
}

describe('arte-ilustrada', () => {
  it('renders a grid and a story, the formats it declares', async () => {
    const compiled = await frames(brief('::titulo\n  Um título'));

    expect(manifest.value.formats).toEqual(['grid', 'story']);
    expect(compiled.scene.artworks[0]?.frames.map((frame) => frame.format)).toEqual([
      'grid',
      'story',
    ]);
  });

  it('draws the background box over the whole format and the picture in the column', async () => {
    const compiled = await frames(brief('::titulo\n  Um título'));

    for (const frame of compiled.scene.artworks[0]!.frames) {
      const nodes = placed({ children: frame.children });
      const background = nodes.find((node) => node.name === 'external-art:fundo');
      const picture = nodes.find((node) => node.name === 'external-art:imagem');
      const layout = LAYOUTS[frame.format]!;

      expect(background).toMatchObject({ x: 0, y: 0, w: frame.size.w, h: frame.size.h });
      expect(picture).toMatchObject({ x: MARGIN, w: COLUMN, h: layout.picture });
    }
  });

  it('keeps the title and the painted picture in different top-level nodes', async () => {
    // A guide puts a node in the layer of its top-level ancestor (Tyto ADR 0220): a title in
    // the picture's group would be drawn in the guide's areas layer, not in its text layer.
    const compiled = await frames(brief('::titulo\n  Um título\n\n::texto\n  Uma linha.'));

    for (const frame of compiled.scene.artworks[0]!.frames) {
      const owner = (name: string): number =>
        frame.children.findIndex((child) =>
          placed({ children: [child] }).some((node) => node.name === name),
        );

      expect(owner('external-art:imagem')).toBeGreaterThanOrEqual(0);
      expect(owner('titulo')).toBeGreaterThanOrEqual(0);
      expect(owner('titulo')).not.toBe(owner('external-art:imagem'));
      expect(owner('texto')).not.toBe(owner('external-art:imagem'));
    }
  });

  it('keeps every text inside its artwork', async () => {
    const compiled = await frames(
      brief('::titulo\n  Uma tarde inteira\n  de **estudo guiado**\n\n::texto\n  Uma linha.'),
    );

    for (const frame of compiled.scene.artworks[0]!.frames) {
      const texts = placed({ children: frame.children }).filter((node) => node.kind === 'text');

      expect(texts.length).toBeGreaterThan(0);
      for (const text of texts) {
        expect(text.x).toBeGreaterThanOrEqual(0);
        expect(text.y).toBeGreaterThanOrEqual(0);
        expect(text.x + text.w).toBeLessThanOrEqual(frame.size.w);
        expect(text.y + text.h).toBeLessThanOrEqual(frame.size.h);
      }
    }
  });

  it('warns that the art is not painted yet, and never calls it a missing slot', async () => {
    const result = await compileTemplate({
      brief: brief('::titulo\n  Um título'),
      template,
      formats,
    });
    if (!result.ok) throw new Error(result.error.map((item) => item.message).join('\n'));
    const codes = result.diagnostics.map((item) => item.code);

    expect(codes).toContain('W_EXTERNAL_ART_MISSING');
    expect(codes).not.toContain('E_MISSING_REQUIRED_SLOT');
  });
});
