
(() => {
  "use strict";

  const $ = (selector) => document.querySelector(selector);

  const ready =
    window.SUPABASE_URL &&
    window.SUPABASE_ANON_KEY &&
    !window.SUPABASE_URL.includes("PASTE_") &&
    !window.SUPABASE_ANON_KEY.includes("PASTE_");

  const db = ready && window.supabase
    ? window.supabase.createClient(
        window.SUPABASE_URL,
        window.SUPABASE_ANON_KEY
      )
    : null;

  const loginPanel = $("#loginPanel");
  const dashboard = $("#dashboardPanel");

  let currentView = "overview";
  let checkingAdmin = false;

  function message(selector, text, isError = false) {
    const el = $(selector);
    if (!el) return;
    el.textContent = text;
    el.classList.toggle("error", isError);
  }

  function esc(value = "") {
    return String(value).replace(/[&<>"']/g, (char) => ({
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;"
    })[char]);
  }

  function date(value) {
    return new Date(value).toLocaleDateString("en-PK", {
      day: "numeric",
      month: "short",
      year: "numeric"
    });
  }

  function setLoading(button, loading, text = "Please wait...") {
    if (!button) return;
    if (loading) {
      button.dataset.originalText = button.textContent;
      button.disabled = true;
      button.textContent = text;
    } else {
      button.disabled = false;
      button.textContent =
        button.dataset.originalText || button.textContent;
    }
  }

  function showView(view) {
    const allowedViews = ["overview", "create", "manage", "reviews"];
    if (!allowedViews.includes(view)) return;

    currentView = view;

    document.querySelectorAll(".admin-view").forEach((section) => {
      section.hidden = true;
    });

    const target = $(`#${view}View`);
    if (target) target.hidden = false;

    document.querySelectorAll(".admin-nav button").forEach((button) => {
      button.classList.toggle("active", button.dataset.view === view);
    });

    const titles = {
      overview: "Dashboard overview",
      create: "Add new content",
      manage: "Manage content",
      reviews: "Patient reviews"
    };

    $("#viewTitle").textContent = titles[view];

    if (view === "manage") loadManage();
    if (view === "reviews") loadReviews();
  }

  // Dashboard navigation
  document.querySelectorAll("[data-view]").forEach((button) => {
    button.addEventListener("click", () => {
      showView(button.dataset.view);
    });
  });

  document.querySelectorAll("[data-go]").forEach((button) => {
    button.addEventListener("click", () => {
      showView(button.dataset.go);
    });
  });

  // Verify authorization through the database function.
  async function verifyAdmin(user) {
    if (checkingAdmin) return;
    checkingAdmin = true;

    try {
      const { data, error } = await db.rpc("is_portfolio_admin");

      if (error || data !== true) {
        await db.auth.signOut();

        loginPanel.hidden = false;
        dashboard.hidden = true;

        message(
          "#loginMessage",
          error
            ? "Admin verification failed. Check the database function and permissions."
            : "This account is not authorised as the doctor administrator.",
          true
        );

        return false;
      }

      loginPanel.hidden = true;
      dashboard.hidden = false;

      $("#adminEmail").textContent = user.email || "";

      await refreshStats();
      showView("overview");

      return true;
    } catch (error) {
      console.error("Admin verification error:", error);

      await db.auth.signOut();

      loginPanel.hidden = false;
      dashboard.hidden = true;

      message(
        "#loginMessage",
        "Could not verify administrator access. Please try again.",
        true
      );

      return false;
    } finally {
      checkingAdmin = false;
    }
  }

  // Dashboard statistics
  async function refreshStats() {
    const { data, error } = await db
      .from("content_items")
      .select("type,is_published");

    if (!error && data) {
      $("#statUpdates").textContent =
        data.filter(x => x.type === "update" && x.is_published).length;

      $("#statCases").textContent =
        data.filter(x => x.type === "case").length;

      $("#statBlogs").textContent =
        data.filter(x => x.type === "blog" && x.is_published).length;
    } else {
      console.error("Statistics error:", error);
    }

    const { count, error: reviewError } = await db
      .from("patient_reviews")
      .select("*", { count: "exact", head: true })
      .eq("is_approved", false);

    if (!reviewError) {
      $("#statReviews").textContent = count ?? 0;
    }
  }

  // Manage content
  async function loadManage() {
    const list = $("#manageList");
    const filter = $("#manageFilter").value;

    list.textContent = "Loading content...";

    let query = db
      .from("content_items")
      .select("*")
      .order("created_at", { ascending: false });

    if (filter !== "all") {
      query = query.eq("type", filter);
    }

    const { data, error } = await query;

    if (error) {
      console.error("Content loading error:", error);
      list.textContent = "Could not load content. Please try again.";
      return;
    }

    list.innerHTML = data.length
      ? data.map(item => `
          <article class="manage-item">
            <div>
              <span class="content-meta">
                ${esc(item.type)} ·
                ${item.is_published ? "Published" : "Draft"} ·
                ${date(item.created_at)}
              </span>
              <strong>${esc(item.title)}</strong>
              <small>${esc(item.excerpt || "")}</small>
            </div>
            <button class="danger-btn" data-delete="${esc(item.id)}">
              Delete
            </button>
          </article>
        `).join("")
      : "<p class='muted'>No content found.</p>";
  }

  $("#manageFilter").addEventListener("change", loadManage);

  $("#manageList").addEventListener("click", async (event) => {
    const button = event.target.closest("[data-delete]");
    if (!button) return;

    if (!confirm("Delete this content permanently?")) return;

    button.disabled = true;

    const { error } = await db
      .from("content_items")
      .delete()
      .eq("id", button.dataset.delete);

    if (error) {
      console.error("Delete error:", error);
      alert("Delete failed. Please try again.");
      button.disabled = false;
      return;
    }

    await loadManage();
    await refreshStats();
  });

  // Patient reviews
  async function loadReviews() {
    const list = $("#adminReviews");
    list.textContent = "Loading reviews...";

    const { data, error } = await db
      .from("patient_reviews")
      .select("*")
      .order("created_at", { ascending: false });

    if (error) {
      console.error("Reviews loading error:", error);
      list.textContent = "Could not load reviews.";
      return;
    }

    list.innerHTML = data.length
      ? data.map(review => `
          <article class="manage-item">
            <div>
              <span class="content-meta">
                ${review.is_approved ? "Approved" : "Pending"} ·
                ${"★".repeat(review.rating)} ·
                ${date(review.created_at)}
              </span>
              <strong>${esc(review.display_name)}</strong>
              <small>${esc(review.message)}</small>
            </div>

            <div class="manage-actions">
              ${!review.is_approved
                ? `<button class="approve-btn"
                    data-approve="${esc(review.id)}">Approve</button>`
                : ""}
              <button class="danger-btn"
                data-review-delete="${esc(review.id)}">Delete</button>
            </div>
          </article>
        `).join("")
      : "<p class='muted'>No reviews submitted yet.</p>";
  }

  $("#adminReviews").addEventListener("click", async (event) => {
    const approveButton = event.target.closest("[data-approve]");
    const deleteButton = event.target.closest("[data-review-delete]");

    if (approveButton) {
      approveButton.disabled = true;

      const { error } = await db
        .from("patient_reviews")
        .update({ is_approved: true })
        .eq("id", approveButton.dataset.approve);

      if (error) {
        console.error("Review approval error:", error);
        alert("Could not approve review.");
      }

      await loadReviews();
      await refreshStats();
    }

    if (deleteButton) {
      if (!confirm("Delete this review permanently?")) return;

      deleteButton.disabled = true;

      const { error } = await db
        .from("patient_reviews")
        .delete()
        .eq("id", deleteButton.dataset.reviewDelete);

      if (error) {
        console.error("Review deletion error:", error);
        alert("Could not delete review.");
        deleteButton.disabled = false;
        return;
      }

      await loadReviews();
      await refreshStats();
    }
  });

  // Secure login
  $("#loginForm").addEventListener("submit", async (event) => {
    event.preventDefault();

    if (!db) {
      message(
        "#loginMessage",
        "Supabase is not configured. Check config.js.",
        true
      );
      return;
    }

    const button = event.currentTarget.querySelector(
      'button[type="submit"]'
    );

    setLoading(button, true, "Signing in...");

    message("#loginMessage", "");

    try {
      const { data, error } = await db.auth.signInWithPassword({
        email: $("#email").value.trim(),
        password: $("#password").value
      });

      if (error) {
        message(
          "#loginMessage",
          "Login failed. Check your email and password.",
          true
        );
        return;
      }

      await verifyAdmin(data.user);
    } catch (error) {
      console.error("Login error:", error);
      message("#loginMessage", "An unexpected login error occurred.", true);
    } finally {
      setLoading(button, false);
    }
  });

  // Logout
  $("#logoutBtn").addEventListener("click", async () => {
    if (!db) return;

    const { error } = await db.auth.signOut();

    if (error) {
      console.error("Logout error:", error);
      alert("Could not log out. Please try again.");
      return;
    }

    location.reload();
  });

  // Save new content
  $("#contentForm").addEventListener("submit", async (event) => {
    event.preventDefault();

    const form = event.currentTarget;
    const button = form.querySelector('button[type="submit"]');

    if (!db) {
      message("#contentMessage", "Supabase is not configured.", true);
      return;
    }

    setLoading(button, true, "Saving...");

    try {
      const { data: userData, error: userError } =
        await db.auth.getUser();

      const user = userData?.user;

      if (userError || !user) {
        message("#contentMessage", "Please sign in again.", true);
        return;
      }

      const type = $("#contentType").value;
      const title = $("#contentTitle").value.trim();
      const excerpt = $("#contentExcerpt").value.trim();
      const body = $("#contentBody").value.trim();
      const published = $("#publishNow").checked;

      if (!title) {
        message("#contentMessage", "Please add a title.", true);
        return;
      }

      const file = $("#contentImage").files[0];
      let image_url = null;

      if (file) {
        if (file.size > 5 * 1024 * 1024) {
          message("#contentMessage", "Image must be 5 MB or smaller.", true);
          return;
        }

        if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
          message("#contentMessage", "Use JPG, PNG or WebP images only.", true);
          return;
        }

        const safeName = file.name
          .toLowerCase()
          .replace(/[^a-z0-9._-]/g, "-");

        const path = `${user.id}/${Date.now()}-${safeName}`;

        const { error: uploadError } = await db.storage
          .from("portfolio-media")
          .upload(path, file, {
            upsert: false,
            contentType: file.type
          });

        if (uploadError) {
          console.error("Image upload error:", uploadError);
          message(
            "#contentMessage",
            "Image upload failed. Check storage policies.",
            true
          );
          return;
        }

        const { data: urlData } = db.storage
          .from("portfolio-media")
          .getPublicUrl(path);

        image_url = urlData.publicUrl;
      }

      const { error } = await db
        .from("content_items")
        .insert({
          type,
          title,
          excerpt,
          body,
          image_url,
          is_published: published,
          author_id: user.id
        });

      if (error) {
        console.error("Content save error:", error);
        message(
          "#contentMessage",
          "Could not save content. Check database permissions.",
          true
        );
        return;
      }

      form.reset();
      $("#publishNow").checked = true;

      message("#contentMessage", "Content saved successfully.");

      await refreshStats();

    } catch (error) {
      console.error("Content submission error:", error);
      message("#contentMessage", "An unexpected error occurred.", true);
    } finally {
      setLoading(button, false);
    }
  });

  // Restore an existing login session
  async function init() {
    if (!db) {
      message(
        "#loginMessage",
        "Complete Supabase setup and check config.js.",
        true
      );
      return;
    }

    try {
      const { data, error } = await db.auth.getSession();

      if (error) {
        console.error("Session error:", error);
        return;
      }

      if (data.session?.user) {
        await verifyAdmin(data.session.user);
      }
    } catch (error) {
      console.error("Dashboard initialization error:", error);
    }
  }

  init();
})();
