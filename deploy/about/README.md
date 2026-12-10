# About page

The Russian and English templates share styles, the collage renderer and its
layout. The app route serves the generated pages from the server's link-only
store and selects the file for the request's language.

```sh
node deploy/about/build.mjs "$BOKS_ABOUT_ASSET_PREFIX" /tmp/boks-about
```

Set `BOKS_ABOUT_ASSET_PREFIX` to the same-origin folder used by the current
collage, in the form `/l/<folder-token>/f/`. Keep the token, the generated
HTML and the authors' artwork in the link-only store. The build uses the
tracked Source Serif 4 files and needs only Node. `collage-assets.sha256`
identifies the WebP files that accompany this version.

Push the source changes before updating the hosted files. Stage both generated
pages and keep copies of the previous pair. For a new asset folder, publish
its WebP strips and posters before switching the HTML. Replace
`boks-o-proekte.html` and `boks-about-en.html` in `/opt/boks/link-only/site/`
on `boks-app` with atomic renames, then check `/about` in both languages. This
file replacement uses the existing app release.
