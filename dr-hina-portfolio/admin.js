/* =========================================================
   DR HINA PORTFOLIO — COMPLETE ADMIN DASHBOARD
   Authentication + Content + Reviews + Appointments
   Patient Inquiries + Clinic Settings + Calendar
   Health + Education + Categorised Case Studies
   ========================================================= */

(() => {
  "use strict";

  const $ = (id) => document.getElementById(id);

  let db = null;
  let currentUser = null;
  let quill = null;
  let currentImageUrl = "";
  let busy = false;
  let calendarAppointments = [];
  let selectedCalendarDate = new Date();

  const BUCKET = "portfolio-media";

  const VIEW_NAMES = [
    "overview",
    "create",
    "manage",
    "reviews",
    "appointments",
    "inquiries",
    "calendar",
    "settings"
  ];

  const INQUIRY_STATUSES = [
    ["new", "New"],
    ["in_progress", "In Progress"],
    ["resolved", "Resolved"],
    ["closed", "Closed"]
  ];

  /* =========================================================
     GENERAL HELPERS
     ========================================================= */

  function message(element, text, type = "") {
    if (!element) return;
    element.textContent = text;
    element.className = type;
  }

  function showLogin(text = "") {
    $("loginPanel").hidden = false;
    $("dashboardPanel").hidden = true;
    message($("loginMessage"), text, text ? "admin-error" : "");
  }

  function showDashboard() {
    $("loginPanel").hidden = true;
    $("dashboardPanel").hidden = false;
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

  function contentTypeLabel(type) {
    const labels = {
      update: "News / Update",
      case: "Case Study",
      blog: "Article / Blog",
      gallery: "Gallery",
      health: "Health",
      education: "Education",
      service: "Detailed Service"
    };

    return labels[type] || "Content";
  }

  function cleanHTML(html) {
    if (window.DOMPurify) {
      return window.DOMPurify.sanitize(html, {
        USE_PROFILES: { html: true }
      });
    }

    return escapeHTML(html);
  }

  function setBusy(button, state, busyText = "Please wait...") {
    if (!button) return;

    if (state) {
      if (!button.dataset.originalText) {
        button.dataset.originalText = button.textContent;
      }

      button.disabled = true;
      button.textContent = busyText;
    } else {
      button.disabled = false;

      if (button.dataset.originalText) {
        button.textContent = button.dataset.originalText;
        delete button.dataset.originalText;
      }
    }
  }

  function localISODate(date) {
    return [
      date.getFullYear(),
      String(date.getMonth() + 1).padStart(2, "0"),
      String(date.getDate()).padStart(2, "0")
    ].join("-");
  }

  function localDateLabel(value) {
    if (!value) return "Not provided";

    const date = new Date(value + "T00:00:00");

    if (Number.isNaN(date.getTime())) return "Not provided";

    return date.toLocaleDateString("en-GB", {
      day: "2-digit",
      month: "short",
      year: "numeric"
    });
  }

  /* =========================================================
     CASE STUDY CATEGORY + PROCEDURE FIELDS
     ========================================================= */

  function toggleCaseFields() {
    const typeField = $("contentType");
    const caseFields = $("caseFields");

    if (!typeField || !caseFields) return;

    const isCase = typeField.value === "case";

    caseFields.hidden = !isCase;

    const categoryField = $("caseCategory");
    const procedureField = $("procedureName");

    if (categoryField) {
      categoryField.required = isCase;
    }

    if (procedureField) {
      procedureField.required = isCase;
    }
  }

  function getCaseMetadataHTML(item) {
    if (item.type !== "case") return "";

    const category = item.case_category
      ? escapeHTML(item.case_category)
      : "Category not assigned";

    const procedure = item.procedure_name
      ? escapeHTML(item.procedure_name)
      : "Procedure not assigned";

    return `
      <div class="case-admin-metadata">
        <p>
          <strong>Category:</strong>
          ${category}
        </p>

        <p>
          <strong>Procedure:</strong>
          ${procedure}
        </p>
      </div>
    `;
  }

  /* =========================================================
     SUPABASE + EDITOR INITIALIZATION
     ========================================================= */

  function initSupabase() {
    if (!window.SUPABASE_URL || !window.SUPABASE_ANON_KEY) {
      throw new Error("Supabase configuration missing. Check config.js.");
    }

    if (!window.supabase || !window.supabase.createClient) {
      throw new Error("Supabase library could not be loaded.");
    }

    db = window.supabase.createClient(
      window.SUPABASE_URL,
      window.SUPABASE_ANON_KEY,
      {
        auth: {
          persistSession: true,
          autoRefreshToken: true,
          detectSessionInUrl: true
        }
      }
    );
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

  async function verifyAdmin() {
    const { data: userData, error: userError } =
      await db.auth.getUser();

    if (userError || !userData.user) {
      throw new Error("Please log in again.");
    }

    const { data, error } = await db.rpc("is_portfolio_admin");

    if (error) {
      throw new Error("Admin authorization failed: " + error.message);
    }

    if (data !== true) {
      throw new Error(
        "This account is not authorised as the doctor administrator."
      );
    }

    currentUser = userData.user;
    return true;
  }

  /* =========================================================
     LOGIN + LOGOUT
     ========================================================= */

  async function login(event) {
    event.preventDefault();

    if (busy) return;

    busy = true;
    setBusy($("loginButton"), true, "Signing in...");
    message($("loginMessage"), "");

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
        throw new Error("Supabase did not return user information.");
      }

      try {
        await verifyAdmin();
      } catch (verificationError) {
        await db.auth.signOut();
        currentUser = null;
        throw verificationError;
      }

      $("loginPassword").value = "";

      showDashboard();
      switchView("overview");

      message(
        $("dashboardMessage"),
        "You are securely logged in.",
        "admin-success"
      );

    } catch (error) {
      currentUser = null;
      showLogin(error.message || "Login failed. Please try again.");
    } finally {
      busy = false;
      setBusy($("loginButton"), false);
    }
  }

  async function logout() {
    if (!db) {
      showLogin();
      return;
    }

    setBusy($("logoutButton"), true, "Logging out...");

    try {
      const { error } = await db.auth.signOut();
      if (error) throw error;

      currentUser = null;
      clearForm();
      showLogin("You have been logged out.");

    } catch (error) {
      message(
        $("dashboardMessage"),
        "Logout error: " + error.message,
        "admin-error"
      );
    } finally {
      setBusy($("logoutButton"), false);
    }
  }

  /* =========================================================
     DASHBOARD NAVIGATION
     ========================================================= */

  function switchView(viewName) {
    if (!VIEW_NAMES.includes(viewName)) return;
    if (!currentUser) return;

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
    if (viewName === "appointments") loadAppointments();
    if (viewName === "inquiries") loadInquiries();
    if (viewName === "calendar") loadCalendar();
    if (viewName === "settings") loadClinicSettings();
  }

  /* =========================================================
     DASHBOARD STATISTICS
     ========================================================= */

  async function refreshStats() {
    if (!currentUser) return;

    try {
      const [
        contentResult,
        reviewResult,
        appointmentResult,
        inquiryResult
      ] = await Promise.all([
        db.from("content_items").select("id,is_published"),
        db.from("patient_reviews").select("id,is_approved"),
        db.from("appointments").select("id,status"),
        db.from("patient_inquiries").select("id,status")
      ]);

      if (contentResult.error) throw contentResult.error;
      if (reviewResult.error) throw reviewResult.error;
      if (appointmentResult.error) throw appointmentResult.error;
      if (inquiryResult.error) throw inquiryResult.error;

      const content = contentResult.data || [];
      const reviews = reviewResult.data || [];
      const appointments = appointmentResult.data || [];
      const inquiries = inquiryResult.data || [];

      $("totalContent").textContent = content.length;

      $("publishedContent").textContent = content.filter(
        item => item.is_published === true
      ).length;

      $("pendingReviews").textContent = reviews.filter(
        item => item.is_approved === false
      ).length;

      $("pendingAppointments").textContent = appointments.filter(
        item => item.status === "pending"
      ).length;

      $("newInquiries").textContent = inquiries.filter(
        item => item.status === "new"
      ).length;

      message(
        $("dashboardMessage"),
        "Dashboard data updated.",
        "admin-success"
      );

    } catch (error) {
      message(
        $("dashboardMessage"),
        "Could not load dashboard data: " + error.message,
        "admin-error"
      );
    }
  }

  /* =========================================================
     CONTENT MANAGEMENT
     ========================================================= */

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
        const typeLabel = contentTypeLabel(item.type);

        const image = item.image_url
          ? `<p><img src="${escapeHTML(item.image_url)}"
               alt="${escapeHTML(item.title)}"></p>`
          : "";

        const caseMetadata = getCaseMetadataHTML(item);

        return `
          <article class="admin-content-item">
            <h3>${escapeHTML(item.title)}</h3>

            <p>${escapeHTML(item.excerpt || "")}</p>

            <small class="admin-muted">
              ${escapeHTML(typeLabel)} ·
              ${escapeHTML(status)} ·
              ${escapeHTML(formatDate(item.created_at))}
            </small>

            ${caseMetadata}

            ${image}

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

  function clearForm() {
    if ($("contentForm")) $("contentForm").reset();

    if (quill) quill.setContents([]);

    $("editingId").value = "";
    $("editorHeading").textContent = "Create New Article";
    $("saveContentButton").textContent = "Save Content";
    $("currentImage").innerHTML = "";
    $("previewPanel").hidden = true;
    $("previewContent").innerHTML = "";

    $("contentSlug").dataset.edited = "";
    currentImageUrl = "";

    if ($("caseCategory")) {
      $("caseCategory").value = "";
    }

    if ($("procedureName")) {
      $("procedureName").value = "";
    }

    toggleCaseFields();

    message($("contentMessage"), "");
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

    const { error } = await db.storage
      .from(BUCKET)
      .upload(path, file, {
        cacheControl: "3600",
        upsert: false,
        contentType: file.type
      });

    if (error) throw error;

    const { data } = db.storage
      .from(BUCKET)
      .getPublicUrl(path);

    if (!data || !data.publicUrl) {
      throw new Error("Image URL could not be generated.");
    }

    return data.publicUrl;
  }

  async function saveContent(event) {
    event.preventDefault();

    if (!currentUser) {
      message($("contentMessage"), "Please log in first.", "admin-error");
      return;
    }

    const button = $("saveContentButton");
    setBusy(button, true, "Saving...");
    message($("contentMessage"), "");

    try {
      const title = $("contentTitle").value.trim();
      const contentType = $("contentType").value;

      if (!title) {
        throw new Error("Please enter an article title.");
      }

      /*
       * Case study fields are required only for case content.
       * Existing records are not automatically assigned categories.
       */
      let caseCategory = null;
      let procedureName = null;

      if (contentType === "case") {
        caseCategory = $("caseCategory")
          ? $("caseCategory").value.trim()
          : "";

        procedureName = $("procedureName")
          ? $("procedureName").value.trim()
          : "";

        if (!caseCategory) {
          throw new Error(
            "Please select a surgical category for this case study."
          );
        }

        if (!procedureName) {
          throw new Error(
            "Please enter the procedure name for this case study."
          );
        }
      }

      const body = quill ? quill.root.innerHTML : "";
      const plainBody = quill ? quill.getText().trim() : "";

      if (!plainBody) {
        throw new Error("Please write the article content.");
      }

      const slug = slugify($("contentSlug").value || title);

      if (!slug) {
        throw new Error("Please enter a valid article URL slug.");
      }

      const file = $("contentImage").files[0];
      const imageUrl = await uploadImage(file);

      const record = {
        type: contentType,
        title,
        excerpt: $("contentExcerpt").value.trim(),
        body,
        image_url: imageUrl || null,
        is_published: $("publishNow").checked,
        author_id: currentUser.id,
        seo_title: $("seoTitle").value.trim() || title,
        seo_description:
          $("seoDescription").value.trim() ||
          $("contentExcerpt").value.trim(),
        slug,

        // Case Studies hierarchy fields.
        // Non-case content receives null values.
        case_category: caseCategory,
        procedure_name: procedureName,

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
        editingId
          ? "Content updated successfully."
          : "Content saved successfully.",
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
      setBusy(button, false);
    }
  }

  async function editContent(id) {
    if (!currentUser) return;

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
      $("contentSlug").dataset.edited = "true";
      $("publishNow").checked = data.is_published === true;

      // Restore Case Study category and procedure.
      if ($("caseCategory")) {
        $("caseCategory").value = data.case_category || "";
      }

      if ($("procedureName")) {
        $("procedureName").value = data.procedure_name || "";
      }

      toggleCaseFields();

      currentImageUrl = data.image_url || "";

      $("currentImage").innerHTML = currentImageUrl
        ? `<img src="${escapeHTML(currentImageUrl)}"
             alt="Current featured image">`
        : "";

      if (quill) {
        quill.root.innerHTML = cleanHTML(data.body || "");
      }

      $("editorHeading").textContent = "Edit Article";
      $("saveContentButton").textContent = "Update Content";

      switchView("create");

    } catch (error) {
      alert("Could not open content for editing: " + error.message);
    }
  }

  async function deleteContent(id) {
    if (!currentUser) return;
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

  /* =========================================================
     PATIENT REVIEWS
     ========================================================= */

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
        const approved = review.is_approved === true;

        return `
          <article class="admin-content-item">
            <h3>${escapeHTML(review.display_name || "Patient")}</h3>
            <p>${escapeHTML(review.message || "")}</p>

            <small class="admin-muted">
              ${approved ? "Approved" : "Pending approval"}
              · ${escapeHTML(formatDate(review.created_at))}
            </small>

            <div class="admin-actions">
              ${!approved ? `
                <button type="button" class="admin-approve"
                  data-approve-review="${escapeHTML(review.id)}">
                  Approve
                </button>
              ` : ""}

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

  async function approveReview(id) {
    if (!currentUser) return;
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
    if (!currentUser) return;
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

  /* =========================================================
     APPOINTMENT MANAGEMENT
     Existing appointment update workflow preserved.
     ========================================================= */

  function appointmentStatusLabel(status) {
    const labels = {
      pending: "Pending approval",
      approved: "Approved",
      rejected: "Rejected",
      rescheduled: "Rescheduled",
      completed: "Completed"
    };

    return labels[status] || status || "Unknown";
  }

  async function loadAppointments() {
    if (!currentUser) return;

    const container = $("appointmentsList");
    container.textContent = "Loading appointment requests...";
    message($("appointmentsMessage"), "");

    try {
      const { data, error } = await db
        .from("appointments")
        .select(`
          id,
          patient_name,
          phone,
          email,
          preferred_date,
          preferred_time,
          appointment_type,
          message,
          status,
          admin_note,
          created_at,
          updated_at
        `)
        .order("created_at", { ascending: false });

      if (error) throw error;

      const filter = $("appointmentStatusFilter").value;

      const appointments = (data || []).filter((item) =>
        filter === "all" ? true : item.status === filter
      );

      if (!appointments.length) {
        container.textContent = filter === "all"
          ? "No appointment requests found."
          : "No appointments found for this status.";
        return;
      }

      container.innerHTML = appointments.map((item) => {
        const date = escapeHTML(item.preferred_date || "Not provided");
        const time = escapeHTML(item.preferred_time || "Not provided");
        const status = escapeHTML(appointmentStatusLabel(item.status));

        const note = item.admin_note
          ? `<p><strong>Admin note:</strong> ${escapeHTML(item.admin_note)}</p>`
          : "";

        const patientMessage = item.message
          ? `<p><strong>Patient message:</strong> ${escapeHTML(item.message)}</p>`
          : "";

        let actions = "";

        if (item.status === "pending") {
          actions = `
            <button type="button" class="admin-approve"
              data-appointment-action="approve"
              data-id="${escapeHTML(item.id)}">
              Approve
            </button>

            <button type="button" class="admin-delete"
              data-appointment-action="reject"
              data-id="${escapeHTML(item.id)}">
              Reject
            </button>

            <button type="button" class="admin-edit"
              data-appointment-reschedule="${escapeHTML(item.id)}">
              Reschedule
            </button>
          `;
        } else if (
          item.status === "approved" ||
          item.status === "rescheduled"
        ) {
          actions = `
            <button type="button" class="admin-approve"
              data-appointment-action="complete"
              data-id="${escapeHTML(item.id)}">
              Mark Completed
            </button>

            <button type="button" class="admin-edit"
              data-appointment-reschedule="${escapeHTML(item.id)}">
              Reschedule
            </button>

            <button type="button" class="admin-delete"
              data-appointment-action="reject"
              data-id="${escapeHTML(item.id)}">
              Reject
            </button>
          `;
        }

        return `
          <article class="admin-content-item appointment-card">
            <div style="display:flex;justify-content:space-between;gap:12px;flex-wrap:wrap;align-items:center">
              <h3>${escapeHTML(item.patient_name || "Patient")}</h3>
              <strong>${status}</strong>
            </div>

            <p><strong>Phone:</strong> ${escapeHTML(item.phone || "")}</p>
            <p><strong>Email:</strong> ${escapeHTML(item.email || "")}</p>
            <p><strong>Requested date:</strong> ${date}</p>
            <p><strong>Requested time:</strong> ${time}</p>
            <p><strong>Appointment type:</strong> ${escapeHTML(item.appointment_type || "")}</p>

            ${patientMessage}
            ${note}

            <small class="admin-muted">
              Submitted: ${escapeHTML(formatDate(item.created_at))}
            </small>

            <div class="admin-actions">${actions}</div>
          </article>
        `;
      }).join("");

    } catch (error) {
      container.textContent =
        "Could not load appointments: " + error.message;

      message(
        $("appointmentsMessage"),
        "Check that the appointments table and admin RLS policies are set up correctly.",
        "admin-error"
      );
    }
  }

  async function updateAppointment(id, status) {
    if (!currentUser) return;

    const prompts = {
      approve: {
        next: "approved",
        confirm: "Approve this appointment request?"
      },
      reject: {
        next: "rejected",
        confirm: "Reject this appointment request?"
      },
      complete: {
        next: "completed",
        confirm: "Mark this appointment as completed?"
      }
    };

    const action = prompts[status];

    if (!action || !confirm(action.confirm)) return;

    try {
      const { error } = await db
        .from("appointments")
        .update({
          status: action.next,
          updated_at: new Date().toISOString()
        })
        .eq("id", id);

      if (error) throw error;

      message(
        $("appointmentsMessage"),
        "Appointment status updated.",
        "admin-success"
      );

      await loadAppointments();
      await refreshStats();

    } catch (error) {
      message(
        $("appointmentsMessage"),
        "Could not update appointment: " + error.message,
        "admin-error"
      );
    }
  }

  async function rescheduleAppointment(id) {
    if (!currentUser) return;

    const date = prompt(
      "Enter the new appointment date (YYYY-MM-DD):"
    );

    if (date === null) return;

    const parsed = new Date(date + "T00:00:00");

    if (
      !/^\d{4}-\d{2}-\d{2}$/.test(date) ||
      Number.isNaN(parsed.getTime()) ||
      parsed.toISOString().slice(0, 10) !== date
    ) {
      alert("Please enter a valid date in YYYY-MM-DD format.");
      return;
    }

    const time = prompt(
      "Enter the new appointment time (e.g. Morning, Afternoon, 10:30 AM):"
    );

    if (time === null || !time.trim()) return;

    const note = prompt("Optional note for the patient:") || "";

    try {
      const { error } = await db
        .from("appointments")
        .update({
          preferred_date: date,
          preferred_time: time.trim(),
          status: "rescheduled",
          admin_note: note.trim(),
          updated_at: new Date().toISOString()
        })
        .eq("id", id);

      if (error) throw error;

      message(
        $("appointmentsMessage"),
        "Appointment rescheduled successfully.",
        "admin-success"
      );

      await loadAppointments();
      await refreshStats();

    } catch (error) {
      message(
        $("appointmentsMessage"),
        "Could not reschedule appointment: " + error.message,
        "admin-error"
      );
    }
  }

  /* =========================================================
     PATIENT INQUIRIES
     ========================================================= */

  function inquiryStatusLabel(status) {
    const found = INQUIRY_STATUSES.find(item => item[0] === status);
    return found ? found[1] : "New";
  }

  async function loadInquiries() {
    if (!currentUser) return;

    const container = $("inquiriesList");
    container.textContent = "Loading enquiries...";
    message($("inquiriesMessage"), "");

    try {
      const { data, error } = await db
        .from("patient_inquiries")
        .select("*")
        .order("created_at", { ascending: false });

      if (error) throw error;

      const filter = $("inquiryStatusFilter").value;

      const inquiries = (data || []).filter((item) =>
        filter === "all" || item.status === filter
      );

      if (!inquiries.length) {
        container.textContent = "No enquiries found.";
        return;
      }

      container.innerHTML = inquiries.map((item) => {
        const options = INQUIRY_STATUSES.map(([value, label]) => `
          <option value="${value}"
            ${item.status === value ? "selected" : ""}>
            ${label}
          </option>
        `).join("");

        const currentStatus = inquiryStatusLabel(item.status);

        return `
          <article class="inquiry-admin-card"
            data-inquiry-card="${escapeHTML(item.id)}">

            <div class="inquiry-admin-heading">
              <h3>${escapeHTML(item.patient_name || "Patient")}</h3>
              <span class="inquiry-current-status">
                ${escapeHTML(currentStatus)}
              </span>
            </div>

            <div class="inquiry-admin-meta">
              <div><strong>Phone:</strong> ${escapeHTML(item.phone || "")}</div>
              <div><strong>Email:</strong> ${escapeHTML(item.email || "Not provided")}</div>
              <div><strong>Subject:</strong> ${escapeHTML(item.subject || "General enquiry")}</div>
              <div><strong>Received:</strong> ${escapeHTML(formatDate(item.created_at))}</div>
            </div>

            <p><strong>Patient message:</strong></p>
            <p>${escapeHTML(item.message || "")}</p>

            <label for="inquiryStatus-${escapeHTML(item.id)}">
              Enquiry Status
            </label>

            <select id="inquiryStatus-${escapeHTML(item.id)}"
              data-inquiry-status>
              ${options}
            </select>

            <label for="inquiryNote-${escapeHTML(item.id)}">
              Private Admin Note
            </label>

            <textarea id="inquiryNote-${escapeHTML(item.id)}"
              data-inquiry-note
              maxlength="2000"
              placeholder="Internal note (not visible to patient)">${escapeHTML(item.admin_note || "")}</textarea>

            <div class="inquiry-admin-actions">

              <button type="button"
                class="admin-approve"
                data-save-inquiry="${escapeHTML(item.id)}">
                Save Changes
              </button>

              <button type="button"
                class="admin-edit"
                data-resolve-inquiry="${escapeHTML(item.id)}">
                Mark Resolved
              </button>

              <button type="button"
                class="admin-delete"
                data-delete-inquiry="${escapeHTML(item.id)}">
                Delete
              </button>

            </div>

            <p class="admin-muted" data-inquiry-feedback></p>
          </article>
        `;
      }).join("");

    } catch (error) {
      container.textContent = "Could not load enquiries: " + error.message;

      message(
        $("inquiriesMessage"),
        "Could not access patient enquiries: " + error.message,
        "admin-error"
      );
    }
  }

  async function saveInquiry(id, card) {
    if (!currentUser || !card) return;

    const statusField = card.querySelector("[data-inquiry-status]");
    const noteField = card.querySelector("[data-inquiry-note]");
    const feedback = card.querySelector("[data-inquiry-feedback]");
    const button = card.querySelector("[data-save-inquiry]");

    if (!statusField || !noteField || !feedback) {
      return;
    }

    const status = statusField.value;
    const note = noteField.value.trim();

    if (!INQUIRY_STATUSES.some(item => item[0] === status)) {
      feedback.textContent = "Please select a valid enquiry status.";
      feedback.className = "admin-error";
      return;
    }

    setBusy(button, true, "Saving...");
    feedback.textContent = "Saving your changes...";
    feedback.className = "admin-muted";

    try {
      const { data, error } = await db
        .from("patient_inquiries")
        .update({
          status: status,
          admin_note: note,
          updated_at: new Date().toISOString()
        })
        .eq("id", id)
        .select("id,status,admin_note")
        .single();

      if (error) throw error;

      if (!data) {
        throw new Error("No updated enquiry was returned.");
      }

      const statusText = inquiryStatusLabel(data.status);

      const statusBadge = card.querySelector(".inquiry-current-status");

      if (statusBadge) {
        statusBadge.textContent = statusText;
      }

      statusField.value = data.status;
      noteField.value = data.admin_note || "";

      feedback.textContent =
        "Changes saved successfully. Current status: " + statusText;

      feedback.className = "admin-success";

      await refreshStats();

    } catch (error) {
      feedback.textContent =
        "Save failed: " + (error.message || "Unknown database error");

      feedback.className = "admin-error";

    } finally {
      setBusy(button, false);
    }
  }

  async function resolveInquiry(id, card) {
    if (!currentUser || !card) return;

    const statusField = card.querySelector("[data-inquiry-status]");
    const feedback = card.querySelector("[data-inquiry-feedback]");

    if (!statusField || !feedback) return;

    statusField.value = "resolved";

    await saveInquiry(id, card);
  }

  async function deleteInquiry(id) {
    if (!currentUser) return;

    if (!confirm("Permanently delete this enquiry?")) return;

    try {
      const { data, error } = await db
        .from("patient_inquiries")
        .delete()
        .eq("id", id)
        .select("id");

      if (error) throw error;

      if (!data || data.length === 0) {
        throw new Error("No enquiry was deleted. Check admin permissions.");
      }

      message(
        $("inquiriesMessage"),
        "Enquiry deleted successfully.",
        "admin-success"
      );

      await loadInquiries();
      await refreshStats();

    } catch (error) {
      message(
        $("inquiriesMessage"),
        "Could not delete enquiry: " + error.message,
        "admin-error"
      );
    }
  }

  /* =========================================================
     CLINIC SETTINGS
     ========================================================= */

  async function loadClinicSettings() {
    if (!currentUser) return;

    message($("clinicSettingsMessage"), "Loading clinic settings...");

    try {
      const { data, error } = await db
        .from("clinic_settings")
        .select("*")
        .eq("id", 1)
        .maybeSingle();

      if (error) throw error;

      const settings = data || {};

      $("settingClinicName").value =
        settings.clinic_name || "Dr Hina Murtaza Clinic";

      $("settingHospitalName").value =
        settings.hospital_name || "";

      $("settingAddress").value =
        settings.address || "";

      $("settingPhone").value =
        settings.phone || "+92 332 8752807";

      $("settingWhatsapp").value =
        settings.whatsapp || "+923328752807";

      $("settingEmail").value =
        settings.email || "dr-hinajanjua@gmail.com";

      $("settingHours").value =
        settings.opening_hours || "";

      $("settingMapsUrl").value =
        settings.maps_url || "";

      $("settingLocationEnabled").checked =
        settings.location_enabled === true;

      $("settingIsPublic").checked =
        settings.is_public !== false;

      message(
        $("clinicSettingsMessage"),
        "Clinic settings loaded.",
        "admin-success"
      );

    } catch (error) {
      message(
        $("clinicSettingsMessage"),
        "Could not load clinic settings: " + error.message,
        "admin-error"
      );
    }
  }

  async function saveClinicSettings(event) {
    event.preventDefault();

    if (!currentUser) return;

    const button = $("saveClinicSettingsButton");
    setBusy(button, true, "Saving...");

    try {
      const mapsUrl = $("settingMapsUrl").value.trim();

      if (mapsUrl) {
        let parsed;

        try {
          parsed = new URL(mapsUrl);
        } catch {
          throw new Error("Please enter a valid Google Maps URL.");
        }

        if (!["https:", "http:"].includes(parsed.protocol)) {
          throw new Error("Please enter a valid HTTP or HTTPS URL.");
        }
      }

      const record = {
        id: 1,
        clinic_name: $("settingClinicName").value.trim(),
        hospital_name: $("settingHospitalName").value.trim(),
        address: $("settingAddress").value.trim(),
        phone: $("settingPhone").value.trim(),
        whatsapp: $("settingWhatsapp").value.trim(),
        email: $("settingEmail").value.trim(),
        opening_hours: $("settingHours").value.trim(),
        maps_url: mapsUrl,
        location_enabled: $("settingLocationEnabled").checked,
        is_public: $("settingIsPublic").checked,
        updated_at: new Date().toISOString()
      };

      if (!record.clinic_name) {
        throw new Error("Clinic name is required.");
      }

      const { error } = await db
        .from("clinic_settings")
        .upsert(record, { onConflict: "id" });

      if (error) throw error;

      message(
        $("clinicSettingsMessage"),
        "Clinic settings saved successfully.",
        "admin-success"
      );

    } catch (error) {
      message(
        $("clinicSettingsMessage"),
        "Could not save clinic settings: " + error.message,
        "admin-error"
      );
    } finally {
      setBusy(button, false);
    }
  }

  /* =========================================================
     APPOINTMENT CALENDAR
     ========================================================= */

  async function loadCalendar() {
    if (!currentUser) return;

    message($("calendarMessage"), "Loading appointments...");

    try {
      const { data, error } = await db
        .from("appointments")
        .select(`
          id,
          patient_name,
          phone,
          email,
          preferred_date,
          preferred_time,
          appointment_type,
          status,
          message
        `)
        .order("preferred_date", { ascending: true });

      if (error) throw error;

      calendarAppointments = data || [];
      renderCalendar();

      message(
        $("calendarMessage"),
        "Calendar updated.",
        "admin-success"
      );

    } catch (error) {
      $("calendarGrid").innerHTML = "";
      $("calendarAppointmentsList").textContent =
        "Could not load appointments: " + error.message;

      message(
        $("calendarMessage"),
        "Calendar error: " + error.message,
        "admin-error"
      );
    }
  }

  function renderCalendar() {
    const year = selectedCalendarDate.getFullYear();
    const month = selectedCalendarDate.getMonth();

    $("calendarMonthTitle").textContent =
      selectedCalendarDate.toLocaleDateString("en-US", {
        month: "long",
        year: "numeric"
      });

    const firstDay = new Date(year, month, 1).getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const previousMonthDays = new Date(year, month, 0).getDate();

    const headings = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

    let html = headings.map((day) => `
      <div class="calendar-day-name">${day}</div>
    `).join("");

    const totalCells = Math.ceil((firstDay + daysInMonth) / 7) * 7;
    const today = localISODate(new Date());
    const selected = localISODate(selectedCalendarDate);

    for (let cell = 0; cell < totalCells; cell++) {
      let date;
      let muted = false;

      if (cell < firstDay) {
        date = new Date(
          year,
          month - 1,
          previousMonthDays - firstDay + cell + 1
        );
        muted = true;
      } else if (cell >= firstDay + daysInMonth) {
        date = new Date(
          year,
          month + 1,
          cell - firstDay - daysInMonth + 1
        );
        muted = true;
      } else {
        date = new Date(year, month, cell - firstDay + 1);
      }

      const iso = localISODate(date);

      const count = calendarAppointments.filter(
        (item) => item.preferred_date === iso
      ).length;

      html += `
        <button type="button"
          class="calendar-date
            ${muted ? "muted" : ""}
            ${iso === today ? "today" : ""}
            ${iso === selected ? "selected" : ""}"
          data-calendar-date="${iso}">

          <strong>${date.getDate()}</strong>

          ${count
            ? `<span class="calendar-count">${count} appointment${count === 1 ? "" : "s"}</span>`
            : ""}
        </button>
      `;
    }

    $("calendarGrid").innerHTML = html;
    renderSelectedDate();
  }

  function renderSelectedDate() {
    const iso = localISODate(selectedCalendarDate);

    $("calendarSelectedTitle").textContent =
      "Appointments for " + localDateLabel(iso);

    const items = calendarAppointments.filter(
      (item) => item.preferred_date === iso
    );

    if (!items.length) {
      $("calendarAppointmentsList").textContent =
        "No appointments scheduled for this date.";
      return;
    }

    $("calendarAppointmentsList").innerHTML = items.map((item) => `
      <article class="calendar-appointment">
        <h3>${escapeHTML(item.patient_name)}</h3>
        <p><strong>Time:</strong> ${escapeHTML(item.preferred_time)}</p>
        <p><strong>Phone:</strong> ${escapeHTML(item.phone)}</p>
        <p><strong>Type:</strong> ${escapeHTML(item.appointment_type)}</p>
        <p><strong>Status:</strong> ${escapeHTML(appointmentStatusLabel(item.status))}</p>
      </article>
    `).join("");
  }

  /* =========================================================
     EVENT LISTENERS
     ========================================================= */

  function bindEvents() {
    $("loginForm").addEventListener("submit", login);
    $("logoutButton").addEventListener("click", logout);

    document.querySelectorAll(".admin-nav [data-view]").forEach((button) => {
      button.addEventListener("click", () => {
        switchView(button.dataset.view);
      });
    });

    $("contentForm").addEventListener("submit", saveContent);
    $("resetEditorButton").addEventListener("click", clearForm);
    $("refreshContentButton").addEventListener("click", loadManage);

    // Show or hide Case Study fields when content type changes.
    $("contentType").addEventListener("change", toggleCaseFields);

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

      if (approveButton) {
        approveReview(approveButton.dataset.approveReview);
      }

      if (deleteButton) {
        deleteReview(deleteButton.dataset.deleteReview);
      }
    });

    $("refreshAppointmentsButton").addEventListener(
      "click",
      loadAppointments
    );

    $("appointmentStatusFilter").addEventListener(
      "change",
      loadAppointments
    );

    $("appointmentsList").addEventListener("click", (event) => {
      const actionButton = event.target.closest(
        "[data-appointment-action]"
      );

      const rescheduleButton = event.target.closest(
        "[data-appointment-reschedule]"
      );

      if (actionButton) {
        updateAppointment(
          actionButton.dataset.id,
          actionButton.dataset.appointmentAction
        );
      }

      if (rescheduleButton) {
        rescheduleAppointment(
          rescheduleButton.dataset.appointmentReschedule
        );
      }
    });

    $("refreshInquiriesButton").addEventListener(
      "click",
      loadInquiries
    );

    $("inquiryStatusFilter").addEventListener(
      "change",
      loadInquiries
    );

    $("inquiriesList").addEventListener("click", (event) => {
      const saveButton = event.target.closest("[data-save-inquiry]");
      const deleteButton = event.target.closest("[data-delete-inquiry]");
      const resolveButton = event.target.closest("[data-resolve-inquiry]");

      if (saveButton) {
        const card = saveButton.closest("[data-inquiry-card]");
        saveInquiry(saveButton.dataset.saveInquiry, card);
      }

      if (resolveButton) {
        const card = resolveButton.closest("[data-inquiry-card]");
        resolveInquiry(resolveButton.dataset.resolveInquiry, card);
      }

      if (deleteButton) {
        deleteInquiry(deleteButton.dataset.deleteInquiry);
      }
    });

    $("clinicSettingsForm").addEventListener(
      "submit",
      saveClinicSettings
    );

    $("reloadClinicSettingsButton").addEventListener(
      "click",
      loadClinicSettings
    );

    $("calendarPrevious").addEventListener("click", () => {
      selectedCalendarDate = new Date(
        selectedCalendarDate.getFullYear(),
        selectedCalendarDate.getMonth() - 1,
        1
      );

      renderCalendar();
    });

    $("calendarNext").addEventListener("click", () => {
      selectedCalendarDate = new Date(
        selectedCalendarDate.getFullYear(),
        selectedCalendarDate.getMonth() + 1,
        1
      );

      renderCalendar();
    });

    $("calendarGrid").addEventListener("click", (event) => {
      const button = event.target.closest("[data-calendar-date]");
      if (!button) return;

      const [year, month, day] =
        button.dataset.calendarDate.split("-").map(Number);

      selectedCalendarDate = new Date(year, month - 1, day);
      renderCalendar();
    });
  }

  /* =========================================================
     INITIALIZATION
     ========================================================= */

  async function start() {
    showLogin();

    try {
      initSupabase();
      initEditor();
      bindEvents();

      // Set correct initial visibility for Case Study fields.
      toggleCaseFields();

      // Require a fresh admin login when opening this dashboard.
      const { error } = await db.auth.signOut();

      if (error) {
        console.warn("Could not clear previous session:", error.message);
      }

      currentUser = null;
      showLogin();

    } catch (error) {
      currentUser = null;
      showLogin(error.message || "Admin page could not be initialized.");
      console.error("Admin initialization error:", error);
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", start, { once: true });
  } else {
    start();
  }

})();
