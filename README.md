# tyto-template-arte-ilustrada

`arte-ilustrada`, a [Tyto](https://github.com/rafaelsilvalor/tyto) code template in its own
repository: a post whose background and picture are painted outside Tyto, in a feed post
(1080×1350) and a story (1080×1920). Over the painted background it draws the logo, a title, the
painted picture, a line under it and the signature.

**This repository holds the composition only.** The logo and the signature are not here: Tyto
hands them to the template from the brand kit installed on the machine, and without one it draws
a placeholder (Tyto ADR 0063, ADR 0065). The painted art is never here either. The example brief
is invented copy.

## Install into Tyto

```
tyto plugin install git+https://github.com/rafaelsilvalor/tyto-template-arte-ilustrada.git
```

Tyto clones the default branch and never builds it, so `dist/index.js` is committed on `main`
and every release is a tag of it. To take a change pushed here, run the same command again:
installing a name that is already installed replaces it.

A pack brings templates and no formats. Copy `templates/formats.yaml` into the project that
renders `arte-ilustrada`, or merge its `grid` and `story` lines into the project's own. Then a
brief is:

```
---
template: arte-ilustrada
formats: [grid, story]
fundo: ./fundo.png
imagem: ./imagem.png
---

::titulo
  A title, with **a highlight**

::texto
  A line under the picture.
```

## The painted art

`fundo` and `imagem` are external art (Tyto ADR 0220): they are painted in another program, at
the size the manifest declares for each format.

| Slot     | Kind     | grid                             | story                            |
| -------- | -------- | -------------------------------- | -------------------------------- |
| `fundo`  | `full`   | 1080 × 1350                      | 1080 × 1920                      |
| `imagem` | `inline` | 920 wide, 560 tall to start from | 920 wide, 860 tall to start from |

**Until a file is there, each one is an outlined box** where it goes, and the render warns
`W_EXTERNAL_ART_MISSING`; it is never a missing slot. The desktop app's guide command writes a
layered PSD per format beside the cited file (`fundo.grid.guide.psd`), with the text and the
areas locked and an empty `arte` layer to paint on (Tyto ADR 0222). The art comes back as a PNG
per format beside the cited one (`fundo.grid.png`, `fundo.story.png`), or as a `.psd` read
through an installed image decoder (Tyto ADR 0223).

The picture takes the height it is painted at, up to 640 px in the grid and 980 in the story;
a taller one is fitted whole.

## What it may reach

| Permission        | Why                                                                            |
| ----------------- | ------------------------------------------------------------------------------ |
| `font:CircularXX` | The texts are placed by measuring CircularXX, a licensed face (Tyto ADR 0048). |

**The install asks for it once.** A face installed on the machine crosses to a plugin only
under this permission. Without it the render warns `W_PLUGIN_FONT_WITHHELD` and the texts are
placed from an estimate of their lines.

## What a configuration may change

`templates/arte-ilustrada/manifest.yaml` declares the colours as `values` (Tyto ADR 0153). A
value changes a colour, never which pieces an artwork draws. `engine` is `>=0.33`, the plugin
API this repository is built against.

## Development

`pnpm check` runs Prettier, the type checker, ESLint and the tests; `pnpm build` writes
`dist/index.js`, one ES module with every `@tyto` import inlined, which is committed and which
CI rebuilds and compares.

The template depends on Tyto's published contract, held by GitHub Packages under the owner's
scope (Tyto ADR 0149) and aliased in `package.json`: `@tyto/house-style` draws the logo and the
seal, `@tyto/template-kit` and `@tyto/core` are what the artworks are drawn with, and
`@tyto/plugin-api` is what loads them. The committed `.npmrc` names the scope only. GitHub asks
for a token with `read:packages` even for public packages, and it goes in your user-level
`~/.npmrc`:

```sh
gh auth refresh -s read:packages
echo '//npm.pkg.github.com/:_authToken=${NODE_AUTH_TOKEN}' >> ~/.npmrc
NODE_AUTH_TOKEN=$(gh auth token) pnpm install
```

The tests, all without Tyto:

- `src/template.test.ts`: the composition's rules on the scene — the formats it declares, the
  background's box over the whole format and the picture's in the column, every text inside its
  artwork, and art not painted yet warned about, never a missing slot.
- `tests/examples.test.ts`: the example brief compiled as Tyto compiles it, through
  `@tyto/template-kit/testing` (Tyto ADR 0152), against the HTML in `tests/__snapshots__/`.
- `tests/values.test.ts`: each declared value's default pinned to the one the code falls back
  to, and a colour set in a test found in the HTML.
- `tests/faces.test.ts`: the faces the manifest declares are the ones the example draws.
- `tests/plugin.test.ts`: the built `dist/index.js`, loaded through `@tyto/plugin-api/testing`
  (Tyto ADR 0150), drawing `arte-ilustrada` across the isolation protocol.

The `contract` workflow runs every day against the newest published contract, past the ranges
`package.json` asks for, so a Tyto release that breaks this template turns it red before
somebody installs it.
