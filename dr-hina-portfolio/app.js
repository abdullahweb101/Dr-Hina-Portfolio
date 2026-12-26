
/* =========================================================
   DR HINA PORTFOLIO — PUBLIC WEBSITE
   ========================================================= */

(() => {
  "use strict";

  const $ = (selector) => document.querySelector(selector);

  const configReady =
    window.SUPABASE_URL &&
    window.SUPABASE_ANON_KEY &&
    !window.SUPABASE_URL.includes("PASTE_") &&
    !window.SUPABASE_ANON_KEY.includes("PASTE_");

  const client =
    configReady && window.supabase
      ? window.supabase.createClient(
          window.SUPABASE_URL,
          window.SUPABASE_ANON_KEY
        )
      : null;

  const year = $("#year");
  if (year) year.textContent = new Date().getFullYear();

  const menuToggle = $("#menuToggle");
  const mainNav = $("#mainNav");

  if (menuToggle && mainNav) {
    menuToggle.addEventListener("click", () => {
      const open = mainNav.classList.toggle("nav-open");
      menuToggle.setAttribute("aria-expanded", String(open));
    });

    mainNav.querySelectorAll("a").forEach((link) => {
      link.addEventListener("click", () => {
        mainNav.classList.remove("nav-open");
        menuToggle.setAttribute("aria-expanded", "false");
      });
    });
  }

  function escapeHTML(value = "") {
    return String(value).replace(/[&<>"']/g, (char) => ({
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;"
    })[char]);
  }

  function formatDate(value) {
    if (!value) return "";

    const date = new Date(value);

    if (Number.isNaN(date.getTime())) return "";

    return date.toLocaleDateString("en-PK", {
      day: "numeric",
      month: "short",
      year: "numeric"
    });
  }

  function safeBody(body) {
    const value = String(body || "");

    if (window.DOMPurify) {
      return window.DOMPurify.sanitize(
        value.trim().startsWith("<")
          ? value
          : escapeHTML(value).replace(/\n/g, "<br>"),
        { USE_PROFILES: { html: true } }
      );
    }

    return escapeHTML(value).replace(/\n/g, "<br>");
  }

  function card(item, label) {
    const image = item.image_url
      ? `<img src="${escapeHTML(item.image_url)}"
          alt="${escapeHTML(item.title)}" loading="lazy">`
      : `<div class="content-placeholder">HM</div>`;

    const slug = item.slug || String(item.title || "")
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "");

    const articleUrl = `article.html?slug=${encodeURIComponent(slug)}`;

    const isArticle = item.type === "blog";

    const readMore = isArticle
      ? `<a class="read-article-link" href="${articleUrl}">Read Full Article →</a>`
      : item.body
        ? `<details>
            <summary>Read more</summary>
            <div class="detail-body">${safeBody(item.body)}</div>
          </details>`
        : "";

    return `
      <article class="content-card">
        ${image}
        <div class="content-card-body">
          <span class="content-meta">
            ${escapeHTML(label)} · ${escapeHTML(formatDate(item.created_at))}
          </span>
          <h3>${escapeHTML(item.title)}</h3>
          <p>${escapeHTML(item.excerpt || "").slice(0, 220)}</p>
          ${readMore}
        </div>
      </article>
    `;
  }

  async function loadItems(type, target, label, emptyText) {
    const container = $(target);
    if (!container || !client) return;

    try {
      const { data, error } = await client
        .from("content_items")
        .select("id,type,title,excerpt,body,image_url,created_at,slug")
        .eq("type", type)
        .eq("is_published", true)
        .order("created_at", { ascending: false })
        .limit(12);

      if (error) throw error;

      container.innerHTML = data && data.length
        ? data.map((item) => card(item, label)).join("")
        : `<div class="empty-state">${escapeHTML(emptyText)}</div>`;

    } catch (error) {
      console.warn("Could not load " + type + ":", error);
      container.innerHTML =
        `<div class="empty-state">Content could not be loaded right now.</div>`;
    }
  }

  async function loadReviews() {
    const container = $("#reviewsList");
    if (!container || !client) return;

    try {
      const { data, error } = await client
        .from("patient_reviews")
        .select("id,display_name,rating,message,created_at")
        .eq("is_approved", true)
        .order("created_at", { ascending: false })
        .limit(8);

      if (error) throw error;

      container.innerHTML = data && data.length
        ? data.map((review) => {
            const rating = Math.max(
              0,
              Math.min(5, Number(review.rating) || 0)
            );

            return `
              <article class="review-card">
                <div class="stars">
                  ${"★".repeat(rating)}${"☆".repeat(5 - rating)}
                </div>
                <p>“${escapeHTML(review.message)}”</p>
                <strong>${escapeHTML(review.display_name)}</strong>
                <small>${escapeHTML(formatDate(review.created_at))}</small>
              </article>
            `;
          }).join("")
        : `<div class="empty-state">No public reviews yet.</div>`;

    } catch (error) {
      console.warn("Could not load reviews:", error);
      container.innerHTML =
        `<div class="empty-state">Reviews could not be loaded right now.</div>`;
    }
  }

  if (client) {
    loadItems(
      "update",
      "#updatesList",
      "UPDATE",
      "Professional updates will appear here when published."
    );

    loadItems(
      "case",
      "#casesList",
      "CASE STUDY",
      "No case studies have been published yet."
    );

    loadItems(
      "blog",
      "#blogsList",
      "ARTICLE",
      "Articles will appear here when published."
    );

    loadItems(
      "gallery",
      "#galleryList",
      "GALLERY",
      "Gallery images will appear here when published."
    );

    loadReviews();
  } else {
    console.info("Supabase is not configured. Live content is unavailable.");
  }

  const reviewForm = $("#reviewForm");

  if (reviewForm) {
    reviewForm.addEventListener("submit", async (event) => {
      event.preventDefault();

      const msg = $("#reviewMessage");

      if (!client) {
        msg.textContent =
          "The review service is unavailable. Please try again later.";
        return;
      }

      const submitButton = reviewForm.querySelector('button[type="submit"]');
      submitButton.disabled = true;
      submitButton.textContent = "Submitting...";

      try {
        const form = new FormData(reviewForm);

        const payload = {
          display_name: String(form.get("name") || "").trim(),
          rating: Number(form.get("rating")),
          message: String(form.get("message") || "").trim(),
          is_approved: false
        };

        if (
          !payload.display_name ||
          !payload.message ||
          payload.message.length > 1000 ||
          payload.rating < 1 ||
          payload.rating > 5
        ) {
          throw new Error("Please check your name, rating and review.");
        }

        const { error } = await client
          .from("patient_reviews")
          .insert(payload);

        if (error) throw error;

        reviewForm.reset();
        msg.textContent =
          "Thank you. Your review has been submitted for moderation.";

      } catch (error) {
        console.error(error);
        msg.textContent =
          "Review could not be submitted: " + error.message;
      } finally {
        submitButton.disabled = false;
        submitButton.textContent = "Submit review";
      }
    });
  }
})();
