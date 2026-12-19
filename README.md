# AnimeHub Sources

AnimeHub is a two-part project:

1. **AnimeHub web catalogue** — discovers anime using AniList metadata, checks Internet Archive for video items with eligible Creative Commons/public-domain licences, and prepares selected direct file links for JDownloader 2.
2. **Senpwai extension repository** — provides the Open Anime Archive extension for eligible open-licensed animation files.

## Web catalogue

The static website lives in `web/`. Once GitHub Pages is enabled, it is published at:

`https://campbell2005.github.io/Anime/`

If that address is not live yet, open repository **Settings → Pages → Build and deployment**, set **Source** to **GitHub Actions**, then open **Actions → Deploy AnimeHub to GitHub Pages** and select **Run workflow**. The workflow validates the JavaScript, uploads the `web/` folder and deploys it.

### Use JDownloader 2

1. Search for a title in AnimeHub.
2. Open the title and choose **Find authorised video files**.
3. Select only the eligible MP4/MKV files you want.
4. Choose **Copy links for JDownloader**.
5. In JDownloader 2, open **LinkGrabber** and press `Ctrl+V`.

You can also paste your own authorised direct URLs into **Add direct links in batches**, one URL per line, or use `Episode name | URL`. AnimeHub validates that each link uses HTTP or HTTPS, deduplicates it, and adds it to the same queue. Select **Copy links for JDownloader** or **Save .txt**. The user still decides what to download. Some file hosts may not be supported by JDownloader, and host-side restrictions continue to apply. This does not bypass Cloudflare, DRM, logins, or streaming protections.

## Data and rights

- **AniList** provides anime catalogue metadata through its public GraphQL API: https://docs.anilist.co/guide/graphql/
- **Internet Archive** provides item search and metadata APIs: https://doc-tools.readthedocs.io/en/ia-test-gsod/item-search-apis.html
- The download lookup only exposes MP4/MKV files for items whose metadata declares a public-domain or selected Creative Commons licence (CC0/Mark, CC BY, or CC BY-SA).
- A catalogue entry does not imply that a downloadable file exists. A file's uploader-supplied licence is not an independent legal opinion; check the item details and rights before redistribution.
- AnimeHub does not host video, scrape subscription services, defeat Cloudflare, or provide unauthorised mirrors for commercial copyrighted series. For example, it will not supply One Piece episode files unless a rights holder has made those specific files available under an eligible open licence.

## Senpwai repository

Add this repository in Senpwai:

- **Owner:** `Campbell2005`
- **Repository:** `Anime`

Repository index:
https://raw.githubusercontent.com/Campbell2005/Anime/main/index.json

Installed extension:
- **Open Anime Archive** — searches the Internet Archive for eligible open-licensed video files.

The extension repository follows Senpwai Extension API v1. The index is built from extension files with SHA-256 hashes by `scripts/build-index.mjs`.

## Development

The website is a static HTML/CSS/JavaScript project with no build step or API key. It uses public third-party APIs from the browser. Run a local static server from the repository's `web/` directory to test it; opening the HTML file directly may be restricted by browser CORS rules.

For edits to the Senpwai extension, update its version and let the **Build Senpwai extension index** GitHub Actions workflow regenerate `index.json`.
