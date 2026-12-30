(() => {
  const cfg = window.VK_CONFIG || {};
  const hasConfig = Boolean(cfg.SUPABASE_URL && cfg.SUPABASE_ANON_KEY && window.supabase);
  const db = hasConfig ? window.supabase.createClient(cfg.SUPABASE_URL, cfg.SUPABASE_ANON_KEY) : null;
  const $ = (s) => document.querySelector(s);
  $("#year").textContent = new Date().getFullYear();
  $("#menuToggle").addEventListener("click", () => $("#mainNav").classList.toggle("open"));
  $("#dialogClose").addEventListener("click", () => $("#contentDialog").close());
  let currentTH = 19, searchKind = "all", records = [];
  const esc = (s="") => String(s).replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  const placeholder = "assets/image/card-placeholder.svg";
  const card = (item, kind) => `<article class="content-card" data-id="${esc(item.id)}" data-kind="${kind}">
    <img src="${esc(item.image_url || placeholder)}" onerror="this.src='${placeholder}'" alt="">
    <div class="content-card-body"><span class="tag">${kind === "base" ? "BASE VIDEO" : kind === "strategy" ? "STRATEGY" : "KINGDOM HUB"}</span>
    <h3>${esc(item.title || item.name || "Untitled")}</h3><p>${esc(item.summary || item.description || "")}</p></div></article>`;
  async function loadContent() {
    if (!db) return;
    try {
      const [bases, strategies, hub] = await Promise.all([
  db.from("videos").select("*").eq("status", "published").order("created_at", {ascending:false}),
  db.from("strategies").select("*").eq("status", "published").order("created_at", {ascending:false}),
  db.from("hub_articles").select("*").eq("status", "published").order("created_at", {ascending:false})
]);

if (bases.error || strategies.error || hub.error) {
  throw (bases.error || strategies.error || hub.error);
}

records = [
  ...(bases.data || []).map(x => ({
    ...x,
    kind: "base",
    title: x.title_en,
    summary: x.description_en,
    body: x.description_en,
    image_url: x.thumbnail_url
  })),
  ...(strategies.data || []).map(x => ({
    ...x,
    kind: "strategy",
    title: x.title_en,
    summary: x.description_en,
    body: x.content_en,
    image_url: x.image_url
  })),
  ...(hub.data || []).map(x => ({
    ...x,
    kind: "hub",
    title: x.title_en,
    summary: x.description_en,
    body: x.content_en,
    image_url: x.image_url
  }))
];

render();
    } catch (e) {
      console.error("Vampire Kingdom content load:", e);
      ["#baseGrid","#strategyGrid","#hubGrid"].forEach(s => $(s).innerHTML = '<div class="empty-state">Content database is not ready yet. Complete the Supabase setup to publish content.</div>');
    }
  }
  function render() {
    const visibleBaseVideos = records.filter(x => x.kind === "base" && Number(x.town_hall ?? x.th_level) === currentTH);
    $("#baseGrid").innerHTML = visibleBaseVideos.map(x=>card(x,"base")).join("") || '<div class="empty-state">No published videos for this Town Hall yet.</div>';
    $("#strategyGrid").innerHTML = records.filter(x=>x.kind==="strategy").map(x=>card(x,"strategy")).join("") || '<div class="empty-state">No published strategies yet.</div>';
    $("#hubGrid").innerHTML = records.filter(x=>x.kind==="hub").map(x=>card(x,"hub")).join("") || '<div class="empty-state">No published articles yet.</div>';
    document.querySelectorAll(".content-card").forEach(el => el.addEventListener("click", () => {
      const item = records.find(x=>String(x.id)===el.dataset.id && x.kind===el.dataset.kind);
      if (item?.kind === "base" && Number(item.town_hall ?? item.th_level) === 0 && item.youtube_url) {
        window.open(item.youtube_url, "_blank", "noopener,noreferrer");
      } else {
        openRecord(item);
      }
    }));
  }
  const towns = Array.from({length:11},(_,i)=>i+9);
  $("#townhallRow").innerHTML = `<button class="townhall-button" data-th="0">ALL TOWN HALLS</button>` + towns.map(n=>`<button class="townhall-button ${n===19?'active':''}" data-th="${n}">TH ${n}</button>`).join("");
  $("#townhallRow").addEventListener("click", e => { const b=e.target.closest("[data-th]"); if(!b)return; currentTH=Number(b.dataset.th); document.querySelectorAll(".townhall-button").forEach(x=>x.classList.toggle("active",x===b)); render(); });
  
async function openRecord(item) {
  if (!item) return;

  const body = $("#dialogBody");

  body.innerHTML = `
    <span class="eyebrow">${item.kind === "base" ? "BASE LAYOUT" : item.kind === "strategy" ? "ATTACK STRATEGY" : "KINGDOM HUB"}</span>
    <h2>${esc(item.title || item.name)}</h2>
    <img src="${esc(item.image_url || placeholder)}" alt="">
    <p>${esc(item.body || item.content || item.description || item.summary || "")}</p>
    ${item.youtube_url ? `<a class="primary-button" href="${esc(item.youtube_url)}" target="_blank" rel="noopener">WATCH ON YOUTUBE ↗</a>` : ""}
    ${item.copy_link ? `<button class="copy-button" id="copyItem">COPY LINK</button>` : ""}
    ${item.kind === "base" ? `<div id="mapList"><p>Loading maps...</p></div>` : ""}
  `;

  if (item.copy_link) {
    $("#copyItem").addEventListener("click", async () => {
      await navigator.clipboard.writeText(item.copy_link);
      $("#copyItem").textContent = "COPIED ✓";
    });
  }

  $("#contentDialog").showModal();

  if (item.kind === "base" && db) {
    const mapList = $("#mapList");

    const { data: maps, error } = await db
      .from("maps")
      .select("*")
      .eq("video_id", item.id)
      .eq("is_published", true)
      .order("sort_order", { ascending: true });

    if (error) {
      console.error("Map loading error:", error);
      mapList.innerHTML = "<p>Could not load maps.</p>";
      return;
    }

    if (!maps || maps.length === 0) {
      mapList.innerHTML = "<p>No published maps yet.</p>";
      return;
    }

    mapList.innerHTML = `
      <h3>MAP LAYOUTS</h3>
      ${maps.map(map => `
        <article class="map-item">
          <h4>${esc(map.title_en || `Map ${map.map_number}`)}</h4>
          <img src="${esc(map.image_url || placeholder)}" alt="">
          ${map.description_en ? `<p>${esc(map.description_en)}</p>` : ""}
          ${map.copy_link ? `<button class="copy-button" data-copy="${esc(map.copy_link)}">COPY LINK</button>` : ""}
        </article>
      `).join("")}
    `;

    mapList.querySelectorAll("[data-copy]").forEach(button => {
      button.addEventListener("click", async () => {
        await navigator.clipboard.writeText(button.dataset.copy);
        button.textContent = "COPIED ✓";
      });
    });
  }
}

  function doSearch() {
    const q=$("#globalSearch").value.trim().toLowerCase();
    const found=records.filter(x=>(searchKind==="all"||x.kind===searchKind) && (!q || [x.title,x.name,x.summary,x.description,x.body].join(" ").toLowerCase().includes(q)));
    const out=$("#searchResults"); out.classList.remove("hidden");
    out.innerHTML=found.length?found.map(x=>card(x,x.kind)).join(""):'<div class="empty-state">No matching content found.</div>';
    out.querySelectorAll(".content-card").forEach(el=>el.addEventListener("click",()=>openRecord(found.find(x=>String(x.id)===el.dataset.id))));
  }
  $("#searchButton").addEventListener("click",doSearch);
  $("#globalSearch").addEventListener("keydown",e=>{if(e.key==="Enter")doSearch();});
  $("#searchFilters").addEventListener("click",e=>{const b=e.target.closest("[data-kind]");if(!b)return;searchKind=b.dataset.kind;document.querySelectorAll(".filter").forEach(x=>x.classList.toggle("active",x===b));if($("#globalSearch").value.trim())doSearch();});
  $("#langSwitch").addEventListener("click",()=>{const fa=document.documentElement.lang!=="fa";document.documentElement.lang=fa?"fa":"en";document.documentElement.dir=fa?"rtl":"ltr";$("#langSwitch").textContent=fa?"EN":"FA";alert(fa?"نسخه فارسی رابط کاربری در مرحله بعد تکمیل می‌شود.":"Persian interface will be completed in the next stage.");});
  loadContent();
})();
