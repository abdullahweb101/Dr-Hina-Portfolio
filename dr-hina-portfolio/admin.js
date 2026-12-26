(() => {
  const $ = (s) => document.querySelector(s);
  const ready = window.SUPABASE_URL && window.SUPABASE_ANON_KEY && !window.SUPABASE_URL.includes("PASTE_") && !window.SUPABASE_ANON_KEY.includes("PASTE_");
  const db = ready && window.supabase ? window.supabase.createClient(window.SUPABASE_URL,window.SUPABASE_ANON_KEY) : null;
  const loginPanel=$("#loginPanel"), dashboard=$("#dashboardPanel");
  let currentView="overview";
  function message(target,text,isError=false){const el=$(target);el.textContent=text;el.classList.toggle("error",isError);}
  function esc(v=""){return String(v).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));}
  function date(v){return new Date(v).toLocaleDateString("en-PK",{day:"numeric",month:"short",year:"numeric"});}
  function showView(view){
    currentView=view;
    document.querySelectorAll(".admin-view").forEach(x=>x.hidden=true);
    $(`#${view}View`).hidden=false;
    document.querySelectorAll(".admin-nav button").forEach(b=>b.classList.toggle("active",b.dataset.view===view));
    $("#viewTitle").textContent=({overview:"Dashboard overview",create:"Add new content",manage:"Manage content",reviews:"Patient reviews"})[view];
    if(view==="manage") loadManage(); if(view==="reviews") loadReviews();
  }
  document.querySelectorAll("[data-view]").forEach(b=>b.addEventListener("click",()=>showView(b.dataset.view)));
  document.querySelectorAll("[data-go]").forEach(b=>b.addEventListener("click",()=>showView(b.dataset.go)));
  async function refreshStats(){
    const {data,error}=await db.from("content_items").select("type,is_published");
    if(!error){$("#statUpdates").textContent=data.filter(x=>x.type==="update"&&x.is_published).length;$("#statCases").textContent=data.filter(x=>x.type==="case").length;$("#statBlogs").textContent=data.filter(x=>x.type==="blog"&&x.is_published).length;}
    const {count}=await db.from("patient_reviews").select("*",{count:"exact",head:true}).eq("is_approved",false);
    $("#statReviews").textContent=count??0;
  }
  async function loadManage(){
    const filter=$("#manageFilter").value;
    let query=db.from("content_items").select("*").order("created_at",{ascending:false});
    if(filter!=="all") query=query.eq("type",filter);
    const {data,error}=await query;
    if(error){$("#manageList").textContent="Could not load content.";return;}
    $("#manageList").innerHTML=data.length?data.map(x=>`<article class="manage-item"><div><span class="content-meta">${esc(x.type)} · ${x.is_published?"Published":"Draft"} · ${date(x.created_at)}</span><strong>${esc(x.title)}</strong><small>${esc(x.excerpt||"")}</small></div><button class="danger-btn" data-delete="${x.id}">Delete</button></article>`).join(""):"<p class='muted'>No content found.</p>";
    document.querySelectorAll("[data-delete]").forEach(b=>b.addEventListener("click",async()=>{if(!confirm("Delete this content permanently?"))return;const {error}=await db.from("content_items").delete().eq("id",b.dataset.delete);if(error)alert("Delete failed. Please try again.");else{loadManage();refreshStats();}}));
  }
  async function loadReviews(){
    const {data,error}=await db.from("patient_reviews").select("*").order("created_at",{ascending:false});
    if(error){$("#adminReviews").textContent="Could not load reviews.";return;}
    $("#adminReviews").innerHTML=data.length?data.map(r=>`<article class="manage-item"><div><span class="content-meta">${r.is_approved?"Approved":"Pending"} · ${"★".repeat(r.rating)} · ${date(r.created_at)}</span><strong>${esc(r.display_name)}</strong><small>${esc(r.message)}</small></div><div class="manage-actions">${!r.is_approved?`<button class="approve-btn" data-approve="${r.id}">Approve</button>`:""}<button class="danger-btn" data-review-delete="${r.id}">Delete</button></div></article>`).join(""):"<p class='muted'>No reviews submitted yet.</p>";
    document.querySelectorAll("[data-approve]").forEach(b=>b.addEventListener("click",async()=>{const {error}=await db.from("patient_reviews").update({is_approved:true}).eq("id",b.dataset.approve);if(error)alert("Could not approve review.");else loadReviews();}));
    document.querySelectorAll("[data-review-delete]").forEach(b=>b.addEventListener("click",async()=>{if(!confirm("Delete this review?"))return;const {error}=await db.from("patient_reviews").delete().eq("id",b.dataset.reviewDelete);if(error)alert("Could not delete review.");else{loadReviews();refreshStats();}}));
  }
  $("#manageFilter").addEventListener("change",loadManage);
  $("#loginForm").addEventListener("submit",async e=>{
    e.preventDefault(); if(!db){message("#loginMessage","Supabase is not configured. Complete the setup instructions first.",true);return;}
    const {data,error}=await db.auth.signInWithPassword({email:$("#email").value.trim(),password:$("#password").value});
    if(error){message("#loginMessage","Login failed. Check the email, password and admin setup.",true);return;}
    await verifyAdmin(data.user);
  });
  async function verifyAdmin(user){
    const {data,error}=await db.from("admin_users").select("user_id").eq("user_id",user.id).maybeSingle();
    if(error||!data){await db.auth.signOut();message("#loginMessage","This account is not authorised as the doctor administrator.",true);return;}
    // Reveal the dashboard only after Supabase confirms this user exists in admin_users.
    loginPanel.hidden = true;
    dashboard.hidden = false;
    $("#adminEmail").textContent = user.email || "";
    await refreshStats();
    showView("overview");
  }
  $("#logoutBtn").addEventListener("click",async()=>{await db.auth.signOut();location.reload();});
  $("#contentForm").addEventListener("submit",async e=>{
    e.preventDefault();if(!db){message("#contentMessage","Supabase is not configured.",true);return;}
    const {data:{user}}=await db.auth.getUser();if(!user){message("#contentMessage","Please sign in again.",true);return;}
    const type=$("#contentType").value,title=$("#contentTitle").value.trim(),excerpt=$("#contentExcerpt").value.trim(),body=$("#contentBody").value.trim(),published=$("#publishNow").checked;
    if(!title){message("#contentMessage","Please add a title.",true);return;}
    const file=$("#contentImage").files[0];let image_url=null;
    if(file){
      if(file.size>5*1024*1024){message("#contentMessage","Image must be 5 MB or smaller.",true);return;}
      if(!["image/jpeg","image/png","image/webp"].includes(file.type)){message("#contentMessage","Use JPG, PNG or WebP images only.",true);return;}
      const safeName=file.name.toLowerCase().replace(/[^a-z0-9._-]/g,"-");
      const path=`${user.id}/${Date.now()}-${safeName}`;
      const {error:uploadError}=await db.storage.from("portfolio-media").upload(path,file,{upsert:false,contentType:file.type});
      if(uploadError){message("#contentMessage","Image upload failed. Check storage setup and file size.",true);return;}
      const {data:urlData}=db.storage.from("portfolio-media").getPublicUrl(path);image_url=urlData.publicUrl;
    }
    const {error}=await db.from("content_items").insert({type,title,excerpt,body,image_url,is_published:published,author_id:user.id});
    if(error){console.error(error);message("#contentMessage","Could not save content. Check database setup.",true);return;}
    e.currentTarget.reset();$("#publishNow").checked=true;message("#contentMessage","Content saved successfully.");refreshStats();
  });
  async function init(){
    // Every visit to admin.html starts at the login screen.
    // A previous Supabase session is cleared so the login form is always shown first.
    dashboard.hidden = true;
    loginPanel.hidden = false;

    if(!db){
      message("#loginMessage","Supabase is not configured. Check the project URL and publishable/anon key in config.js.",true);
      return;
    }

    const { error } = await db.auth.signOut();
    if(error){
      console.warn("Could not clear previous session:", error.message);
    }
  }
  init();
})();