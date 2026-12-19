const ANILIST_ENDPOINT = "https://graphql.anilist.co";
const IA_ENDPOINT = "https://archive.org";
const ALLOWED_LICENSES = [
  /creativecommons\.org\/publicdomain\/(zero|mark)\//i,
  /creativecommons\.org\/licenses\/by\/(1\.0|2\.0|2\.5|3\.0|4\.0)\//i,
  /creativecommons\.org\/licenses\/by-sa\/(1\.0|2\.0|2\.5|3\.0|4\.0)\//i
];
const state = { results: [], selected: null, queue: new Map(), episodeLinks: new Map(), selectedEpisodes: new Set(), archiveFiles: [], toastTimer: null };
const $ = (selector) => document.querySelector(selector);
const el = (tag, className, text) => {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
};
const clean = (value) => String(value ?? "").replace(/<[^>]*>/g, " ").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/\s+/g, " ").trim();
const titleOf = (item) => item.title?.english || item.title?.romaji || item.title?.native || "Untitled anime";
const escapeLucene = (value) => value.replace(/[+\-!(){}\[\]^"~*?:\\/]/g, "\\$&");
const isAllowedLicense = (url) => ALLOWED_LICENSES.some((pattern) => pattern.test(String(url || "")));
const formatBytes = (bytes) => {
  const value = Number(bytes);
  if (!Number.isFinite(value) || value <= 0) return "Size not listed";
  const units = ["B", "KB", "MB", "GB", "TB"];
  let size = value, unit = 0;
  while (size >= 1024 && unit < units.length - 1) { size /= 1024; unit++; }
  return size.toFixed(unit === 0 ? 0 : 1) + " " + units[unit];
};
function toast(message) {
  const node = $("#toast");
  node.textContent = message;
  node.classList.add("show");
  clearTimeout(state.toastTimer);
  state.toastTimer = setTimeout(() => node.classList.remove("show"), 2600);
}
function showError(message) {
  const node = $("#error-state");
  node.textContent = message;
  node.classList.remove("hidden");
}
function hideError() { $("#error-state").classList.add("hidden"); }
function mediaQuery(search, sort) {
  return `query ($search: String, $sort: [MediaSort], $page: Int, $perPage: Int) {
    Page(page: $page, perPage: $perPage) {
      pageInfo { currentPage hasNextPage }
      media(search: $search, type: ANIME, sort: $sort, isAdult: false) {
        id idMal
        title { english romaji native }
        coverImage { extraLarge large }
        bannerImage
        description(asHtml: false)
        format episodes status seasonYear
        startDate { year }
        genres averageScore siteUrl
      }
    }
  }`;
}
async function loadAnime(search = "", sort = "TRENDING_DESC") {
  hideError();
  $("#empty-state").classList.add("hidden");
  $("#results-heading").textContent = search ? `Search results for “${search}”` : "Trending anime";
  $("#results-count");
  $("#result-count").textContent = "Searching catalogue…";
  $("#results-grid").innerHTML = '<div class="loading-state"><span class="spinner"></span><p>Searching AniList…</p></div>';
  try {
    const response = await fetch(ANILIST_ENDPOINT, {
      method: "POST",
      headers: { "Content-Type": "application/json", "Accept": "application/json" },
      body: JSON.stringify({ query: mediaQuery(search, sort), variables: { search: search || null, sort: [sort], page: 1, perPage: 20 } })
    });
    if (!response.ok) throw new Error(response.status === 429 ? "AniList is temporarily rate-limiting requests. Wait a moment and try again." : `AniList returned HTTP ${response.status}.`);
    const data = await response.json();
    if (data.errors?.length) throw new Error(data.errors.map((item) => item.message).join("; "));
    state.results = data.data?.Page?.media || [];
    renderResults();
  } catch (error) {
    $("#results-grid").innerHTML = "";
    $("#result-count").textContent = "Catalogue unavailable";
    showError(`Could not load anime metadata: ${error.message}. Check your connection and try again.`);
  }
}
function renderResults() {
  const grid = $("#results-grid");
  grid.innerHTML = "";
  $("#result-count").textContent = `${state.results.length} titles`;
  if (!state.results.length) {
    $("#empty-state").classList.remove("hidden");
    return;
  }
  $("#empty-state").classList.add("hidden");
  for (const anime of state.results) {
    const button = el("button", "anime-card");
    button.type = "button";
    button.setAttribute("aria-label", `View ${titleOf(anime)} details`);
    const poster = el("div", "poster-wrap");
    const img = el("img");
    img.loading = "lazy";
    img.alt = `${titleOf(anime)} poster`;
    img.src = anime.coverImage?.large || anime.coverImage?.extraLarge || "";
    img.onerror = () => { img.style.opacity = "0"; };
    const score = el("span", "score-pill", anime.averageScore ? `★ ${(anime.averageScore / 10).toFixed(1)}` : "ANIME");
    const format = el("span", "format-pill", anime.format || "SERIES");
    poster.append(img, score, format);
    const title = el("h3", "", titleOf(anime));
    const meta = el("p", "card-meta", [anime.seasonYear || anime.startDate?.year, anime.episodes ? `${anime.episodes} eps` : null, anime.status?.replaceAll("_", " ")].filter(Boolean).join(" · "));
    button.append(poster, title, meta);
    button.addEventListener("click", () => selectAnime(anime));
    grid.append(button);
  }
}
function selectAnime(anime) {
  state.selected = anime;
  $("#selected-title").textContent = titleOf(anime);
  $("#selected-cover").src = anime.coverImage?.extraLarge || anime.coverImage?.large || "";
  $("#selected-cover").alt = `${titleOf(anime)} poster`;
  $("#selected-description").textContent = clean(anime.description || "No description is available for this title.");
  $("#anilist-link").href = anime.siteUrl || "https://anilist.co/";
  $("#legal-watch-link").href = "https://www.justwatch.com/ng/search?q=" + encodeURIComponent(titleOf(anime));
  const chips = $("#selected-meta");
  chips.innerHTML = "";
  for (const value of [anime.format, anime.seasonYear || anime.startDate?.year, anime.episodes ? `${anime.episodes} episodes` : null, anime.status?.replaceAll("_", " "), anime.averageScore ? `Score ${(anime.averageScore / 10).toFixed(1)}/10` : null]) {
    if (value) chips.append(el("span", "meta-chip", value));
  }
  const genres = $("#selected-genres");
  genres.innerHTML = "";
  (anime.genres || []).forEach((genre) => genres.append(el("span", "genre-chip", genre)));
  renderEpisodeManager(anime);
  $("#archive-panel").classList.add("hidden");
  $("#archive-results").innerHTML = "";
  $("#archive-status").textContent = "";
  $("#selected-panel").classList.remove("hidden");
  $("#selected-panel").scrollIntoView({ behavior: "smooth", block: "start" });
}
async function findArchiveFiles() {
  if (!state.selected) return;
  const anime = state.selected;
  const queryTitle = titleOf(anime);
  const panel = $("#archive-panel");
  const list = $("#archive-results");
  panel.classList.remove("hidden");
  list.innerHTML = '<div class="loading-state"><span class="spinner"></span><p>Checking Internet Archive metadata and licences…</p></div>';
  $("#archive-status").textContent = "Searching…";
  $("#find-files").disabled = true;
  try {
    const q = `mediatype:movies AND (title:"${escapeLucene(queryTitle)}" OR subject:"${escapeLucene(queryTitle)}")`;
    const params = new URLSearchParams({ q, fl: "identifier,title,licenseurl,year", rows: "100", page: "1", output: "json" });
    const response = await fetch(`${IA_ENDPOINT}/advancedsearch.php?${params.toString()}`);
    if (!response.ok) throw new Error(`Internet Archive returned HTTP ${response.status}`);
    const data = await response.json();
    const docs = data.response?.docs || [];
    const allowedCandidates = docs.filter((item) => item.identifier && isAllowedLicense(item.licenseurl));
    const results = [];
    for (const item of allowedCandidates.slice(0, 25)) {
      const metadataResponse = await fetch(`${IA_ENDPOINT}/metadata/${encodeURIComponent(item.identifier)}`);
      if (!metadataResponse.ok) continue;
      const metadataData = await metadataResponse.json();
      const itemMetadata = metadataData.metadata || {};
      const licence = itemMetadata.licenseurl || item.licenseurl || "";
      if (!isAllowedLicense(licence)) continue;
      const files = (metadataData.files || []).filter((file) => {
        const name = String(file.name || "");
        return /\.(mp4|mkv)$/i.test(name) && file.private !== "true" && file.private !== true;
      });
      for (const file of files) {
        const url = `${IA_ENDPOINT}/download/${encodeURIComponent(item.identifier)}/${String(file.name).split("/").map(encodeURIComponent).join("/")}`;
        results.push({
          id: `${item.identifier}/${file.name}`,
          title: item.title || item.identifier,
          filename: String(file.name).split("/").pop(),
          size: Number(file.size || 0),
          licence,
          itemUrl: `${IA_ENDPOINT}/details/${encodeURIComponent(item.identifier)}`,
          url
        });
      }
    }
    results.sort((a, b) => (a.size || Number.MAX_SAFE_INTEGER) - (b.size || Number.MAX_SAFE_INTEGER));
    renderArchiveFiles(results);
  } catch (error) {
    list.innerHTML = "";
    list.append(el("p", "archive-empty", `Could not check archive availability: ${error.message}`));
    $("#archive-status").textContent = "Check failed";
  } finally {
    $("#find-files").disabled = false;
  }
}
function renderArchiveFiles(files) {
  state.archiveFiles = files;
  const maxMB = Number($("#archive-size-filter")?.value || 0);
  const visibleFiles = maxMB > 0 ? files.filter((file) => file.size > 0 && file.size <= maxMB * 1024 * 1024) : files;
  const list = $("#archive-results");
  list.innerHTML = "";
  if (!visibleFiles.length) {
    list.append(el("p", "archive-empty", files.length ? "No eligible files match this size limit. Choose a larger limit or show all file sizes." : "No matching MP4/MKV files with an eligible public-domain, CC BY or CC BY-SA licence were found. This does not mean the anime is unavailable to watch legally."));
    $("#archive-status").textContent = "No eligible files";
    return;
  }
  $("#archive-status").textContent = `${visibleFiles.length} of ${files.length} file(s) shown · smallest first`;
  visibleFiles.forEach((file) => {
    const row = el("div", "archive-item");
    const checkbox = el("input");
    checkbox.type = "checkbox";
    checkbox.checked = state.queue.has(file.id);
    checkbox.setAttribute("aria-label", `Select ${file.filename}`);
    checkbox.addEventListener("change", () => {
      if (checkbox.checked) state.queue.set(file.id, file);
      else state.queue.delete(file.id);
      renderQueue();
    });
    const info = el("div");
    info.append(el("b", "", file.filename), el("small", "", `${file.title} · ${formatBytes(file.size)} · ${file.licence.replace(/^https?:\/\//i, "")}`));
    const right = el("div");
    right.append(el("span", "license-tag", "OPEN LICENCE"));
    const open = el("a", "", "Archive item ↗");
    open.href = file.itemUrl;
    open.target = "_blank";
    open.rel = "noopener noreferrer";
    right.append(open);
    row.append(checkbox, info, right);
    list.append(row);
  });
}
function renderEpisodeManager(anime) {
  const panel = $("#episode-manager"), list = $("#episode-list"), season = $("#episode-season");
  const total = Math.max(0, Math.min(1000, Number(anime.episodes) || 0));
  list.innerHTML = ""; state.selectedEpisodes.clear(); season.innerHTML = "";
  if (!total) { panel.classList.remove("hidden"); $("#episode-summary").textContent = "Episode count unavailable in catalogue metadata."; list.append(el("p", "archive-empty", "Add direct links in the batch import box below.")); $("#queue-episodes").disabled = true; return; }
  const option = document.createElement("option"); option.value = "1"; option.textContent = anime.format === "MOVIE" ? "Movie" : "Series episodes"; season.append(option);
  for (let number=1; number<=total; number++) {
    const key = String(anime.id) + ":" + number, row = el("article", "episode-row"), check = document.createElement("input");
    check.type = "checkbox"; check.className = "episode-select"; check.disabled = !state.episodeLinks.has(key); check.setAttribute("aria-label", "Select episode " + number);
    check.addEventListener("change", () => { if(check.checked) state.selectedEpisodes.add(number); else state.selectedEpisodes.delete(number); $("#queue-episodes").disabled = state.selectedEpisodes.size === 0; });
    const label=el("div","episode-label"); label.append(el("b","","Episode "+String(number).padStart(2,"0")),el("small","",state.episodeLinks.has(key)?"Direct link added":"No download link added"));
    const input=document.createElement("input"); input.type="url"; input.className="episode-url"; input.placeholder="Authorised direct MP4/MKV URL"; input.value=state.episodeLinks.get(key)||""; input.setAttribute("aria-label","Direct URL for episode "+number);
    const save=el("button","secondary-button","Save link"); save.type="button"; save.addEventListener("click",()=>{ let parsed; try{parsed=new URL(input.value.trim());}catch{toast("Enter a valid direct URL first.");return;} if(!["http:","https:"].includes(parsed.protocol)||!/\.(mp4|mkv)(?:$|[?#])/i.test(parsed.pathname+parsed.search)){toast("Use a direct HTTP(S) MP4 or MKV URL.");return;} state.episodeLinks.set(key,parsed.href); label.querySelector("small").textContent="Direct link added"; check.disabled=false; toast("Episode "+number+" link saved."); });
    row.append(check,label,input,save); list.append(row);
  }
  panel.classList.remove("hidden");
  const linked=[...state.episodeLinks.keys()].filter(key=>key.startsWith(String(anime.id)+":")).length;
  $("#episode-summary").textContent=total+" catalogue episodes · "+linked+" direct links added"; $("#queue-episodes").disabled=true;
}
function queueSelectedEpisodes(){ if(!state.selected)return; let added=0; for(const number of state.selectedEpisodes){ const url=state.episodeLinks.get(String(state.selected.id)+":"+number); if(!url)continue; const id="episode:"+state.selected.id+":"+number; if(state.queue.has(id))continue; const name=titleOf(state.selected)+" - Episode "+String(number).padStart(2,"0"); state.queue.set(id,{id,title:name,filename:name,url,licence:"User supplied; verify permission at source"}); added++; } renderQueue(); toast(added+" episode link(s) added to queue."); }
function selectLinkedEpisodes(){ document.querySelectorAll(".episode-select:not(:disabled)").forEach(check=>{check.checked=true;const number=Number(check.getAttribute("aria-label").match(/\d+/)?.[0]);if(number)state.selectedEpisodes.add(number);}); $("#queue-episodes").disabled=state.selectedEpisodes.size===0; }

function addManualLinks() {
  const input = $("#manual-link-input");
  const status = $("#manual-link-status");
  const lines = input.value.split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
  let added = 0, skipped = 0;
  for (const line of lines) {
    const parts = line.split("|");
    const candidate = parts.length > 1 ? parts.slice(1).join("|").trim() : line;
    let parsed;
    try { parsed = new URL(candidate); } catch { skipped++; continue; }
    if (!["http:", "https:"].includes(parsed.protocol)) { skipped++; continue; }
    const label = parts.length > 1 ? parts[0].trim() : decodeURIComponent(parsed.pathname.split("/").pop() || "Direct download").slice(0, 140);
    const url = parsed.href, id = "manual:" + url;
    if (state.queue.has(id)) { skipped++; continue; }
    state.queue.set(id, { id, title: label || "User-provided link", filename: label || "Direct download", url, licence: "User supplied; verify permission at source" });
    added++;
  }
  renderQueue();
  status.textContent = added + " added · " + skipped + " skipped";
  if (added) toast(added + " link(s) added to your JDownloader queue.");
}
function queueText() { return [...state.queue.values()].map((file) => file.url).join("\n"); }
function renderQueue() {
  const text = queueText();
  $("#link-queue").value = text;
  const count = state.queue.size;
  $("#queue-count").textContent = `${count} ${count === 1 ? "link" : "links"}`;
  $("#copy-queue").disabled = count === 0;
  $("#save-queue").disabled = count === 0;
  $("#clear-queue").disabled = count === 0;
}
async function copyQueue() {
  const text = queueText();
  if (!text) return;
  try {
    await navigator.clipboard.writeText(text);
    toast(`${state.queue.size} link(s) copied. Paste into JDownloader LinkGrabber.`);
  } catch {
    $("#link-queue").focus();
    $("#link-queue").select();
    const ok = document.execCommand("copy");
    toast(ok ? "Links copied. Paste into JDownloader LinkGrabber." : "Select the links and copy them with Ctrl+C.");
  }
}
function saveQueue() {
  const text = queueText();
  if (!text) return;
  const blob = new Blob([text + "\n"], { type: "text/plain;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = el("a");
  a.href = url;
  a.download = "animehub-jdownloader-links.txt";
  document.body.append(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}
$("#search-form").addEventListener("submit", (event) => {
  event.preventDefault();
  loadAnime($("#search-input").value.trim(), $("#sort-select").value);
});
$("#sort-select").addEventListener("change", () => loadAnime($("#search-input").value.trim(), $("#sort-select").value));
$("#find-files").addEventListener("click", findArchiveFiles);
$("#archive-size-filter").addEventListener("change", () => renderArchiveFiles(state.archiveFiles));
$("#close-selected").addEventListener("click", () => $("#selected-panel").classList.add("hidden"));
$("#copy-queue").addEventListener("click", copyQueue);
$("#add-manual-links").addEventListener("click", addManualLinks);
$("#queue-episodes").addEventListener("click", queueSelectedEpisodes);
$("#select-all-episodes").addEventListener("click", selectLinkedEpisodes);
$("#clear-manual-input").addEventListener("click", () => { $("#manual-link-input").value = ""; $("#manual-link-status").textContent = ""; });
$("#save-queue").addEventListener("click", saveQueue);
$("#clear-queue").addEventListener("click", () => { state.queue.clear(); renderQueue(); toast("Download queue cleared."); });
$("#year").textContent = new Date().getFullYear();
loadAnime();
