# Put the site online

Deploy the contents of `rebuild/`. There is nothing to build and no secret to set. All addresses inside the site are relative, so it also works in a subfolder.

Before you publish, set the link preview picture to a full address, because social apps do not accept relative ones. In `rebuild/index.html` change `media/share.jpg` in the `og:image` line to `https://your-address/media/share.jpg`.

## GitHub Pages

1. Create a repository and push this project.
2. Add `.github/workflows/pages.yml`:

```yaml
name: Pages
on: { push: { branches: [main] } }
permissions: { contents: read, pages: write, id-token: write }
jobs:
  deploy:
    runs-on: ubuntu-latest
    environment: { name: github-pages, url: "${{ steps.d.outputs.page_url }}" }
    steps:
      - uses: actions/checkout@v4
      - uses: actions/upload-pages-artifact@v3
        with: { path: rebuild }
      - id: d
        uses: actions/deploy-pages@v4
```

3. In the repository open Settings, Pages, and choose GitHub Actions as the source.

## Vercel

Import the repository. Choose Other as the framework, leave the build command empty, and set the output directory to `rebuild`. From a terminal: `npx vercel rebuild`.

## Netlify

Drag the `rebuild` folder onto the Netlify Drop page, or connect the repository with an empty build command and `rebuild` as the publish directory.

## Good to know

- AR on Android and the Share button need `https`. All three hosts provide it.
- The files have no version in their names. If you set long cache times, set them for `media/`, `fonts/` and `vendor/` only.
- Some hosts limit the number of files or refuse `.glb`. `python tools/pack.py rebuild packed` makes a version with about 100 files.
