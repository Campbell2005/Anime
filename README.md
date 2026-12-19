# Open Anime & Animation Sources

A Senpwai extension repository containing **Open Anime Archive**, a source for finding openly licensed animation and video items hosted by the Internet Archive.

## Important scope

This is not a mirror of commercial anime catalogues. It only exposes items whose Internet Archive metadata declares a Creative Commons licence or public-domain dedication. It does **not** provide One Piece or other commercial copyrighted series unless the rights holder has independently made a specific item available under an eligible open licence.

## Install in Senpwai

1. Open **Settings → Sources & Search → Manage Extensions → Add repository**.
2. Choose **GitHub**.
3. Enter owner: `Campbell2005`
4. Enter repository: `Anime`
5. Add the repository, then install **Open Anime Archive**.

The repository index is at:
`https://raw.githubusercontent.com/Campbell2005/Anime/main/index.json`

## What it does

- Searches Internet Archive's public advanced-search API.
- Requires an explicit Creative Commons or public-domain licence field.
- Lists MP4/MKV-compatible video files found in an item's metadata.
- Exposes the archive's direct download URL to Senpwai.

## Limitations

- The Internet Archive is not a complete anime catalogue.
- Search results depend on metadata and licence declarations supplied by uploaders.
- A declared licence is not an independent legal verification; check the item's rights information before redistribution.
- Cloudflare or host restrictions on unrelated websites are not bypassed.
- Senpwai manages downloads itself. This extension does not automatically control JDownloader 2; use JDownloader only with direct URLs you are authorised to download.

## Development

The extension follows Senpwai Extension API v1. The `index.json` file contains SHA-256 hashes for each extension file. After changing an extension file, update its version and regenerate the index hashes before publishing.
