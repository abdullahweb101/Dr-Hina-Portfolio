
/* =========================================================
   DR HINA PORTFOLIO — ADMIN DASHBOARD
   Login -> Supabase Admin Verification -> Dashboard
   ========================================================= */

(() => {
  "use strict";

  const $ = (id) => document.getElementById(id);

  const loginPanel = $("loginPanel");
  const dashboardPanel = $("dashboardPanel");
  const loginForm = $("loginForm");
  const loginButton = $("loginButton");
  const loginMessage = $("loginMessage");
  const logoutButton = $("logoutButton");

  let db = null;
  let currentUser = null;
  let quill = null;
  let currentImageUrl = "";
  let busy = false;

  const BUCKET = "portfolio-media";

  function message(element, text, type = "") {
    if (!element) return;
    element.textContent = text;
    element.className = type;
  }

  function showLogin(text = "") {
    loginPanel.hidden = false;
    dashboardPanel.hidden = true;
    message(loginMessage, text, text ? "admin-error" : "");
  }

  function showDashboard() {
    loginPanel.hidden = true;
    dashboardPanel.hidden = false;
  }

  function escapeHTML(value) {
    return String(value ?? "").replace(/[&<>"']/g, (char) => ({
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#039;"
    })[char]);
  }

  function slugify(value) {
    return String(value || "")
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 180);
  }

  function formatDate(value) {
    if (!value) return "";
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return "";
    return date.toLocaleDateString("en-GB", {
      day: "2-digit",
      month: "short",
      year: "numeric"
    });
  }

  function cleanHTML(html) {
    if (window.DOMPurify) {
      return DOMPurify.sanitize(html, {
        USE_PROFILES: { html: true }
      });
    }
    return escapeHTML(html);
  }

  function setBusy(button, state, busyText = "Please wait...") {
    if (!button) return;
    if (state) {
      button.dataset.originalText = button.textContent;
      button.disabled = true;
      button.textContent = busyText;
    } else {
      button.disabled = false;
      button.textContent = button.dataset.originalText || button.textContent;
    }
  }

  function getSupabaseConfig() {
    const url = window.SUPABASE_URL;
    const key = window.SUPABASE_ANON_KEY;

    if (!url || !key) {
      throw new Error(
        "Supabase configuration missing. Check config.js and its variable names."
      );
    }

    if (!window.supabase || !window.supabase.createClient) {
      throw new Error("Supabase library could not be loaded.");
    }

    return { url, key };
  }

  function initSupabase() {
    const config = getSupabaseConfig();
    db = window.supabase.createClient(config.url, config.key);
  }

  function initEditor() {
    if (!window.Quill || !$("editor")) {
      throw new Error("Article editor library could not be loaded.");
    }

    quill = new Quill("#editor", {
      theme: "snow",
      placeholder: "Write your complete article here...",
      modules: {
        toolbar: [
          [{ header: [1, 2, 3, false] }],
          ["bold", "italic", "underline", "strike"],
          [{ color: [] }, { background: [] }],
          [{ list: "ordered" }, { list: "bullet" }],
          [{ align: [] }],
          ["blockquote", "link", "image"],
          ["clean"]
        ]
      }
    });
  }

  function switchView(viewName) {
    const allowed = ["overview", "create", "manage", "reviews"];
    if (!allowed.includes(viewName)) return;

    document.querySelectorAll(".admin-view").forEach((view) => {
      view.hidden = true;
    });

    const target = $(viewName + "View");
    if (target) target.hidden = false;

    document.querySelectorAll(".admin-nav [data-view]").forEach((button) => {
      button.classList.toggle(
        "active",
        button.dataset.view === viewName
      );
    });

    if (viewName === "overview") refreshStats();
    if (viewName === "manage") loadManage();
    if (viewName === "reviews") loadReviews();
  }

  async function verifyAdmin() {
    const { data, error } = await db.rpc("is_portfolio_admin");

    if (error) {
      throw new Error(
        "Admin authorization check failed: " + error.message
      );
    }

    if (data !== true) {
      throw new Error("This account is not authorised as the doctor administrator.");
    }

    return true;
  }

  async function login(event) {
    event.preventDefault();

    if (busy) return;
    busy = true;

    setBusy(loginButton, true, "Signing in...");
    message(loginMessage, "");

    try {
      const email = $("loginEmail").value.trim();
      const password = $("loginPassword").value;

      if (!email || !password) {
        throw new Error("Please enter your email and password.");
      }

      const { data, error } = await db.auth.signInWithPassword({
        email,
        password
      });

      if (error) throw error;

      currentUser = data.user;

      if (!currentUser) {
        throw new Error("Login succeeded but user information was not returned.");
      }

      try {
        await verifyAdmin();
      } catch (authError) {
        await db.auth.signOut();
        currentUser = null;
        throw authError;
      }

      // Only show dashboard after successful Supabase admin verification.
      showDashboard();
      $("loginPassword").value = "";
      switchView("overview");

      message($("dashboardMessage"), "You are securely logged in.", "admin-success");

    } catch (error) {
      showLogin(error.message || "Login failed. Please try again.");
    } finally {
      busy = false;
      setBusy(loginButton, false);
    }
  }

  async function logout() {
    if (logoutButton) setBusy(logoutButton, true, "Logging out...");

    try {
      if (db) {
        const { error } = await db.auth.signOut();
        if (error) throw error;
      }

      currentUser = null;
      clearForm();
      showLogin("You have been logged out.");

    } catch (error) {
      message($("dashboardMessage"), "Logout error: " + error.message, "admin-error");
    } finally {
      if (logoutButton) setBusy(logoutButton, false);
    }
  }

  async function refreshStats() {
    if (!currentUser) return;

    try {
      const [contentResult, reviewResult] = await Promise.all([
        db.from("content_items")
          .select("type,is_published"),

        db.from("patient_reviews")
          .select("*")
      ]);

      if (contentResult.error) throw contentResult.error;
      if (reviewResult.error) throw reviewResult.error;

      const content = contentResult.data || [];
      const reviews = reviewResult.data || [];

      $("totalContent").textContent = content.length;
      $("publishedContent").textContent =
        content.filter((item) => item.is_published === true).length;

      $("pendingReviews").textContent =
        reviews.filter((review) => review.is_approved === false).length;

      message($("dashboardMessage"), "Dashboard data updated.", "admin-success");

    } catch (error) {
      message(
        $("dashboardMessage"),
        "Could not load dashboard data: " + error.message,
        "admin-error"
      );
    }
  }

  async function loadManage() {
    if (!currentUser) return;

    const container = $("manageList");
    container.textContent = "Loading content...";

    try {
      const { data, error } = await db
        .from("content_items")
        .select("*")
        .order("created_at", { ascending: false });

      if (error) throw error;

      if (!data || data.length === 0) {
        container.textContent = "No content has been created yet.";
        return;
      }

      container.innerHTML = data.map((item) => {
        const status = item.is_published ? "Published" : "Draft";

        return `
          <article class="admin-content-item">
            <h3>${escapeHTML(item.title)}</h3>
            <p>${escapeHTML(item.excerpt || "")}</p>
            <small class="admin-muted">
              ${escapeHTML(item.type || "Content")} ·
              ${escapeHTML(status)} ·
              ${escapeHTML(formatDate(item.created_at))}
            </small>
            ${item.image_url ? `
              <p><img src="${escapeHTML(item.image_url)}"
                alt="${escapeHTML(item.title)}"></p>` : ""}
            <div class="admin-actions">
              <button type="button" class="admin-edit"
                data-edit="${escapeHTML(item.id)}">Edit</button>
              <button type="button" class="admin-delete"
                data-delete="${escapeHTML(item.id)}">Delete</button>
            </div>
          </article>
        `;
      }).join("");

    } catch (error) {
      container.textContent = "Could not load content: " + error.message;
    }
  }

  async function loadReviews() {
    if (!currentUser) return;

    const container = $("reviewsList");
    container.textContent = "Loading patient reviews...";

    try {
      const { data, error } = await db
        .from("patient_reviews")
        .select("*")
        .order("created_at", { ascending: false });

      if (error) throw error;

      if (!data || data.length === 0) {
        container.textContent = "No patient reviews found.";
        return;
      }

      container.innerHTML = data.map((review) => {
        const name = review.name || review.patient_name || "Patient";
        const body = review.review || review.message || review.comment || "";
        const approved = review.is_approved === true;

        return `
          <article class="admin-content-item">
            <h3>${escapeHTML(name)}</h3>
            <p>${escapeHTML(body)}</p>
            <small class="admin-muted">
              ${approved ? "Approved" : "Pending approval"}
              ${review.created_at ? " · " + escapeHTML(formatDate(review.created_at)) : ""}
            </small>
            <div class="admin-actions">
              ${!approved ? `
                <button type="button" class="admin-approve"
                  data-approve-review="${escapeHTML(review.id)}">
                  Approve
                </button>` : ""}
              <button type="button" class="admin-delete"
                data-delete-review="${escapeHTML(review.id)}">
                Delete
              </button>
            </div>
          </article>
        `;
      }).join("");

    } catch (error) {
      container.textContent = "Could not load reviews: " + error.message;
    }
  }

  async function uploadImage(file) {
    if (!file) return currentImageUrl;

    const allowed = ["image/jpeg", "image/png", "image/webp"];
    if (!allowed.includes(file.type)) {
      throw new Error("Please select a JPG, PNG or WebP image.");
    }

    if (file.size > 5 * 1024 * 1024) {
      throw new Error("Image size must be 5 MB or less.");
    }

    const safeName = file.name
      .toLowerCase()
      .replace(/[^a-z0-9._-]/g, "-");

    const path = `${currentUser.id}/${Date.now()}-${safeName}`;

    const { error: uploadError } = await db.storage
      .from(BUCKET)
      .upload(path, file, {
        cacheControl: "3600",
        upsert: false,
        contentType: file.type
      });

    if (uploadError) throw uploadError;

    const { data } = db.storage
      .from(BUCKET)
      .getPublicUrl(path);

    if (!data || !data.publicUrl) {
      throw new Error("Image uploaded, but public URL could not be created.");
    }

    return data.publicUrl;
  }

  function clearForm() {
    if ($("contentForm")) $("contentForm").reset();

    if (quill) quill.setContents([]);

    $("editingId").value = "";
    $("editorHeading").textContent = "Create New Article";
    $("saveContentButton").textContent = "Save Content";
    $("currentImage").innerHTML = "";
    $("previewPanel").hidden = true;
    $("previewContent").innerHTML = "";

    currentImageUrl = "";
    message($("contentMessage"), "");
  }

  async function saveContent(event) {
    event.preventDefault();

    const saveButton = $("saveContentButton");
    setBusy(saveButton, true, "Saving...");
    message($("contentMessage"), "");

    try {
      if (!currentUser) {
        throw new Error("Please log in before saving content.");
      }

      const title = $("contentTitle").value.trim();
      if (!title) throw new Error("Please enter an article title.");

      const body = quill ? quill.root.innerHTML : "";
      const plainBody = quill ? quill.getText().trim() : "";

      if (!plainBody) {
        throw new Error("Please write the article content.");
      }

      const slug = slugify($("contentSlug").value || title);
      if (!slug) throw new Error("Please enter a valid article URL slug.");

      const file = $("contentImage").files[0];
      const imageUrl = await uploadImage(file);

      const record = {
        type: $("contentType").value,
        title,
        excerpt: $("contentExcerpt").value.trim(),
        body,
        image_url: imageUrl || null,
        is_published: $("publishNow").checked,
        author_id: currentUser.id,
        seo_title: $("seoTitle").value.trim() || title,
        seo_description: $("seoDescription").value.trim() ||
          $("contentExcerpt").value.trim(),
        slug,
        updated_at: new Date().toISOString()
      };

      const editingId = $("editingId").value;

      let result;

      if (editingId) {
        const { author_id, ...updateRecord } = record;

        result = await db
          .from("content_items")
          .update(updateRecord)
          .eq("id", editingId)
          .select()
          .single();
      } else {
        result = await db
          .from("content_items")
          .insert(record)
          .select()
          .single();
      }

      if (result.error) throw result.error;

      message(
        $("contentMessage"),
        editingId ? "Content updated successfully." : "Content saved successfully.",
        "admin-success"
      );

      clearForm();
      switchView("manage");

    } catch (error) {
      message(
        $("contentMessage"),
        "Could not save content: " + error.message,
        "admin-error"
      );
    } finally {
      setBusy(saveButton, false);
    }
  }

  async function editContent(id) {
    try {
      const { data, error } = await db
        .from("content_items")
        .select("*")
        .eq("id", id)
        .single();

      if (error) throw error;

      $("editingId").value = data.id;
      $("contentType").value = data.type || "blog";
      $("contentTitle").value = data.title || "";
      $("contentExcerpt").value = data.excerpt || "";
      $("seoTitle").value = data.seo_title || "";
      $("seoDescription").value = data.seo_description || "";
      $("contentSlug").value = data.slug || "";
      $("publishNow").checked = data.is_published === true;

      currentImageUrl = data.image_url || "";

      $("currentImage").innerHTML = currentImageUrl
        ? `<img src="${escapeHTML(currentImageUrl)}" alt="Current featured image">`
        : "";

      if (quill) {
        const safeBody = cleanHTML(data.body || "");
        quill.root.innerHTML = safeBody;
      }

      $("editorHeading").textContent = "Edit Article";
      $("saveContentButton").textContent = "Update Content";

      switchView("create");

    } catch (error) {
      alert("Could not open content for editing: " + error.message);
    }
  }

  async function deleteContent(id) {
    if (!confirm("Are you sure you want to delete this content?")) return;

    try {
      const { error } = await db
        .from("content_items")
        .delete()
        .eq("id", id);

      if (error) throw error;

      await loadManage();
      await refreshStats();

    } catch (error) {
      alert("Could not delete content: " + error.message);
    }
  }

  async function approveReview(id) {
    if (!confirm("Approve this patient review?")) return;

    try {
      const { error } = await db
        .from("patient_reviews")
        .update({ is_approved: true })
        .eq("id", id);

      if (error) throw error;

      await loadReviews();
      await refreshStats();

    } catch (error) {
      alert("Could not approve review: " + error.message);
    }
  }

  async function deleteReview(id) {
    if (!confirm("Are you sure you want to delete this review?")) return;

    try {
      const { error } = await db
        .from("patient_reviews")
        .delete()
        .eq("id", id);

      if (error) throw error;

      await loadReviews();
      await refreshStats();

    } catch (error) {
      alert("Could not delete review: " + error.message);
    }
  }

  function bindEvents() {
    loginForm.addEventListener("submit", login);
    logoutButton.addEventListener("click", logout);

    document.querySelectorAll(".admin-nav [data-view]").forEach((button) => {
      button.addEventListener("click", () => {
        switchView(button.dataset.view);
      });
    });

    $("contentForm").addEventListener("submit", saveContent);

    $("resetEditorButton").addEventListener("click", clearForm);

    $("refreshContentButton").addEventListener("click", loadManage);

    $("previewButton").addEventListener("click", () => {
      const html = quill ? quill.root.innerHTML : "";
      $("previewContent").innerHTML = cleanHTML(html);
      $("previewPanel").hidden = false;
    });

    $("clearPreviewButton").addEventListener("click", () => {
      $("previewPanel").hidden = true;
      $("previewContent").innerHTML = "";
    });

    $("contentTitle").addEventListener("input", () => {
      if (!$("contentSlug").dataset.edited) {
        $("contentSlug").value = slugify($("contentTitle").value);
      }
    });

    $("contentSlug").addEventListener("input", () => {
      $("contentSlug").dataset.edited = "true";
      $("contentSlug").value = slugify($("contentSlug").value);
    });

    $("manageList").addEventListener("click", (event) => {
      const editButton = event.target.closest("[data-edit]");
      const deleteButton = event.target.closest("[data-delete]");

      if (editButton) editContent(editButton.dataset.edit);
      if (deleteButton) deleteContent(deleteButton.dataset.delete);
    });

    $("reviewsList").addEventListener("click", (event) => {
      const approveButton = event.target.closest("[data-approve-review]");
      const deleteButton = event.target.closest("[data-delete-review]");

      if (approveButton) approveReview(approveButton.dataset.approveReview);
      if (deleteButton) deleteReview(deleteButton.dataset.deleteReview);
    });
  }

  function start() {
    // Always start with login visible, dashboard hidden.
    showLogin();

    try {
      initSupabase();
      initEditor();
      bindEvents();
    } catch (error) {
      showLogin(error.message);
      console.error("Admin initialization error:", error);
    }
  }

  document.addEventListener("DOMContentLoaded", start);
})();
