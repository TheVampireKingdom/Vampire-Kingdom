(() => {
  "use strict";

  const cfg = window.VK_CONFIG || {};
  const ready = Boolean(
    cfg.SUPABASE_URL &&
    cfg.SUPABASE_ANON_KEY &&
    window.supabase
  );

  const db = ready
    ? window.supabase.createClient(cfg.SUPABASE_URL, cfg.SUPABASE_ANON_KEY)
    : null;

  const $ = (selector) => document.querySelector(selector);
  const login = $("#loginPanel");
  const dashboard = $("#dashboard");

  let currentVideo = null;
  let videos = [];
  let maps = [];

  const escapeHTML = (value = "") =>
    String(value).replace(/[&<>"']/g, (char) => ({
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;"
    })[char]);

  function message(text, error = false) {
    let box = $("#adminMessage");

    if (!box) {
      box = document.createElement("div");
      box.id = "adminMessage";
      if (dashboard) dashboard.prepend(box);
    }

    if (!box) return;

    box.textContent = text;
    box.style.cssText =
      "padding:12px;margin:12px 0;border-radius:8px;background:" +
      (error ? "#48233F" : "#211526") +
      ";color:white";

    window.setTimeout(() => {
      if (box) box.textContent = "";
    }, 4500);
  }

  async function uploadImage(file, folder) {
    if (!file) return null;
    if (!file.type.startsWith("image/")) throw new Error("Please select an image file.");

    const extension = (file.name.split(".").pop() || "jpg")
      .toLowerCase().replace(/[^a-z0-9]/g, "") || "jpg";
    const filePath = `${folder}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${extension}`;

    const { error } = await db.storage.from("vampire-assets").upload(filePath, file, {
      cacheControl: "3600",
      contentType: file.type,
      upsert: false
    });
    if (error) throw error;

    const { data } = db.storage.from("vampire-assets").getPublicUrl(filePath);
    if (!data?.publicUrl) throw new Error("Could not create public image URL.");
    return data.publicUrl;
  }

  function showSession(active) {
    if (login) login.classList.toggle("hidden", active);
    if (dashboard) dashboard.classList.toggle("hidden", !active);
  }

  function addStyles() {
    if ($("#vkAdminStyles")) return;

    const style = document.createElement("style");
    style.id = "vkAdminStyles";
    style.textContent = `
      #vkManager{color:#fff;font-family:inherit}
      #vkManager .vk-tabs{display:flex;gap:8px;flex-wrap:wrap;margin:20px 0}
      #vkManager button{cursor:pointer;border:0;border-radius:8px;padding:10px 15px;background:#752B5C;color:white}
      #vkManager button:hover{background:#A83279}
      #vkManager button:disabled{opacity:.6;cursor:wait}
      #vkManager input,#vkManager textarea,#vkManager select{
        width:100%;box-sizing:border-box;padding:11px;margin:6px 0 14px;
        border:1px solid #48233F;border-radius:8px;background:#211526;color:white
      }
      #vkManager input[type=checkbox]{width:auto}
      #vkManager input[type=file]{padding:9px;background:#211526}
      #vkManager label{display:block;color:#B9A5C4}
      #vkManager .vk-card{background:#211526;padding:16px;border-radius:12px;margin:12px 0}
      #vkManager .vk-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:12px}
      #vkManager .vk-danger{background:#842D45}
      #vkManager img{max-width:100%;border-radius:8px}
      #vkManager .vk-muted{color:#B9A5C4;font-size:13px}
      #vkManager .vk-preview{display:block;max-width:220px;max-height:160px;object-fit:contain;margin:8px 0 14px}
    `;
    document.head.appendChild(style);
  }

  function renderManager() {
    addStyles();

    let root = $("#vkManager");
    if (!root) {
      root = document.createElement("section");
      root.id = "vkManager";
      dashboard.appendChild(root);
    }

    root.innerHTML = `
      <h2>VAMPIRE KINGDOM — CONTENT MANAGER</h2>
      <div class="vk-tabs">
        <button data-page="overview">Dashboard</button>
        <button data-page="videos">Manage Bases</button>
        <button data-page="strategies">Strategies</button>
        <button data-page="hub">Kingdom Hub</button>
      </div>
      <div id="vkContent"></div>
    `;

    root.querySelectorAll("[data-page]").forEach((button) => {
      button.addEventListener("click", () => {
        const page = button.dataset.page;
        if (page === "overview") showOverview();
        if (page === "videos") showVideos();
        if (page === "strategies") showExtra("strategies");
        if (page === "hub") showExtra("hub_articles");
      });
    });

    showOverview();
  }

  async function loadVideos() {
    const { data, error } = await db
      .from("videos")
      .select("*")
      .order("created_at", { ascending: false });

    if (error) throw error;
    videos = data || [];
    return videos;
  }

  async function loadMaps(videoId) {
    const { data, error } = await db
      .from("maps")
      .select("*")
      .eq("video_id", videoId)
      .order("sort_order", { ascending: true });

    if (error) throw error;
    maps = data || [];
    return maps;
  }

  async function showOverview() {
    const area = $("#vkContent");
    area.innerHTML = "<p>Loading dashboard...</p>";

    try {
      const [videoRows, mapResult, strategyResult, hubResult] = await Promise.all([
        db.from("videos").select("id", { count: "exact", head: true }),
        db.from("maps").select("id", { count: "exact", head: true }),
        db.from("strategies").select("id", { count: "exact", head: true }),
        db.from("hub_articles").select("id", { count: "exact", head: true })
      ]);

      const errors = [videoRows.error, mapResult.error, strategyResult.error, hubResult.error].filter(Boolean);
      if (errors.length) throw errors[0];

      area.innerHTML = `
        <h2>Dashboard</h2>
        <div class="vk-grid">
          <div class="vk-card"><h3>Videos</h3><h1>${videoRows.count ?? 0}</h1></div>
          <div class="vk-card"><h3>Maps</h3><h1>${mapResult.count ?? 0}</h1></div>
          <div class="vk-card"><h3>Strategies</h3><h1>${strategyResult.count ?? 0}</h1></div>
          <div class="vk-card"><h3>Kingdom Hub</h3><h1>${hubResult.count ?? 0}</h1></div>
        </div>
      `;
    } catch (error) {
      area.innerHTML = "";
      message(error.message, true);
    }
  }

  async function showVideos() {
    const area = $("#vkContent");
    area.innerHTML = "<p>Loading videos...</p>";

    try {
      await loadVideos();

      area.innerHTML = `
        <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap">
          <h2>Manage Bases</h2>
          <button id="addVideo">+ Add Video</button>
        </div>
        <div id="videoList"></div>
      `;

      $("#addVideo").onclick = () => videoForm();
      const list = $("#videoList");

      if (!videos.length) {
        list.innerHTML = '<p class="vk-muted">No videos found.</p>';
        return;
      }

      list.innerHTML = videos.map((video) => `
        <div class="vk-card">
          <h3>${escapeHTML(video.title_en || video.title_fa || "Untitled")}</h3>
          <p class="vk-muted">TH${escapeHTML(video.town_hall)} · ${escapeHTML(video.status)}</p>
          <button data-edit="${escapeHTML(video.id)}">Edit</button>
          <button data-maps="${escapeHTML(video.id)}">Manage Maps</button>
          <button class="vk-danger" data-delete="${escapeHTML(video.id)}">Delete</button>
        </div>
      `).join("");

      list.querySelectorAll("[data-edit]").forEach((button) => {
        button.onclick = () => videoForm(videos.find((video) => String(video.id) === button.dataset.edit));
      });
      list.querySelectorAll("[data-maps]").forEach((button) => {
        button.onclick = () => showMaps(button.dataset.maps);
      });
      list.querySelectorAll("[data-delete]").forEach((button) => {
        button.onclick = () => deleteVideo(button.dataset.delete);
      });
    } catch (error) {
      area.innerHTML = "";
      message(error.message, true);
    }
  }

  function videoForm(video = null) {
    const area = $("#vkContent");
    const editing = Boolean(video);

    area.innerHTML = `
      <h2>${editing ? "Edit Video" : "Add New Video"}</h2>
      <form id="videoForm">
        <label>Town Hall</label>
        <select name="town_hall" required>
          ${Array.from({ length: 11 }, (_, i) => i + 9).map((n) => `
            <option value="${n}" ${video?.town_hall == n ? "selected" : ""}>TH${n}</option>
          `).join("")}
        </select>

        <label>English Title</label>
        <input name="title_en" required value="${escapeHTML(video?.title_en || "")}">

        <label>Persian Title</label>
        <input name="title_fa" value="${escapeHTML(video?.title_fa || "")}">

        <label>English Description</label>
        <textarea name="description_en">${escapeHTML(video?.description_en || "")}</textarea>

        <label>Persian Description</label>
        <textarea name="description_fa">${escapeHTML(video?.description_fa || "")}</textarea>

        <label>YouTube URL</label>
        <input name="youtube_url" type="url" value="${escapeHTML(video?.youtube_url || "")}">

        <label>Thumbnail Image URL</label>
        <input name="thumbnail_url" type="url" value="${escapeHTML(video?.thumbnail_url || "")}">

        <label>Or Upload Thumbnail From Phone</label>
        <input id="thumbnailFile" type="file" accept="image/*">
        <img id="thumbnailPreview" class="vk-preview" src="${escapeHTML(video?.thumbnail_url || "")}" alt="Thumbnail preview" ${video?.thumbnail_url ? "" : "hidden"}>

        <label>Status</label>
        <select name="status">
          <option value="draft" ${video?.status === "draft" ? "selected" : ""}>Draft</option>
          <option value="published" ${video?.status === "published" ? "selected" : ""}>Published</option>
        </select>

        <label>Sort Order</label>
        <input name="sort_order" type="number" value="${video?.sort_order ?? 0}">

        <button type="button" id="saveVideo">Save Changes</button>
        <button type="button" id="cancelVideo">Cancel</button>
      </form>
    `;

    $("#cancelVideo").onclick = showVideos;

    $("#thumbnailFile").addEventListener("change", (event) => {
      const file = event.target.files && event.target.files[0];
      const preview = $("#thumbnailPreview");
      if (!file) return;
      if (!file.type.startsWith("image/")) {
        message("Please select an image file.", true);
        event.target.value = "";
        return;
      }
      preview.src = URL.createObjectURL(file);
      preview.hidden = false;
    });

    $("#saveVideo").onclick = async () => {
      const button = $("#saveVideo");
      const form = $("#videoForm");
      button.disabled = true;
      button.textContent = "Saving...";

      try {
        const values = Object.fromEntries(new FormData(form).entries());
        const fileInput = $("#thumbnailFile");
        const file = fileInput.files && fileInput.files[0];

        if (file) {
          values.thumbnail_url = await uploadImage(file, "thumbnails");
        }

        values.town_hall = Number(values.town_hall);
        values.sort_order = Number(values.sort_order || 0);
        values.published_at = values.status === "published"
          ? (video?.published_at || new Date().toISOString())
          : null;
        values.updated_at = new Date().toISOString();
        values.slug = video?.slug || (values.title_en || "video")
          .toLowerCase().trim().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

        const result = editing
          ? await db.from("videos").update(values).eq("id", video.id)
          : await db.from("videos").insert(values);

        if (result.error) throw result.error;
        message("Video saved successfully.");
        await showVideos();
      } catch (error) {
        message("Save failed: " + (error.message || String(error)), true);
        button.disabled = false;
        button.textContent = "Save Changes";
      }
    };
  }

  async function deleteVideo(id) {
    if (!confirm("Delete this video and all its maps?")) return;

    const mapDelete = await db.from("maps").delete().eq("video_id", id);
    if (mapDelete.error) {
      message(mapDelete.error.message, true);
      return;
    }

    const result = await db.from("videos").delete().eq("id", id);
    if (result.error) {
      message(result.error.message, true);
      return;
    }

    message("Video deleted.");
    await showVideos();
  }

  async function showMaps(videoId) {
    currentVideo = videoId;
    const area = $("#vkContent");
    area.innerHTML = "<p>Loading maps...</p>";

    try {
      await loadMaps(videoId);
      const video = videos.find((item) => String(item.id) === String(videoId));

      area.innerHTML = `
        <h2>Maps — ${escapeHTML(video?.title_en || "")}</h2>
        <button id="addMap">+ Add Map</button>
        <button id="backVideos">Back to Videos</button>
        <div id="mapList"></div>
      `;

      $("#addMap").onclick = () => mapForm();
      $("#backVideos").onclick = showVideos;
      const list = $("#mapList");

      if (!maps.length) {
        list.innerHTML = '<p class="vk-muted">No maps found.</p>';
        return;
      }

      list.innerHTML = maps.map((map) => `
        <div class="vk-card">
          <h3>Map #${escapeHTML(map.map_number)} — ${escapeHTML(map.title_en || "")}</h3>
          ${map.image_url ? `<img src="${escapeHTML(map.image_url)}" alt="">` : ""}
          <p class="vk-muted">${map.is_published ? "Published" : "Draft"}</p>
          <button data-edit-map="${escapeHTML(map.id)}">Edit</button>
          <button class="vk-danger" data-delete-map="${escapeHTML(map.id)}">Delete</button>
        </div>
      `).join("");

      list.querySelectorAll("[data-edit-map]").forEach((button) => {
        button.onclick = () => mapForm(maps.find((item) => String(item.id) === button.dataset.editMap));
      });
      list.querySelectorAll("[data-delete-map]").forEach((button) => {
        button.onclick = () => deleteMap(button.dataset.deleteMap);
      });
    } catch (error) {
      area.innerHTML = "";
      message(error.message, true);
    }
  }

  function mapForm(map = null) {
    const area = $("#vkContent");
    const editing = Boolean(map);

    area.innerHTML = `
      <h2>${editing ? "Edit Map" : "Add Map"}</h2>
      <form id="mapForm">
        <label>Map Number</label>
        <input name="map_number" type="number" required value="${map?.map_number ?? (maps.length + 1)}">
        <label>English Title</label>
        <input name="title_en" value="${escapeHTML(map?.title_en || "")}">
        <label>Persian Title</label>
        <input name="title_fa" value="${escapeHTML(map?.title_fa || "")}">
        <label>English Description</label>
        <textarea name="description_en">${escapeHTML(map?.description_en || "")}</textarea>
        <label>Persian Description</label>
        <textarea name="description_fa">${escapeHTML(map?.description_fa || "")}</textarea>
        <label>Map Image URL</label>
        <input name="image_url" type="url" value="${escapeHTML(map?.image_url || "")}">
        <label>Or Upload Map Image From Phone</label>
        <input id="mapImageFile" type="file" accept="image/*">
        <img id="mapImagePreview" class="vk-preview" src="${escapeHTML(map?.image_url || "")}" alt="Map image preview" ${map?.image_url ? "" : "hidden"}>
        <label>Copy Base Link</label>
        <input name="copy_link" type="url" value="${escapeHTML(map?.copy_link || "")}">
        <label>Owner Name</label>
        <input name="owner_name" value="${escapeHTML(map?.owner_name || "")}">
        <label>Sort Order</label>
        <input name="sort_order" type="number" value="${map?.sort_order ?? 0}">
        <label><input name="is_published" type="checkbox" ${map?.is_published ? "checked" : ""}> Published</label>
        <button type="submit">${editing ? "Save Changes" : "Create Map"}</button>
        <button type="button" id="cancelMap">Cancel</button>
      </form>
    `;

    $("#cancelMap").onclick = () => showMaps(currentVideo);

    $("#mapImageFile").addEventListener("change", (event) => {
      const file = event.target.files && event.target.files[0];
      const preview = $("#mapImagePreview");
      if (!file) return;
      if (!file.type.startsWith("image/")) {
        message("Please select an image file.", true);
        event.target.value = "";
        return;
      }
      preview.src = URL.createObjectURL(file);
      preview.hidden = false;
    });

    $("#mapForm").onsubmit = async (event) => {
      event.preventDefault();
      const form = new FormData(event.currentTarget);
      const data = Object.fromEntries(form.entries());
      data.video_id = currentVideo;
      data.map_number = Number(data.map_number);
      data.sort_order = Number(data.sort_order || 0);
      data.is_published = form.has("is_published");
      data.updated_at = new Date().toISOString();

      const saveButton = $("#mapForm").querySelector('[type="submit"]');
      saveButton.disabled = true;
      saveButton.textContent = "Saving...";

      try {
        const imageFile = $("#mapImageFile").files[0];
        if (imageFile) data.image_url = await uploadImage(imageFile, "maps");
      } catch (error) {
        message("Image upload failed: " + error.message, true);
        saveButton.disabled = false;
        saveButton.textContent = editing ? "Save Changes" : "Create Map";
        return;
      }

      const result = editing
        ? await db.from("maps").update(data).eq("id", map.id)
        : await db.from("maps").insert(data);

      if (result.error) {
        message(result.error.message, true);
        return;
      }
      message("Map saved successfully.");
      await showMaps(currentVideo);
    };
  }

  async function deleteMap(id) {
    if (!confirm("Delete this map?")) return;
    const result = await db.from("maps").delete().eq("id", id);
    if (result.error) {
      message(result.error.message, true);
      return;
    }
    message("Map deleted.");
    await showMaps(currentVideo);
  }

  async function showExtra(table) {
    const label = table === "strategies" ? "Strategies" : "Kingdom Hub";
    const area = $("#vkContent");
    area.innerHTML = `<h2>${label}</h2><button id="addExtra">+ Add New</button><div id="extraList">Loading...</div>`;
    $("#addExtra").onclick = () => extraForm(table);

    const { data, error } = await db.from(table).select("*").order("created_at", { ascending: false });
    if (error) {
      message(error.message, true);
      return;
    }

    $("#extraList").innerHTML = data?.length ? data.map((item) => `
      <article class="vk-card">
        <h3>${escapeHTML(item.title_en || "Untitled")}</h3>
        <p>${escapeHTML(item.status || "")}</p>
        <button data-edit-extra="${escapeHTML(item.id)}">Edit</button>
        <button class="vk-danger" data-delete-extra="${escapeHTML(item.id)}">Delete</button>
      </article>
    `).join("") : "<p>No content yet.</p>";

    data?.forEach((item) => {
      const edit = document.querySelector(`[data-edit-extra="${CSS.escape(String(item.id))}"]`);
      const del = document.querySelector(`[data-delete-extra="${CSS.escape(String(item.id))}"]`);
      if (edit) edit.onclick = () => extraForm(table, item);
      if (del) del.onclick = () => deleteExtra(table, item.id);
    });
  }

  function extraForm(table, item = null) {
    const area = $("#vkContent");
    const strategy = table === "strategies";

    area.innerHTML = `
      <h2>${item ? "Edit" : "Add"} ${strategy ? "Strategy" : "Article"}</h2>
      <form id="extraForm">
        <label>English Title</label>
        <input name="title_en" required value="${escapeHTML(item?.title_en || "")}">
        <label>Persian Title</label>
        <input name="title_fa" value="${escapeHTML(item?.title_fa || "")}">
        <label>English Description</label>
        <textarea name="description_en">${escapeHTML(item?.description_en || "")}</textarea>
        <label>Persian Description</label>
        <textarea name="description_fa">${escapeHTML(item?.description_fa || "")}</textarea>
        <label>English Content</label>
        <textarea name="content_en">${escapeHTML(item?.content_en || "")}</textarea>
        <label>Persian Content</label>
        <textarea name="content_fa">${escapeHTML(item?.content_fa || "")}</textarea>
        <label>Image URL</label>
        <input name="image_url" value="${escapeHTML(item?.image_url || "")}">
        ${strategy ? `<label>Copy Link</label><input name="copy_link" value="${escapeHTML(item?.copy_link || "")}">` : ""}
        <label>Slug</label>
        <input name="slug" value="${escapeHTML(item?.slug || "")}">
        <label>Status</label>
        <select name="status">
          <option value="draft" ${item?.status !== "published" ? "selected" : ""}>Draft</option>
          <option value="published" ${item?.status === "published" ? "selected" : ""}>Published</option>
        </select>
        <label>Sort Order</label>
        <input name="sort_order" type="number" value="${item?.sort_order ?? 0}">
        <button type="button" id="saveExtra">Save</button>
        <button type="button" id="cancelExtra">Cancel</button>
      </form>
    `;

    $("#cancelExtra").onclick = () => showExtra(table);
    $("#saveExtra").onclick = async () => {
      const button = $("#saveExtra");
      button.disabled = true;
      button.textContent = "Saving...";

      try {
        const values = Object.fromEntries(new FormData($("#extraForm")).entries());
        values.sort_order = Number(values.sort_order || 0);
        values.slug = values.slug.trim() || values.title_en.toLowerCase().trim()
          .replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || `content-${Date.now()}`;
        values.published_at = values.status === "published"
          ? (item?.published_at || new Date().toISOString())
          : null;
        values.updated_at = new Date().toISOString();

        const result = item
          ? await db.from(table).update(values).eq("id", item.id)
          : await db.from(table).insert(values);

        if (result.error) throw result.error;
        message("Saved successfully.");
        await showExtra(table);
      } catch (error) {
        message("Save failed: " + error.message, true);
        button.disabled = false;
        button.textContent = "Save";
      }
    };
  }

  async function deleteExtra(table, id) {
    if (!confirm("Delete this content?")) return;
    const { error } = await db.from(table).delete().eq("id", id);
    if (error) {
      message(error.message, true);
      return;
    }
    message("Deleted successfully.");
    await showExtra(table);
  }

  async function start() {
    if (!db) {
      if ($("#loginError")) $("#loginError").textContent = "Supabase configuration is missing.";
      return;
    }

    try {
      const { data, error } = await db.auth.getSession();
      if (error) throw error;
      showSession(Boolean(data.session));
      if (data.session) renderManager();
    } catch (error) {
      if ($("#loginError")) $("#loginError").textContent = error.message;
    }
  }

  if ($("#loginForm")) {
    $("#loginForm").addEventListener("submit", async (event) => {
      event.preventDefault();
      if ($("#loginError")) $("#loginError").textContent = "";
      if (!db) {
        if ($("#loginError")) $("#loginError").textContent = "Supabase is not configured.";
        return;
      }

      const submit = $("#loginForm").querySelector('[type="submit"]');
      if (submit) submit.disabled = true;

      try {
        const { error } = await db.auth.signInWithPassword({
          email: $("#email").value.trim(),
          password: $("#password").value
        });
        if (error) throw error;
        showSession(true);
        renderManager();
      } catch (error) {
        if ($("#loginError")) $("#loginError").textContent = error.message;
      } finally {
        if (submit) submit.disabled = false;
      }
    });
  }

  if ($("#logout")) {
    $("#logout").addEventListener("click", async () => {
      if (db) await db.auth.signOut();
      showSession(false);
    });
  }

  start();
})();
