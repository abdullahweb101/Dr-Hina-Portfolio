(() => {
  "use strict";
  const $ = s => document.querySelector(s);
  const configured = window.SUPABASE_URL && window.SUPABASE_ANON_KEY &&
    window.supabase && !window.SUPABASE_URL.includes("PASTE_");
  const db = configured ? window.supabase.createClient(window.SUPABASE_URL, window.SUPABASE_ANON_KEY) : null;
  const loginPanel = $("#loginPanel"), dashboard = $("#dashboardPanel");
  let busy = false;

  const esc = v => String(v ?? "").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  const date = v => new Date(v).toLocaleDateString("en-PK",{day:"numeric",month:"short",year:"numeric"});
  function msg(selector,text,error=false){const el=$(selector);el.textContent=text;el.classList.toggle("error",error);}
  function loading(button,on,label="Please wait..."){if(!button)return;if(on){button.dataset.old=button.textContent;button.disabled=true;button.textContent=label;}else{button.disabled=false;button.textContent=button.dataset.old||button.textContent;}}

  async function verifyAdmin(user){
    if(busy)return false;
    busy=true;
    try{
      const {data,error}=await db.rpc("is_portfolio_admin");
      if(error || data !== true){
        await db.auth.signOut();
        loginPanel.hidden=false;dashboard.hidden=true;
        msg("#loginMessage",error ? "Admin verification failed. Check that the database setup SQL has been run." : "This account is not authorised as a doctor administrator.",true);
        return false;
      }
      loginPanel.hidden=true;dashboard.hidden=false;$("#adminEmail").textContent=user.email||"";
      await refreshStats();showView("overview");return true;
    }catch(e){console.error(e);await db.auth.signOut();msg("#loginMessage","Could not verify administrator access.",true);return false;}
    finally{busy=false;}
  }

  function showView(view){
    const valid=["overview","create","manage","reviews"];if(!valid.includes(view))return;
    document.querySelectorAll(".admin-view").forEach(x=>x.hidden=true);
    $(`#${view}View`).hidden=false;
    document.querySelectorAll(".admin-nav button").forEach(b=>b.classList.toggle("active",b.dataset.view===view));
    $("#viewTitle").textContent=({overview:"Dashboard overview",create:"Add new content",manage:"Manage content",reviews:"Patient reviews"})[view];
    if(view==="manage")loadManage();if(view==="reviews")loadReviews();
  }
  document.querySelectorAll("[data-view]").forEach(b=>b.addEventListener("click",()=>showView(b.dataset.view)));
  document.querySelectorAll("[data-go]").forEach(b=>b.addEventListener("click",()=>showView(b.dataset.go)));

  async function refreshStats(){
    const {data,error}=await db.from("content_items").select("type,is_published");
    if(!error&&data){
      $("#statUpdates").textContent=data.filter(x=>x.type==="update"&&x.is_published).length;
      $("#statCases").textContent=data.filter(x=>x.type==="case").length;
      $("#statBlogs").textContent=data.filter(x=>x.type==="blog"&&x.is_published).length;
    }
    const {count}=await db.from("patient_reviews").select("*",{count:"exact",head:true}).eq("is_approved",false);
    $("#statReviews").textContent=count??0;
  }

  async function loadManage(){
    const list=$("#manageList");list.textContent="Loading content...";
    let q=db.from("content_items").select("*").order("created_at",{ascending:false});
    if($("#manageFilter").value!=="all")q=q.eq("type",$("#manageFilter").value);
    const {data,error}=await q;
    if(error){console.error(error);list.textContent="Could not load content.";return;}
    list.innerHTML=data.length?data.map(x=>`<article class="manage-item"><div><span class="content-meta">${esc(x.type)} · ${x.is_published?"Published":"Draft"} · ${date(x.created_at)}</span><strong>${esc(x.title)}</strong><small>${esc(x.excerpt||"")}</small></div><button class="danger-btn" data-delete="${esc(x.id)}">Delete</button></article>`).join(""):"<p class='muted'>No content found.</p>";
  }
  $("#manageFilter").addEventListener("change",loadManage);
  $("#manageList").addEventListener("click",async e=>{
    const b=e.target.closest("[data-delete]");if(!b||!confirm("Delete this content permanently?"))return;
    b.disabled=true;const {error}=await db.from("content_items").delete().eq("id",b.dataset.delete);
    if(error){console.error(error);alert("Delete failed.");b.disabled=false;return;}await loadManage();await refreshStats();
  });

  async function loadReviews(){
    const list=$("#adminReviews");list.textContent="Loading reviews...";
    const {data,error}=await db.from("patient_reviews").select("*").order("created_at",{ascending:false});
    if(error){console.error(error);list.textContent="Could not load reviews.";return;}
    list.innerHTML=data.length?data.map(r=>`<article class="manage-item"><div><span class="content-meta">${r.is_approved?"Approved":"Pending"} · ${"★".repeat(r.rating)} · ${date(r.created_at)}</span><strong>${esc(r.display_name)}</strong><small>${esc(r.message)}</small></div><div class="manage-actions">${!r.is_approved?`<button class="approve-btn" data-approve="${esc(r.id)}">Approve</button>`:""}<button class="danger-btn" data-review-delete="${esc(r.id)}">Delete</button></div></article>`).join(""):"<p class='muted'>No reviews submitted yet.</p>";
  }
  $("#adminReviews").addEventListener("click",async e=>{
    const a=e.target.closest("[data-approve]"),d=e.target.closest("[data-review-delete]");
    if(a){a.disabled=true;const {error}=await db.from("patient_reviews").update({is_approved:true}).eq("id",a.dataset.approve);if(error)alert("Could not approve review.");await loadReviews();await refreshStats();}
    if(d){if(!confirm("Delete this review?"))return;d.disabled=true;const {error}=await db.from("patient_reviews").delete().eq("id",d.dataset.reviewDelete);if(error){alert("Could not delete review.");d.disabled=false;return;}await loadReviews();await refreshStats();}
  });

  $("#loginForm").addEventListener("submit",async e=>{
    e.preventDefault();if(!db){msg("#loginMessage","Supabase is not configured. Check config.js.",true);return;}
    const button=e.currentTarget.querySelector('button[type="submit"]');loading(button,true,"Signing in...");msg("#loginMessage","");
    try{
      const {data,error}=await db.auth.signInWithPassword({email:$("#email").value.trim(),password:$("#password").value});
      if(error){msg("#loginMessage","Login failed. Check the email and password.",true);return;}
      await verifyAdmin(data.user);
    }catch(err){console.error(err);msg("#loginMessage","Unexpected login error.",true);}
    finally{loading(button,false);}
  });

  $("#logoutBtn").addEventListener("click",async()=>{
    const {error}=await db.auth.signOut();if(error){alert("Could not log out.");return;}location.reload();
  });

  $("#contentForm").addEventListener("submit",async e=>{
    e.preventDefault();const form=e.currentTarget,button=form.querySelector('button[type="submit"]');
    loading(button,true,"Saving...");msg("#contentMessage","");
    try{
      const {data:userData,error:userError}=await db.auth.getUser();const user=userData?.user;
      if(userError||!user){msg("#contentMessage","Please sign in again.",true);return;}
      const type=$("#contentType").value,title=$("#contentTitle").value.trim(),excerpt=$("#contentExcerpt").value.trim(),body=$("#contentBody").value.trim(),published=$("#publishNow").checked;
      if(!title){msg("#contentMessage","Please add a title.",true);return;}
      const file=$("#contentImage").files[0];let image_url=null;
      if(file){
        if(file.size>5*1024*1024){msg("#contentMessage","Image must be 5 MB or smaller.",true);return;}
        if(!["image/jpeg","image/png","image/webp"].includes(file.type)){msg("#contentMessage","Use JPG, PNG or WebP only.",true);return;}
        const safe=file.name.toLowerCase().replace(/[^a-z0-9._-]/g,"-"),path=`${user.id}/${Date.now()}-${safe}`;
        const {error:upError}=await db.storage.from("portfolio-media").upload(path,file,{upsert:false,contentType:file.type});
        if(upError){console.error(upError);msg("#contentMessage","Image upload failed. Check storage setup.",true);return;}
        image_url=db.storage.from("portfolio-media").getPublicUrl(path).data.publicUrl;
      }
      const {error}=await db.from("content_items").insert({type,title,excerpt,body,image_url,is_published:published,author_id:user.id});
      if(error){console.error(error);msg("#contentMessage","Could not save content. Check database setup.",true);return;}
      form.reset();$("#publishNow").checked=true;msg("#contentMessage","Content saved successfully.");await refreshStats();
    }catch(err){console.error(err);msg("#contentMessage","Unexpected error while saving.",true);}
    finally{loading(button,false);}
  });

  async function init(){
    if(!db){msg("#loginMessage","Configure Supabase URL and publishable key in config.js.",true);return;}
    const {data,error}=await db.auth.getSession();
    if(error){console.error(error);return;}
    if(data.session?.user)await verifyAdmin(data.session.user);
  }
  init();
})();