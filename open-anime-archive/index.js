// @ts-check
/// <reference path="../extension-api.d.ts" />

// Open Anime Archive lists only public-domain and selected Creative Commons
// video items. It is not a source for commercial anime unless a rights holder
// has independently released that exact item under an eligible open licence.

const API = "https://archive.org";

/** @param {string} value */
function safeId(value) {
  return /^[a-zA-Z0-9._-]+$/.test(value);
}

/** @param {string} value */
function allowedLicence(value) {
  const url = String(value || "").toLowerCase();
  return /creativecommons\.org\/publicdomain\/(zero|mark)\//.test(url) ||
    /creativecommons\.org\/licenses\/by\/(1\.0|2\.0|2\.5|3\.0|4\.0)\//.test(url) ||
    /creativecommons\.org\/licenses\/by-sa\/(1\.0|2\.0|2\.5|3\.0|4\.0)\//.test(url);
}

/** @param {string} name */
function resolutionFromName(name) {
  const match = /(?:^|[._ -])(2160|1440|1080|720|480|360)p?(?:[._ -]|$)/i.exec(name);
  return match ? Number(match[1]) : undefined;
}

/** @param {any} file */
function isVideoFile(file) {
  const name = String(file?.name ?? "");
  return /\.(mp4|mkv)$/i.test(name) && file?.private !== true && file?.private !== "true";
}

/** @type {Source} */
const archiveSource = {
  async search(query, ctx) {
    const phrase = String(query || "")
      .replace(/["\\]/g, " ")
      .replace(/[(){}\[\]^~*?:+!]/g, " ")
      .replace(/\s+/g, " ")
      .trim();
    if (!phrase) return [];

    // Internet Archive documents wildcard licence searches, e.g.
    // licenseurl:http*by*. We filter returned metadata against a strict
    // allow-list so BY-NC and other non-matching licences are not exposed.
    const q = `mediatype:movies AND (title:"${phrase}" OR subject:"${phrase}") AND (licenseurl:http*by* OR licenseurl:http*publicdomain*)`;
    const response = await ctx.http.get(`${API}/advancedsearch.php`, {
      query: {
        q,
        fl: "identifier,title,year,licenseurl",
        rows: 50,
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
      .filter((item) => allowedLicence(item.licenseurl))
      .map((item) => ({
        id: item.identifier,
        title: item.title,
        ...(Number.isInteger(Number(item.year)) && Number(item.year) > 0 ? { year: Number(item.year) } : {}),
        data: { licenseurl: String(item.licenseurl) }
      }));
  },

  async episodes(anime, _range, ctx) {
    const response = await ctx.http.get(`${API}/metadata/${encodeURIComponent(anime.id)}`, {
      responseType: "json",
      cache: "catalogue"
    });
    const licence = String(response.body?.metadata?.licenseurl ?? anime.data?.licenseurl ?? "");
    if (!allowedLicence(licence)) {
      throw new UserError("Licence not eligible", "This item does not declare a public-domain, CC BY or CC BY-SA licence.");
    }
    const files = response.body?.files;
    if (!Array.isArray(files)) throw new SourceError("Archive item has no readable file list.");

    return files.filter(isVideoFile).map((file, index) => ({
      number: index + 1,
      id: String(index + 1),
      data: {
        name: String(file.name),
        size: Number(file.size ?? 0),
        format: String(file.format ?? "")
      }
    }));
  },

  async links(anime, episode, ctx) {
    const response = await ctx.http.get(`${API}/metadata/${encodeURIComponent(anime.id)}`, {
      responseType: "json",
      cache: "catalogue"
    });
    const licence = String(response.body?.metadata?.licenseurl ?? anime.data?.licenseurl ?? "");
    if (!allowedLicence(licence)) {
      throw new UserError("Licence not eligible", "A supported open licence is required before this source exposes a direct file.");
    }

    const files = response.body?.files;
    const file = Array.isArray(files)
      ? files.find((entry) => String(entry.name ?? "") === String(episode.data?.name ?? "") && isVideoFile(entry))
      : null;
    if (!file?.name) throw new UserError("File unavailable", "The selected archive video is no longer listed.");

    const name = String(file.name);
    const url = `${API}/download/${encodeURIComponent(anime.id)}/${name.split("/").map(encodeURIComponent).join("/")}`;
    const resolution = resolutionFromName(name);
    return [{
      id: name,
      url,
      fileName: name.split("/").pop(),
      ...(resolution ? { resolution } : {}),
      ...(Number(file.size) > 0 ? { sizeBytes: Number(file.size) } : {}),
      data: { licenseurl: licence }
    }];
  }
};

registerExtension({ sources: { archive: archiveSource } });
