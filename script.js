// ===== GitHub REST API v3 =====
const API = "https://api.github.com";

// Els
const themeBtn = document.getElementById("themeBtn");
const rateEl = document.getElementById("rate");

const form = document.getElementById("form");
const qEl = document.getElementById("query");
const perEl = document.getElementById("perPage");
const sortEl = document.getElementById("sort");
const tokenEl = document.getElementById("token");
const resultsEl = document.getElementById("results");
const searchErrEl = document.getElementById("searchError");
const loadMoreBtn = document.getElementById("loadMore");
const clearBtn = document.getElementById("clearBtn");

const emptyState = document.getElementById("emptyState");
const profileCard = document.getElementById("profileCard");
const pErrEl = document.getElementById("profileError");

// Profile fields
const avatarEl = document.getElementById("avatar");
const nameEl = document.getElementById("name");
const loginEl = document.getElementById("login");
const bioEl = document.getElementById("bio");
const followersEl = document.getElementById("followers");
const followingEl = document.getElementById("following");
const reposEl = document.getElementById("repos");
const ghLinkEl = document.getElementById("ghLink");
const bookmarkBtn = document.getElementById("bookmarkBtn");

const locEl = document.getElementById("location");
const compEl = document.getElementById("company");
const blogEl = document.getElementById("blog");
const joinedEl = document.getElementById("joined");
const emailEl = document.getElementById("email");
const twEl = document.getElementById("twitter");

const langSelect = document.getElementById("langFilter");
const repoSortEl  = document.getElementById("repoSort");
const reposListEl = document.getElementById("reposList");

// ===== Theme =====
(function initTheme(){
  const saved = localStorage.getItem("gh-theme");
  if (saved === "light"){
    document.documentElement.classList.add("light");
    themeBtn.textContent = "🌚";
  } else themeBtn.textContent = "🌙";
})();
themeBtn.addEventListener("click", ()=>{
  const r = document.documentElement;
  r.classList.toggle("light");
  const light = r.classList.contains("light");
  themeBtn.textContent = light ? "🌚" : "🌙";
  localStorage.setItem("gh-theme", light ? "light" : "dark");
});

// ===== State =====
let searchPage = 1;
let lastQuery = "";
let totalCount = 0;
let currentUser = null;
let currentRepos = [];
const BOOK_KEY = "gh-bookmarks";

// ===== Helpers =====
function headers(){
  const h = { "Accept": "application/vnd.github+json" };
  const t = tokenEl.value.trim();
  if (t) h.Authorization = `Bearer ${t}`;
  return h;
}
async function getJSON(url){
  const res = await fetch(url, { headers: headers() });
  if (!res.ok){
    const msg = (await res.json().catch(()=>({})))?.message || res.statusText;
    throw new Error(msg);
  }
  return res.json();
}
function showSearchError(msg){
  searchErrEl.textContent = `⚠️ ${msg}`;
  searchErrEl.classList.remove("hidden");
  setTimeout(()=> searchErrEl.classList.add("hidden"), 4000);
}
function showProfileError(msg){
  pErrEl.textContent = `⚠️ ${msg}`;
  pErrEl.classList.remove("hidden");
  setTimeout(()=> pErrEl.classList.add("hidden"), 4000);
}
function fmtDate(iso){ return new Date(iso).toLocaleDateString(); }
function plural(n, w){ return `${n} ${w}`; }
function setRate(rem, limit, reset){
  rateEl.textContent = `Rate: ${rem}/${limit}`;
}

// Bookmarks
function getBookmarks(){ try { return JSON.parse(localStorage.getItem(BOOK_KEY) || "[]"); } catch { return []; } }
function setBookmarks(arr){ localStorage.setItem(BOOK_KEY, JSON.stringify(arr.slice(0, 50))); }
function isBookmarked(login){ return getBookmarks().includes(login.toLowerCase()); }
function toggleBookmark(login){
  const list = getBookmarks();
  const key = login.toLowerCase();
  const idx = list.indexOf(key);
  if (idx >= 0) list.splice(idx,1); else list.unshift(key);
  setBookmarks(list);
  renderBookmarkState();
}
function renderBookmarkState(){
  if (!currentUser) return;
  const on = isBookmarked(currentUser.login);
  bookmarkBtn.textContent = on ? "⭐ Bookmarked" : "⭐ Bookmark";
}

// ===== Rate Limit =====
async function fetchRate(){
  try{
    const res = await fetch(`${API}/rate_limit`, { headers: headers() });
    const data = await res.json();
    const core = data?.resources?.core;
    if (core) setRate(core.remaining, core.limit, core.reset);
  }catch{ /* ignore */ }
}

// ===== Search users =====
async function searchUsers(reset){
  const q = qEl.value.trim();
  if (!q) return;

  if (reset){
    searchPage = 1;
    resultsEl.innerHTML = "";
    totalCount = 0;
  }

  lastQuery = q;
  const per = +perEl.value || 12;

  // sort & order mapping
  let sort = "", order = "desc";
  if (sortEl.value === "followers") sort = "followers";
  if (sortEl.value === "repositories") sort = "repositories";
  if (sortEl.value === "joined"){ sort = "joined"; order = "desc"; }

  try{
    loadMoreBtn.disabled = true;
    const url = new URL(`${API}/search/users`);
    url.searchParams.set("q", `${q} in:login fullname:${q}`);
    if (sort) url.searchParams.set("sort", sort);
    url.searchParams.set("order", order);
    url.searchParams.set("per_page", String(per));
    url.searchParams.set("page", String(searchPage));

    const data = await getJSON(url.toString());
    totalCount = data.total_count || 0;

    renderUserResults(data.items || []);
    searchPage++;
    loadMoreBtn.disabled = false;
    await fetchRate();
  }catch(e){
    showSearchError(e.message || "Search failed");
    loadMoreBtn.disabled = false;
  }
}

