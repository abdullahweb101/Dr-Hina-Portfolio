<script src="https://cdn.jsdelivr.net/npm/dompurify@3.2.6/dist/purify.min.js"></script>
(() => {
  const $ = (s) => document.querySelector(s);
  const configReady = window.SUPABASE_URL && window.SUPABASE_ANON_KEY &&
    !window.SUPABASE_URL.includes("PASTE_") && !window.SUPABASE_ANON_KEY.includes("PASTE_");
  const supabase = configReady && window.supabase ? window.supabase.createClient(window.SUPABASE_URL, window.SUPABASE_ANON_KEY) : null;
  $("#year").textContent = new Date().getFullYear();
  $("#menuToggle").addEventListener("click", () => {
    const nav = $("#mainNav"); const open = nav.classList.toggle("nav-open");
    $("#menuToggle").setAttribute("aria-expanded", String(open));
  });
  document.querySelectorAll("#mainNav a").forEach(a => a.addEventListener("click", () => $("#mainNav").classList.remove("nav-open")));

  function escapeHTML(value="") {
    return String(value).replace(/[&<>"']/g, c => ({ "&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;" }[c]));
  }
  function formatDate(value) {
    return new Date(value).toLocaleDateString("en-PK", {day:"numeric",month:"short",year:"numeric"});
  }
  
function card(item, label) {
  const image = item.image_url
    ? `<img src="${escapeHTML(item.image_url)}" alt="${escapeHTML(item.title)}" loading="lazy">`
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
          <div class="detail-body">
            ${DOMPurify.sanitize(item.body.trim().startsWith("<")
              ? item.body
              : escapeHTML(item.body).replace(/\n/g, "<br>"))}
          </div>
        </details>`
      : "";

  return `
    <article class="content-card">
      ${image}
      <div class="content-card-body">
        <span class="content-meta">
          ${escapeHTML(label)} · ${formatDate(item.created_at)}
        </span>
        <h3>${escapeHTML(item.title)}</h3>
        <p>${escapeHTML(item.excerpt || "").slice(0,220)}</p>
        ${readMore}
      </div>
    </article>
  `;
}

  async function loadItems(type, target, label, empty) {
    if (!supabase) return;
    const { data, error } = await supabase.from("content_items").select("id,type,title,excerpt,body,image_url,created_at,slug").eq("type",type).eq("is_published",true).order("created_at",{ascending:false}).limit(12);
    if (error) { console.warn(error); return; }
    $(target).innerHTML = data.length ? data.map(x => card(x,label)).join("") : `<div class="empty-state">${empty}</div>`;
  }
  async function loadReviews() {
    if (!supabase) return;
    const { data, error } = await supabase.from("patient_reviews").select("id,display_name,rating,message,created_at").eq("is_approved",true).order("created_at",{ascending:false}).limit(8);
    if (error) { console.warn(error); return; }
    $("#reviewsList").innerHTML = data.length ? data.map(r => `<article class="review-card"><div class="stars">${"★".repeat(Number(r.rating))}${"☆".repeat(5-Number(r.rating))}</div><p>“${escapeHTML(r.message)}”</p><strong>${escapeHTML(r.display_name)}</strong><small>${formatDate(r.created_at)}</small></article>`).join("") : `<div class="empty-state">No public reviews yet.</div>`;
  }
  if (supabase) {
    loadItems("update","#updatesList","UPDATE","Professional updates will appear here when published.");
    loadItems("case","#casesList","CASE STUDY","No case studies have been published yet.");
    loadItems("blog","#blogsList","ARTICLE","Articles will appear here when published.");
    loadItems("gallery","#galleryList","GALLERY","Gallery images will appear here when published.");
    loadReviews();
  } else {
    console.info("Add Supabase URL and anon key in config.js to enable live content.");
  }

  $("#reviewForm").addEventListener("submit", async (event) => {
    event.preventDefault();
    const msg = $("#reviewMessage");
    if (!supabase) { msg.textContent = "The review service is not configured yet. Please try again later."; return; }
    const form = new FormData(event.currentTarget);
    const payload = {display_name:String(form.get("name")).trim(), rating:Number(form.get("rating")), message:String(form.get("message")).trim(), is_approved:false};
    if (!payload.display_name || !payload.message || payload.message.length > 1000) { msg.textContent = "Please check the name and review."; return; }
    const { error } = await supabase.from("patient_reviews").insert(payload);
    if (error) { console.error(error); msg.textContent = "Review could not be submitted. Please try again later."; return; }
    event.currentTarget.reset();
    msg.textContent = "Thank you. Your review has been submitted for moderation.";
  });
})();
