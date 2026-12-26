
(() => {
  "use strict";

  const $ = (id) => document.getElementById(id);

  if (!window.supabase || !window.SUPABASE_URL || !window.SUPABASE_ANON_KEY) {
    console.error("Supabase configuration missing. Check config.js.");
    if ($("loginMessage")) $("loginMessage").textContent =
      "Configuration error. Please check config.js.";
    return;
  }

  const db = window.supabase.createClient(
    window.SUPABASE_URL,
    window.SUPABASE_ANON_KEY
  );

  const quill = new Quill("#editor", {
    theme: "snow",
    placeholder: "Write the article here. Select text to format it...",
    modules: {
      toolbar: [
        [{ header: [1, 2, 3, false] }],
        ["bold", "italic", "underline", "strike"],
        [{ list: "ordered" }, { list: "bullet" }],
        [{ indent: "-1" }, { indent: "+1" }],
        ["blockquote", "code-block"],
        ["link", "image"],
        [{ align: [] }],
        [{ color: [] }, { background: [] }],
        ["clean"]
      ]
    }
  });

  let currentUser = null;
  let currentImageUrl = "";

  function message(id, text, isError = false) {
    const el = $(id);
    if (!el) return;
    el.textContent = text || "";
    el.className = isError ? "admin-error" : "admin-success";
  }

  function safeText(value) {
    return String(value ?? "").replace(/[&<>"']/g, (char) => ({
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;"
    })[char]);
  }

  function cleanHtml(html) {
    return DOMPurify.sanitize(html || "", {
      USE_PROFILES: { html: true },
      ADD_ATTR: ["target", "rel"]
    });
  }

  function slugify(value) {
    return String(value || "")
      .toLowerCase()
      .trim()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 180);
  }

  function plainText(html) {
    const temp = document.createElement("div");
    temp.innerHTML = cleanHtml(html);
    return (temp.textContent || "").trim();
  }

  function showView(view) {
    ["overview", "create", "manage", "reviews"].forEach((name) => {
      const section = $(name + "View");
      if (section) section.hidden = name !== view;
    });

    if (view === "manage") loadManage();
    if (view === "reviews") loadReviews();
    if (view === "overview") refreshStats();
  }

  async function checkAdmin(user) {
    const { data, error } = await db.rpc("is_portfolio_admin");

    if (error) {
      console.error("Admin verification error:", error);
      throw new Error("Admin verification failed: " + error.message);
    }

    if (data !== true) {
      throw new Error("This account is not authorised as the doctor administrator.");
    }

    currentUser = user;
  }

  function showDashboard() {
    $("loginPanel").hidden = true;
    $("dashboardPanel").hidden = false;
    showView("overview");
  }

  function showLogin() {
    $("dashboardPanel").hidden = true;
    $("loginPanel").hidden = false;
  }

  async function verifyAndDisplay(user) {
    try {
      await checkAdmin(user);
      showDashboard();
    } catch (error) {
      console.error(error);
      showLogin();
      message("loginMessage", error.message, true);
    }
  }

  async function refreshStats() {
    const [contentResult, reviewResult] = await Promise.all([
      db.from("content_items").select("id,is_published"),
      db.from("patient_reviews").select("id,is_approved")
    ]);

    if (contentResult.error) {
      message("dashboardMessage", contentResult.error.message, true);
      return;
    }

    if (reviewResult.error) {
      message("dashboardMessage", reviewResult.error.message, true);
      return;
    }

    const content = contentResult.data || [];
    const reviews = reviewResult.data || [];

    $("totalContent").textContent = content.length;
    $("publishedContent").textContent =
      content.filter((item) => item.is_published).length;

    $("pendingReviews").textContent =
      reviews.filter((review) => !review.is_approved).length;
  }

  async function uploadImage(file) {
    if (!file) return currentImageUrl;

    const allowed = ["image/jpeg", "image/png", "image/webp"];
    if (!allowed.includes(file.type)) {
      throw new Error("Please select a JPG, PNG or WebP image.");
    }

    if (file.size > 5 * 1024 * 1024) {
      throw new Error("Image must be smaller than 5 MB.");
    }

    const safeName = file.name
      .toLowerCase()
      .replace(/[^a-z0-9._-]/g, "-");

    const path = `${currentUser.id}/${Date.now()}-${safeName}`;

    const { error } = await db.storage
      .from("portfolio-media")
      .upload(path, file, {
        cacheControl: "3600",
        upsert: false,
        contentType: file.type
      });

    if (error) throw error;

    const { data } = db.storage
      .from("portfolio-media")
      .getPublicUrl(path);

    return data.publicUrl;
  }

  function resetForm() {
    $("contentForm").reset();
    $("editingId").value = "";
    $("editorHeading").textContent = "Create New Content";
    $("saveContentButton").textContent = "Save Content";
    $("currentImage").textContent = "";
    $("previewContent").innerHTML = "";
    $("previewPanel").hidden = true;
    currentImageUrl = "";
    quill.setContents([]);
    message("contentMessage", "");
  }

  function editContent(item) {
    resetForm();

    $("editingId").value = item.id;
    $("contentType").value = item.type || "blog";
    $("contentTitle").value = item.title || "";
    $("contentExcerpt").value = item.excerpt || "";
    $("seoTitle").value = item.seo_title || "";
    $("seoDescription").value = item.seo_description || "";
    $("contentSlug").value = item.slug || "";
    $("publishNow").checked = !!item.is_published;

    currentImageUrl = item.image_url || "";

    if (currentImageUrl) {
      $("currentImage").innerHTML =
        `<p>Current featured image:</p><img src="${safeText(currentImageUrl)}" alt="" style="max-width:180px;border-radius:8px">`;
    }

    const body = item.body || "";
    if (body.trim().startsWith("<")) {
      quill.clipboard.dangerouslyPasteHTML(cleanHtml(body));
    } else {
      quill.setText(body);
    }

    $("editorHeading").textContent = "Edit Content";
    $("saveContentButton").textContent = "Update Content";
    showView("create");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function saveContent(event) {
    event.preventDefault();
    const button = $("saveContentButton");
    button.disabled = true;
    message("contentMessage", "Saving...");

    try {
      const title = $("contentTitle").value.trim();
      const html = cleanHtml(quill.root.innerHTML);
      const text = plainText(html);

      if (!title) throw new Error("Please enter a title.");
      if (!text) throw new Error("Please write the article content.");

      let slug = slugify($("contentSlug").value || title);
      if (!slug) throw new Error("Please enter a valid article title or slug.");

      const editingId = $("editingId").value;

      // Check slug uniqueness, excluding the current article while editing.
      let slugQuery = db.from("content_items")
        .select("id")
        .eq("slug", slug);

      if (editingId) slugQuery = slugQuery.neq("id", editingId);

      const { data: duplicate, error: duplicateError } = await slugQuery.limit(1);
      if (duplicateError) throw duplicateError;
      if (duplicate && duplicate.length) {
        throw new Error("This URL slug is already in use. Please choose another.");
      }

      const imageFile = $("contentImage").files[0];
      const imageUrl = await uploadImage(imageFile);

      const record = {
        type: $("contentType").value,
        title,
        excerpt: $("contentExcerpt").value.trim(),
        body: html,
        image_url: imageUrl || null,
        seo_title: $("seoTitle").value.trim() || title,
        seo_description: $("seoDescription").value.trim() ||
          $("contentExcerpt").value.trim().slice(0, 160),
        slug,
        is_published: $("publishNow").checked
      };

      if (editingId) {
        const { error } = await db.from("content_items")
          .update(record)
          .eq("id", editingId);

        if (error) throw error;
      } else {
        record.author_id = currentUser.id;

        const { error } = await db.from("content_items").insert(record);
        if (error) throw error;
      }

      message(
        "contentMessage",
        record.is_published
          ? "Content published successfully."
          : "Draft saved successfully."
      );

      resetForm();
      await refreshStats();
      await loadManage();
      showView("manage");
    } catch (error) {
      console.error(error);
      message("contentMessage", error.message || "Unable to save content.", true);
    } finally {
      button.disabled = false;
    }
  }

  async function loadManage() {
    const list = $("manageList");
    list.innerHTML = "<p>Loading content...</p>";

    const { data, error } = await db.from("content_items")
      .select("id,type,title,excerpt,is_published,created_at,slug,seo_title")
      .order("created_at", { ascending: false });

    if (error) {
      list.textContent = "Could not load content: " + error.message;
      return;
    }

    if (!data || !data.length) {
      list.innerHTML = "<p>No content has been added yet.</p>";
      return;
    }

    list.innerHTML = data.map((item) => `
      <article class="admin-content-item">
        <h3>${safeText(item.title)}</h3>
        <p>${safeText(item.excerpt || "")}</p>
        <p class="admin-muted">
          Type: ${safeText(item.type)} |
          Status: ${item.is_published ? "Published" : "Draft"} |
          Slug: ${safeText(item.slug || "Not set")}
        </p>
        <div class="editor-actions">
          <button type="button" data-edit="${safeText(item.id)}">Edit</button>
          <button type="button" data-toggle="${safeText(item.id)}" data-published="${item.is_published}">
            ${item.is_published ? "Unpublish" : "Publish"}
          </button>
          <button type="button" class="admin-danger" data-delete="${safeText(item.id)}">Delete</button>
        </div>
      </article>
    `).join("");

    list.querySelectorAll("[data-edit]").forEach((button) => {
      button.addEventListener("click", async () => {
        const { data: item, error } = await db.from("content_items")
          .select("*")
          .eq("id", button.dataset.edit)
          .single();

        if (error) {
          alert("Could not load article: " + error.message);
          return;
        }
        editContent(item);
      });
    });

    list.querySelectorAll("[data-toggle]").forEach((button) => {
      button.addEventListener("click", async () => {
        const currentlyPublished = button.dataset.published === "true";
        const { error } = await db.from("content_items")
          .update({ is_published: !currentlyPublished })
          .eq("id", button.dataset.toggle);

        if (error) {
          alert("Update failed: " + error.message);
          return;
        }

        await loadManage();
        await refreshStats();
      });
    });

    list.querySelectorAll("[data-delete]").forEach((button) => {
      button.addEventListener("click", async () => {
        if (!confirm("Are you sure you want to delete this content?")) return;

        const { error } = await db.from("content_items")
          .delete()
          .eq("id", button.dataset.delete);

        if (error) {
          alert("Delete failed: " + error.message);
          return;
        }

        await loadManage();
        await refreshStats();
      });
    });
  }

  async function loadReviews() {
    const list = $("reviewsList");
    list.innerHTML = "<p>Loading reviews...</p>";

    const { data, error } = await db.from("patient_reviews")
      .select("*")
      .order("created_at", { ascending: false });

    if (error) {
      list.textContent = "Could not load reviews: " + error.message;
      return;
    }

    if (!data || !data.length) {
      list.innerHTML = "<p>No patient reviews found.</p>";
      return;
    }

    list.innerHTML = data.map((review) => {
      const approved = !!review.is_approved;
      return `
        <article class="admin-content-item">
          <h3>${safeText(review.patient_name || review.name || "Patient")}</h3>
          <p>${safeText(review.review || review.message || review.comment || "")}</p>
          <p class="admin-muted">Status: ${approved ? "Approved" : "Pending"}</p>
          <div class="editor-actions">
            ${approved ? "" : `<button type="button" data-approve="${safeText(review.id)}">Approve</button>`}
            <button type="button" class="admin-danger" data-review-delete="${safeText(review.id)}">Delete</button>
          </div>
        </article>
      `;
    }).join("");

    list.querySelectorAll("[data-approve]").forEach((button) => {
      button.addEventListener("click", async () => {
        const { error } = await db.from("patient_reviews")
          .update({ is_approved: true })
          .eq("id", button.dataset.approve);

        if (error) {
          alert("Could not approve review: " + error.message);
          return;
        }

        loadReviews();
        refreshStats();
      });
    });

    list.querySelectorAll("[data-review-delete]").forEach((button) => {
      button.addEventListener("click", async () => {
        if (!confirm("Delete this review?")) return;

        const { error } = await db.from("patient_reviews")
          .delete()
          .eq("id", button.dataset.reviewDelete);

        if (error) {
          alert("Could not delete review: " + error.message);
          return;
        }

        loadReviews();
        refreshStats();
      });
    });
  }

  $("loginForm").addEventListener("submit", async (event) => {
    event.preventDefault();
    const button = $("loginButton");
    button.disabled = true;
    message("loginMessage", "Signing in...");

    try {
      const { data, error } = await db.auth.signInWithPassword({
        email: $("loginEmail").value.trim(),
        password: $("loginPassword").value
      });

      if (error) throw error;
      await verifyAndDisplay(data.user);
    } catch (error) {
      message("loginMessage", error.message || "Login failed.", true);
    } finally {
      button.disabled = false;
    }
  });

  $("logoutButton").addEventListener("click", async () => {
    await db.auth.signOut();
    currentUser = null;
    showLogin();
  });

  document.querySelectorAll("[data-view]").forEach((button) => {
    button.addEventListener("click", () => showView(button.dataset.view));
  });

  $("contentForm").addEventListener("submit", saveContent);

  $("resetEditorButton").addEventListener("click", () => {
    if (confirm("Clear the editor? Unsaved changes will be lost.")) resetForm();
  });

  $("refreshContentButton").addEventListener("click", loadManage);

  $("contentTitle").addEventListener("input", () => {
    if (!$("editingId").value && !$("contentSlug").dataset.manual) {
      $("contentSlug").value = slugify($("contentTitle").value);
    }
  });

  $("contentSlug").addEventListener("input", () => {
    $("contentSlug").dataset.manual = "true";
    $("contentSlug").value = slugify($("contentSlug").value);
  });

  $("previewButton").addEventListener("click", () => {
    $("previewContent").innerHTML = cleanHtml(quill.root.innerHTML);
    $("previewPanel").hidden = false;
  });

  $("clearPreviewButton").addEventListener("click", () => {
    $("previewPanel").hidden = true;
  });

  db.auth.getSession().then(async ({ data, error }) => {
    if (error) {
      message("loginMessage", error.message, true);
      return;
    }

    const user = data.session?.user;
    if (user) await verifyAndDisplay(user);
    else showLogin();
  });

  db.auth.onAuthStateChange((_event, session) => {
    if (!session?.user) {
      currentUser = null;
      showLogin();
    }
  });
})();