// Render result cards (minimal info — detailed on click)
function renderUserResults(items){
  if (!items.length && resultsEl.children.length === 0){
    resultsEl.innerHTML = `<div class="muted">Hech narsa topilmadi.</div>`;
    return;
  }
  for (const u of items){
    const card = document.createElement("div");
    card.className = "user";
    card.innerHTML = `
      <img src="${u.avatar_url}" alt="${u.login}">
      <div>
        <div class="u-name">${u.login}</div>
        <div class="u-login">${u.html_url.replace("https://","")}</div>
      </div>
    `;
    card.addEventListener("click", ()=> loadProfile(u.login));
    resultsEl.appendChild(card);
  }
}

// ===== Load profile + repos =====
async function loadProfile(login){
  emptyState.classList.add("hidden");
  profileCard.classList.remove("hidden");
  reposListEl.innerHTML = "";
  langSelect.innerHTML = `<option value="all" selected>All</option>`;
  currentRepos = [];
  pErrEl.classList.add("hidden");

  try{
    const user = await getJSON(`${API}/users/${encodeURIComponent(login)}`);
    currentUser = user;

    avatarEl.src = user.avatar_url;
    nameEl.textContent = user.name || user.login;
    loginEl.textContent = `@${user.login}`;
    bioEl.textContent = user.bio || "—";
    followersEl.textContent = `👥 ${plural(user.followers, "followers")}`;
    followingEl.textContent = `➡ ${plural(user.following, "following")}`;
    reposEl.textContent     = `📦 ${plural(user.public_repos, "repos")}`;
    ghLinkEl.href = user.html_url;

    locEl.textContent = `📍 ${user.location || "—"}`;
    compEl.textContent = `🏢 ${user.company || "—"}`;
    blogEl.innerHTML   = user.blog ? `🔗 <a href="${fixUrl(user.blog)}" target="_blank" rel="noopener">${user.blog}</a>` : "🔗 —";
    joinedEl.textContent = `🗓 Joined ${fmtDate(user.created_at)}`;
    emailEl.innerHTML = user.email ? `✉ <a href="mailto:${user.email}">${user.email}</a>` : "✉ —";
    twEl.innerHTML = user.twitter_username ? `🐦 <a href="https://twitter.com/${user.twitter_username}" target="_blank" rel="noopener">@${user.twitter_username}</a>` : "🐦 —";

    renderBookmarkState();

    // repos (max 100 by API per page; for more you’d paginate)
    const repos = await getJSON(`${API}/users/${encodeURIComponent(login)}/repos?per_page=100&sort=updated&direction=desc`);
    currentRepos = repos;
    buildLangFilter(repos);
    renderRepos();
    await fetchRate();
  }catch(e){
    showProfileError(e.message || "Profile load failed");
  }
}

function fixUrl(url){
  if (!url) return "#";
  if (/^https?:\/\//i.test(url)) return url;
  return "https://" + url;
}

// Build language filter options from repo.language field
function buildLangFilter(repos){
  const set = new Set();
  repos.forEach(r => { if (r.language) set.add(r.language); });
  const arr = [...set].sort();
  langSelect.innerHTML = `<option value="all" selected>All</option>` + arr.map(l=>`<option>${l}</option>`).join("");
}

// Render repos with current filter/sort
function renderRepos(){
  const lang = langSelect.value;
  const sort = repoSortEl.value;

  let list = currentRepos.slice();
  if (lang !== "all") list = list.filter(r => r.language === lang);

  if (sort === "updated") list.sort((a,b)=> new Date(b.updated_at) - new Date(a.updated_at));
  if (sort === "stars")   list.sort((a,b)=> b.stargazers_count - a.stargazers_count);
  if (sort === "name")    list.sort((a,b)=> a.name.localeCompare(b.name));

  reposListEl.innerHTML = "";
  if (!list.length){
    reposListEl.innerHTML = `<div class="muted">Hech qanday repo topilmadi.</div>`;
    return;
  }

  list.slice(0, 30).forEach(r => {
    const div = document.createElement("div");
    div.className = "repo";
    div.innerHTML = `
      <div class="r-top">
        <h3><a href="${r.html_url}" target="_blank" rel="noopener">${r.name}</a></h3>
        <span class="lang">${r.language || ""}</span>
      </div>
      <div class="desc">${r.description ? escapeHTML(r.description) : "<span class='muted'>No description</span>"}</div>
      <div class="meta">
        <span>⭐ ${r.stargazers_count}</span>
        <span>🍴 ${r.forks_count}</span>
        <span>👀 ${r.watchers_count}</span>
        <span>🕒 ${new Date(r.updated_at).toLocaleDateString()}</span>
      </div>
    `;
    reposListEl.appendChild(div);
  });
}

function escapeHTML(s=""){
  return s.replace(/[&<>"']/g, m => ({ "&":"&amp;","<":"&lt;",">":"&gt;","\"":"&quot;","'":"&#39;" }[m]));
}

// ===== Events =====
form.addEventListener("submit", (e)=>{ e.preventDefault(); searchUsers(true); });
loadMoreBtn.addEventListener("click", ()=> searchUsers(false));
clearBtn.addEventListener("click", ()=>{
  resultsEl.innerHTML = ""; qEl.value = ""; totalCount = 0; searchPage = 1;
});
langSelect.addEventListener("change", renderRepos);
repoSortEl.addEventListener("change", renderRepos);
bookmarkBtn.addEventListener("click", ()=> currentUser && toggleBookmark(currentUser.login));

// ===== Init =====
fetchRate();
// Demo search
qEl.value = "shakhzod";
searchUsers(true);
