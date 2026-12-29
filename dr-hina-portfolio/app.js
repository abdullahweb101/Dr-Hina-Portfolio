
/* =========================================================
   DR HINA PORTFOLIO — PUBLIC WEBSITE
   Homepage dynamic content + patient reviews
   Health & Education are displayed on separate page
   ========================================================= */

(() => {
  "use strict";

  const $ = (selector) => document.querySelector(selector);

  /* ---------------------------------------------------------
     SUPABASE CONFIGURATION
  --------------------------------------------------------- */

  const configReady =
    typeof window.SUPABASE_URL === "string" &&
    typeof window.SUPABASE_ANON_KEY === "string" &&
    window.SUPABASE_URL.length > 0 &&
    window.SUPABASE_ANON_KEY.length > 0 &&
    !window.SUPABASE_URL.includes("PASTE_") &&
    !window.SUPABASE_ANON_KEY.includes("PASTE_");

  let client = null;

  if (configReady && window.supabase) {
    try {
      client = window.supabase.createClient(
        window.SUPABASE_URL,
        window.SUPABASE_ANON_KEY
      );
    } catch (error) {
      console.error("Supabase initialization failed:", error);
    }
  }

  /* ---------------------------------------------------------
     FOOTER YEAR
  --------------------------------------------------------- */

  const year = $("#year");

  if (year) {
    year.textContent = new Date().getFullYear();
  }

  /* ---------------------------------------------------------
     MOBILE NAVIGATION
  --------------------------------------------------------- */

  const menuToggle = $("#menuToggle");
  const mainNav = $("#mainNav");

  if (menuToggle && mainNav) {
    menuToggle.addEventListener("click", () => {
      const isOpen = mainNav.classList.toggle("nav-open");

      menuToggle.setAttribute(
        "aria-expanded",
        String(isOpen)
      );
    });

    mainNav.querySelectorAll("a").forEach((link) => {
      link.addEventListener("click", () => {
        mainNav.classList.remove("nav-open");

        menuToggle.setAttribute(
          "aria-expanded",
          "false"
        );
      });
    });
  }

  /* ---------------------------------------------------------
     HTML ESCAPING
  --------------------------------------------------------- */

  function escapeHTML(value = "") {
    return String(value).replace(/[&<>"']/g, (char) => {
      const entities = {
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;"
      };

      return entities[char];
    });
  }

  /* ---------------------------------------------------------
     SAFE IMAGE URL
  --------------------------------------------------------- */

  function safeImageUrl(value) {
    if (!value) return "";

    try {
      const url = new URL(
        value,
        window.location.origin
      );

      if (
        url.protocol !== "https:" &&
        url.protocol !== "http:"
      ) {
        return "";
      }

      return url.href;
    } catch (error) {
      return "";
    }
  }

  /* ---------------------------------------------------------
     DATE FORMAT
  --------------------------------------------------------- */

  function formatDate(value) {
    if (!value) return "";

    const date = new Date(value);

    if (Number.isNaN(date.getTime())) {
      return "";
    }

    return date.toLocaleDateString("en-PK", {
      day: "numeric",
      month: "short",
      year: "numeric"
    });
  }

  /* ---------------------------------------------------------
     SLUG GENERATOR
  --------------------------------------------------------- */

  function createSlug(value = "") {
    return String(value)
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "");
  }

  /* ---------------------------------------------------------
     ARTICLE DETAIL URL
  --------------------------------------------------------- */

  function getDetailUrl(item) {
    const slug =
      item.slug || createSlug(item.title);

    const params = new URLSearchParams();

    if (slug) {
      params.set("slug", slug);
    }

    if (item.id) {
      params.set("id", item.id);
    }

    return `article.html?${params.toString()}`;
  }

  /* ---------------------------------------------------------
     CONTENT CARD
  --------------------------------------------------------- */

  function card(item, label) {
    const imageUrl = safeImageUrl(item.image_url);

    const image = imageUrl
      ? `
        <img
          src="${escapeHTML(imageUrl)}"
          alt="${escapeHTML(item.title || "Dr Hina Murtaza")}"
          loading="lazy"
        >
      `
      : `
        <div class="content-placeholder">
          HM
        </div>
      `;

    const detailUrl = getDetailUrl(item);

    const dateText = item.created_at
      ? " · " + escapeHTML(formatDate(item.created_at))
      : "";

    return `
      <article class="content-card">

        ${image}

        <div class="content-card-body">

          <span class="content-meta">
            ${escapeHTML(label)}${dateText}
          </span>

          <h3>
            ${escapeHTML(item.title || "")}
          </h3>

          <p>
            ${escapeHTML(item.excerpt || "").slice(0, 220)}
          </p>

          <a
            class="read-article-link"
            href="${escapeHTML(detailUrl)}"
            aria-label="Read more about ${escapeHTML(item.title || "article")}"
          >
            Read More →
          </a>

        </div>

      </article>
    `;
  }

  /* ---------------------------------------------------------
     LOAD PUBLISHED CONTENT
  --------------------------------------------------------- */

  async function loadItems(
    type,
    target,
    label,
    emptyText
  ) {
    const container = $(target);

    if (!container) {
      console.info(
        `Homepage container not found: ${target}`
      );
      return;
    }

    if (!client) {
      container.innerHTML = `
        <div class="empty-state">
          Content service is temporarily unavailable.
        </div>
      `;
      return;
    }

    try {
      console.info(
        `Loading published ${type} content...`
      );

      const { data, error } = await client
        .from("content_items")
        .select(
          "id,type,title,excerpt,body,image_url,created_at,slug"
        )
        .eq("type", type)
        .eq("is_published", true)
        .order("created_at", {
          ascending: false
        })
        .limit(12);

      if (error) {
        throw error;
      }

      const items = data || [];

      console.info(
        `${type}: ${items.length} published records loaded.`
      );

      if (items.length > 0) {
        container.innerHTML = items
          .map((item) => card(item, label))
          .join("");
      } else {
        container.innerHTML = `
          <div class="empty-state">
            ${escapeHTML(emptyText)}
          </div>
        `;
      }

    } catch (error) {
      console.error(
        `Could not load ${type} content:`,
        error
      );

      container.innerHTML = `
        <div class="empty-state">
          Content could not be loaded right now.
        </div>
      `;
    }
  }

  /* ---------------------------------------------------------
     PATIENT REVIEWS
     Only approved reviews are displayed.
     Initially show 3 reviews.
  --------------------------------------------------------- */

  async function loadReviews() {
    const container = $("#reviewsList");

    if (!container) return;

    const oldButton = $("#showMoreReviews");

    if (oldButton) {
      oldButton.remove();
    }

    if (!client) {
      container.innerHTML = `
        <div class="empty-state">
          Reviews are temporarily unavailable.
        </div>
      `;
      return;
    }

    try {
      const { data, error } = await client
        .from("patient_reviews")
        .select(
          "id,display_name,rating,message,created_at"
        )
        .eq("is_approved", true)
        .order("created_at", {
          ascending: false
        });

      if (error) {
        throw error;
      }

      const reviews = data || [];

      const initialLimit = 3;

      let showAllReviews = false;

      if (reviews.length === 0) {
        container.innerHTML = `
          <div class="empty-state">
            No public reviews yet.
          </div>
        `;
        return;
      }

      function renderReviews() {
        const visibleReviews = showAllReviews
          ? reviews
          : reviews.slice(0, initialLimit);

        container.innerHTML = visibleReviews
          .map((review) => {
            const rating = Math.max(
              0,
              Math.min(
                5,
                Number(review.rating) || 0
              )
            );

            return `
              <article class="review-card">

                <div class="stars">
                  ${"★".repeat(rating)}${"☆".repeat(5 - rating)}
                </div>

                <p>
                  “${escapeHTML(review.message || "")}”
                </p>

                <strong>
                  ${escapeHTML(review.display_name || "Patient")}
                </strong>

                <small>
                  ${escapeHTML(formatDate(review.created_at))}
                </small>

              </article>
            `;
          })
          .join("");
      }

      renderReviews();

      if (reviews.length > initialLimit) {
        const button = document.createElement("button");

        button.type = "button";
        button.id = "showMoreReviews";
        button.className = "btn btn-light";
        button.textContent = "Show More Reviews";

        button.setAttribute(
          "aria-expanded",
          "false"
        );

        button.style.marginTop = "24px";
        button.style.cursor = "pointer";

        button.addEventListener("click", () => {
          showAllReviews = !showAllReviews;

          renderReviews();

          button.textContent = showAllReviews
            ? "Show Less Reviews"
            : "Show More Reviews";

          button.setAttribute(
            "aria-expanded",
            String(showAllReviews)
          );

          if (!showAllReviews) {
            container.scrollIntoView({
              behavior: "smooth",
              block: "start"
            });
          }
        });

        container.insertAdjacentElement(
          "afterend",
          button
        );
      }

    } catch (error) {
      console.error(
        "Could not load patient reviews:",
        error
      );

      container.innerHTML = `
        <div class="empty-state">
          Reviews could not be loaded right now.
        </div>
      `;
    }
  }

  /* ---------------------------------------------------------
     LOAD HOMEPAGE CONTENT
     
     Health and Education are intentionally excluded.
     They are displayed on health-education.html.
  --------------------------------------------------------- */

  if (client) {

    loadItems(
      "update",
      "#updatesList",
      "PROFESSIONAL UPDATE",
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
    console.error(
      "Supabase is not configured or the Supabase library is unavailable."
    );
  }

  /* ---------------------------------------------------------
     PATIENT REVIEW SUBMISSION
  --------------------------------------------------------- */

  const reviewForm = $("#reviewForm");

  if (reviewForm) {
    reviewForm.addEventListener(
      "submit",
      async (event) => {
        event.preventDefault();

        const msg = $("#reviewMessage");

        if (!client) {
          if (msg) {
            msg.textContent =
              "The review service is unavailable. Please try again later.";
          }
          return;
        }

        const submitButton = reviewForm.querySelector(
          'button[type="submit"]'
        );

        if (!submitButton) {
          console.error(
            "Review form submit button not found."
          );
          return;
        }

        submitButton.disabled = true;
        submitButton.textContent = "Submitting...";

        try {
          const form = new FormData(reviewForm);

          const payload = {
            display_name: String(
              form.get("name") || ""
            ).trim(),

            rating: Number(
              form.get("rating")
            ),

            message: String(
              form.get("message") || ""
            ).trim(),

            is_approved: false
          };

          if (
            !payload.display_name ||
            !payload.message ||
            payload.message.length > 1000 ||
            payload.rating < 1 ||
            payload.rating > 5
          ) {
            throw new Error(
              "Please check your name, rating and review."
            );
          }

          const { error } = await client
            .from("patient_reviews")
            .insert(payload);

          if (error) {
            throw error;
          }

          reviewForm.reset();

          if (msg) {
            msg.textContent =
              "Thank you. Your review has been submitted for moderation.";
          }

        } catch (error) {
          console.error(
            "Review submission failed:",
            error
          );

          if (msg) {
            msg.textContent =
              "Review could not be submitted: " +
              error.message;
          }

        } finally {
          submitButton.disabled = false;
          submitButton.textContent = "Submit review";
        }
      }
    );
  }

})();
