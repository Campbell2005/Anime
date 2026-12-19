// @ts-check
/// <reference path="../extension-api.d.ts" />

// Searches Internet Archive for openly licensed animation/video items.
// This source deliberately excludes items without an explicit public-domain
// or Creative Commons licence. It is not a source for commercial copyrighted
// series such as One Piece.

const API = 'https://archive.org';

/** @param {string} value */
function safeId(value) {
  return /^[a-zA-Z0-9._-]+$/.test(value);
}

/** @param {string} name */
function resolutionFromName(name) {
  const match = /(?:^|[._ -])(2160|1440|1080|720|480|360)p?(?:[._ -]|$)/i.exec(name);
  return match ? Number(match[1]) : undefined;
}

/** @type {Source} */
const archiveSource = {
  async search(query, ctx) {
    const q = `mediatype:movies AND (licenseurl:"https://creativecommons.org/publicdomain/zero/1.0/" OR licenseurl:"https://creativecommons.org/licenses/by/4.0/" OR licenseurl:"https://creativecommons.org/licenses/by-sa/4.0/") AND (title:(${query}) OR subject:(${query}))`;
    const response = await ctx.http.get(`${API}/advancedsearch.php`, {
      query: {
        q,
        fl: "identifier,title,year,licenseurl",
        rows: 30,
        page: 1,
        output: "json"
      },
      responseType: "json",
      cache: "liveSearch"
    });
    const docs = response.body?.response?.docs;
    if (!Array.isArray(docs)) throw new SourceError("Internet Archive returned an unexpected search response.");
    return docs
      .filter((item) => typeof item.identifier === "string" && safeId(item.identifier))
      .filter((item) => typeof item.title === "string" && item.title.length > 0)
      .filter((item) => {
        const license = String(item.licenseurl ?? "");
        return license.includes("creativecommons.org/licenses/") || license.includes("publicdomain");
      })
      .map((item) => ({
        id: item.identifier,
        title: item.title,
        ...(Number.isInteger(Number(item.year)) ? { year: Number(item.year) } : {}),
        data: { licenseurl: String(item.licenseurl ?? "") }
      }));
  },

  async episodes(anime, _range, ctx) {
    const response = await ctx.http.get(`${API}/metadata/${encodeURIComponent(anime.id)}`, {
      responseType: "json",
      cache: "catalogue"
    });
    const metadata = response.body?.metadata;
    const license = String(metadata?.licenseurl ?? anime.data?.licenseurl ?? "");
    const permitted = license.includes("creativecommons.org/licenses/") || license.includes("publicdomain");
    if (!permitted) throw new UserError("Licence not verified", "This archive item does not expose a recognised open licence, so it is not listed for download.");
    const files = response.body?.files;
    if (!Array.isArray(files)) throw new SourceError("Archive item has no readable file list.");
    const videos = files.filter((file) => {
      const name = String(file.name ?? "");
      const format = String(file.format ?? "").toLowerCase();
      return /\.(mp4|mkv)$/i.test(name) || format.includes("mpeg4") || format.includes("matroska");
    }).filter((file) => !String(file.name ?? "").includes("__ia_thumb"));
    return videos.map((file, index) => ({
      number: index + 1,
      id: String(index + 1),
      data: {
        name: String(file.name ?? ""),
        size: Number(file.size ?? 0),
        format: String(file.format ?? "")
      }
    }));
  },

  async links(anime, episode, ctx) {
    const metadata = await ctx.http.get(`${API}/metadata/${encodeURIComponent(anime.id)}`, {
      responseType: "json",
      cache: "catalogue"
    });
    const license = String(metadata.body?.metadata?.licenseurl ?? anime.data?.licenseurl ?? "");
    if (!(license.includes("creativecommons.org/licenses/") || license.includes("publicdomain"))) {
      throw new UserError("Licence not verified", "A recognised open licence is required before this source exposes a direct file.");
    }
    const files = metadata.body?.files;
    const file = Array.isArray(files) ? files.find((entry) => String(entry.name ?? "") === String(episode.data?.name ?? "")) : null;
    if (!file || !file.name) throw new UserError("File unavailable", "The selected archive video is no longer listed.");
    const name = String(file.name);
    const url = `${API}/download/${encodeURIComponent(anime.id)}/${name.split("/").map(encodeURIComponent).join("/")}`;
    const resolution = resolutionFromName(name);
    return [{
      id: name,
      url,
      fileName: name.split("/").pop(),
      ...(resolution ? { resolution } : {}),
      ...(Number(file.size) > 0 ? { sizeBytes: Number(file.size) } : {}),
      data: { licenseurl: license }
    }];
  }
};

registerExtension({ sources: { archive: archiveSource } });
