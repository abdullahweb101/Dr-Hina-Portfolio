(() => {
  const $ = (s) => document.querySelector(s);
  $("#year").textContent = new Date().getFullYear();

  const toggle = $("#menuToggle");
  const nav = $("#mainNav");
  toggle.addEventListener("click", () => {
    const open = nav.classList.toggle("open");
    toggle.setAttribute("aria-expanded", String(open));
  });
  nav.querySelectorAll("a").forEach(a => a.addEventListener("click", () => nav.classList.remove("open")));

  const configured = window.SUPABASE_URL && window.SUPABASE_ANON_KEY &&
    window.supabase && !window.SUPABASE_URL.includes("PASTE_");
  if (!configured) return;
  const db = window.supabase.createClient(window.SUPABASE_URL, window.SUPABASE_ANON_KEY);

  const esc = value => String(value ?? "").replace(/[&<>"']/g, c => ({
    "&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"
  })[c]);

  function card(item) {
    return `<article class="content-card">
      ${item.image_url ? `<img src="${esc(item.image_url)}" alt="" loading="lazy">` : ""}
      <span class="content-meta">${esc(item.type)} · ${new Date(item.created_at).toLocaleDateString("en-PK")}</span>
      <h3>${esc(item.title)}</h3>
      <p>${esc(item.excerpt || item.body || "")}</p>
    </article>`;
  }

  async function loadContent(type, target) {
    const { data, error } = await db.from("content_items")
      .select("id,type,title,excerpt,body,image_url,created_at")
      .eq("type", type).eq("is_published", true)
      .order("created_at", { ascending: false }).limit(6);
    if (error) { console.warn("Could not load", type, error); return; }
    $(target).innerHTML = data.length ? data.map(card).join("") :
      `<p class="empty-state">No ${type === "blog" ? "articles" : type + "s"} have been published yet.</p>`;
  }

  async function loadReviews() {
    const { data, error } = await db.from("patient_reviews")
      .select("display_name,rating,message,created_at")
      .eq("is_approved", true).order("created_at", { ascending: false }).limit(6);
    if (error) { console.warn("Could not load reviews", error); return; }
    $("#reviewsList").innerHTML = data.length ? data.map(r => `
      <article class="review-card"><div class="review-stars" aria-label="${r.rating} out of 5 stars">${"★".repeat(r.rating)}${"☆".repeat(5-r.rating)}</div>
      <p>${esc(r.message)}</p><b>${esc(r.display_name)}</b></article>`).join("") :
      `<p class="empty-state">Approved reviews will appear here.</p>`;
  }

  async function loadGallery() {
    const { data, error } = await db.from("content_items")
      .select("title,image_url").eq("type","gallery").eq("is_published",true)
      .not("image_url","is",null).order("created_at",{ascending:false}).limit(9);
    if (error) return;
    if (data.length) $("#galleryList").innerHTML = data.map(x =>
      `<img class="gallery-item" src="${esc(x.image_url)}" alt="${esc(x.title)}" loading="lazy">`
    ).join("");
  }

  $("#reviewForm").addEventListener("submit", async e => {
    e.preventDefault();
    const status = $("#reviewMessage");
    status.textContent = "Submitting...";
    const { error } = await db.from("patient_reviews").insert({
      display_name: $("#reviewName").value.trim(),
      rating: Number($("#reviewRating").value),
      message: $("#reviewText").value.trim(),
      is_approved: false
    });
    if (error) {
      console.error(error);
      status.textContent = "Your review could not be submitted. Please try again later.";
      return;
    }
    e.target.reset();
    status.textContent = "Thank you. Your review has been submitted for moderation.";
  });

  loadContent("update", "#updatesList");
  loadContent("case", "#casesList");
  loadContent("blog", "#blogsList");
  loadGallery();
  loadReviews();
})();