
/* =========================================================
   DR HINA PORTFOLIO
   ADMIN DASHBOARD EXTENSIONS
   Patient Inquiries + Clinic Settings + Calendar
   Uses existing Supabase authentication and admin.js login.
   ========================================================= */

(() => {
  "use strict";

  const $ = (id) => document.getElementById(id);

  let db = null;
  let adminVerified = false;
  let selectedCalendarDate = new Date();

  const STATUS_OPTIONS = [
    ["new", "New"],
    ["in_progress", "In Progress"],
    ["resolved", "Resolved"],
    ["closed", "Closed"]
  ];

  function escapeHTML(value) {
    return String(value ?? "").replace(/[&<>"']/g, (char) => ({
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#039;"
    })[char]);
  }

  function showMessage(id, text, type = "") {
    const element = $(id);
    if (!element) return;

    element.textContent = text;
    element.className = type;
  }

  function setButtonBusy(button, busy, text = "Please wait...") {
    if (!button) return;

    if (busy) {
      button.dataset.originalText ||= button.textContent;
      button.disabled = true;
      button.textContent = text;
    } else {
      button.disabled = false;

      if (button.dataset.originalText) {
        button.textContent = button.dataset.originalText;
        delete button.dataset.originalText;
      }
    }
  }

  function localDate(value) {
    if (!value) return "Not provided";

    const date = new Date(value);

    if (Number.isNaN(date.getTime())) return "Not provided";

    return date.toLocaleDateString("en-GB", {
      day: "2-digit",
      month: "short",
      year: "numeric"
    });
  }

  function todayISO() {
    const now = new Date();
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, "0");
    const day = String(now.getDate()).padStart(2, "0");

    return `${year}-${month}-${day}`;
  }

  function addStyles() {
    if ($("adminExtraStyles")) return;

    const style = document.createElement("style");
    style.id = "adminExtraStyles";

    style.textContent = `
      .extra-admin-grid {
        display:grid;
        grid-template-columns:repeat(2,minmax(0,1fr));
        gap:16px;
      }

      .extra-admin-field {
        margin:14px 0;
      }

      .extra-admin-field.full {
        grid-column:1/-1;
      }

      .extra-admin-field label {
        display:block;
        font-size:12px;
        font-weight:700;
        margin-bottom:7px;
        color:#465b6c;
      }

      .extra-admin-field input,
      .extra-admin-field textarea,
      .extra-admin-field select {
        width:100%;
        padding:12px;
        border:1px solid #d8e1e6;
        border-radius:5px;
        background:#fff;
        color:#243447;
        font:13px Arial,sans-serif;
      }

      .extra-admin-field textarea {
        min-height:90px;
        resize:vertical;
      }

      .extra-primary-button,
      .extra-secondary-button,
      .extra-danger-button {
        padding:10px 15px;
        border:0;
        border-radius:5px;
        font-weight:700;
        cursor:pointer;
      }

      .extra-primary-button {
        background:#3d9b98;
        color:#fff;
      }

      .extra-secondary-button {
        background:#eaf5f3;
        color:#173650;
      }

      .extra-danger-button {
        background:#fff0ef;
        color:#a52f2f;
      }

      .extra-admin-field button:disabled {
        opacity:.6;
        cursor:not-allowed;
      }

      .inquiry-admin-card {
        background:#fff;
        border:1px solid #e2e9ee;
        border-radius:7px;
        padding:18px;
        margin:14px 0;
        overflow-wrap:anywhere;
      }

      .inquiry-admin-card h3 {
        margin-bottom:10px;
        color:#10243a;
      }

      .inquiry-admin-meta {
        font-size:12px;
        line-height:1.8;
        color:#718096;
        margin:10px 0;
      }

      .inquiry-admin-card textarea,
      .inquiry-admin-card select {
        width:100%;
        padding:10px;
        border:1px solid #d8e1e6;
        border-radius:5px;
        margin:7px 0;
      }

      .inquiry-admin-actions {
        display:flex;
        flex-wrap:wrap;
        gap:8px;
        margin-top:10px;
      }

      .inquiry-admin-actions button {
        padding:9px 12px;
        border:0;
        border-radius:5px;
        cursor:pointer;
        font-weight:700;
      }

      .calendar-toolbar {
        display:flex;
        flex-wrap:wrap;
        justify-content:space-between;
        align-items:center;
        gap:10px;
        margin:18px 0;
      }

      .calendar-toolbar button {
        padding:9px 13px;
        border:0;
        border-radius:5px;
        background:#eaf5f3;
        color:#173650;
        cursor:pointer;
      }

      .calendar-grid {
        display:grid;
        grid-template-columns:repeat(7,minmax(0,1fr));
        gap:5px;
      }

      .calendar-day-name {
        text-align:center;
        font-size:11px;
        font-weight:700;
        color:#718096;
        padding:10px 2px;
      }

      .calendar-date {
        min-height:75px;
        padding:8px 5px;
        border:1px solid #e2e9ee;
        background:#fff;
        border-radius:5px;
        cursor:pointer;
        text-align:left;
        color:#243447;
      }

      .calendar-date:hover {
        border-color:#3d9b98;
      }

      .calendar-date.selected {
        border:2px solid #3d9b98;
        background:#eaf5f3;
      }

      .calendar-date.today {
        box-shadow:inset 0 0 0 1px #c79c58;
      }

      .calendar-date.muted {
        opacity:.35;
      }

      .calendar-date strong {
        display:block;
        font-size:12px;
      }

      .calendar-count {
        display:inline-block;
        margin-top:7px;
        padding:3px 5px;
        border-radius:4px;
        background:#eaf5f3;
        color:#173650;
        font-size:10px;
      }

      .calendar-selected-list {
        margin-top:22px;
        padding-top:18px;
        border-top:1px solid #e2e9ee;
      }

      .calendar-appointment {
        padding:13px;
        border:1px solid #e2e9ee;
        border-radius:6px;
        margin:10px 0;
        background:#fff;
      }

      .extra-settings-help {
        color:#718096;
        font-size:11px;
        line-height:1.6;
      }

      @media(max-width:650px) {
        .extra-admin-grid {
          grid-template-columns:1fr;
        }

        .calendar-date {
          min-height:57px;
          padding:5px 3px;
        }

        .calendar-count {
          font-size:9px;
          padding:2px 3px;
        }
      }
    `;

    document.head.appendChild(style);
  }

  function addViews() {
    const main = document.querySelector(".admin-main");

    if (!main || $("inquiriesView")) return;

    const inquiries = document.createElement("section");
    inquiries.className = "admin-view";
    inquiries.id = "inquiriesView";
    inquiries.hidden = true;

    inquiries.innerHTML = `
      <div class="editor-card">
        <p class="eyebrow">PATIENT COMMUNICATION</p>
        <h2>Patient Inquiries</h2>

        <div class="editor-actions">
          <select id="inquiryStatusFilter">
            <option value="all">All enquiries</option>
            <option value="new">New</option>
            <option value="in_progress">In Progress</option>
            <option value="resolved">Resolved</option>
            <option value="closed">Closed</option>
          </select>

          <button type="button" id="refreshInquiriesButton"
            class="extra-secondary-button">
            Refresh Inquiries
          </button>
        </div>

        <p id="inquiriesMessage" role="status"></p>
        <div id="inquiriesList">Loading enquiries...</div>
      </div>
    `;

    const calendar = document.createElement("section");
    calendar.className = "admin-view";
    calendar.id = "calendarView";
    calendar.hidden = true;

    calendar.innerHTML = `
      <div class="editor-card">
        <p class="eyebrow">CLINIC SCHEDULE</p>
        <h2>Appointment Calendar</h2>

        <p class="admin-muted">
          Monthly view of appointment requests and scheduled appointments.
        </p>

        <div class="calendar-toolbar">
          <button type="button" id="calendarPrevious">← Previous</button>
          <h3 id="calendarMonthTitle"></h3>
          <button type="button" id="calendarNext">Next →</button>
        </div>

        <div class="calendar-grid" id="calendarGrid"></div>

        <div class="calendar-selected-list">
          <h3 id="calendarSelectedTitle">Select a date</h3>
          <div id="calendarAppointmentsList"></div>
        </div>

        <p id="calendarMessage" role="status"></p>
      </div>
    `;

    const settings = document.createElement("section");
    settings.className = "admin-view";
    settings.id = "settingsView";
    settings.hidden = true;

    settings.innerHTML = `
      <div class="editor-card">
        <p class="eyebrow">CLINIC INFORMATION</p>
        <h2>Clinic Settings</h2>

        <p class="admin-muted">
          Information saved here can be displayed on the public website.
        </p>

        <form id="clinicSettingsForm">

          <div class="extra-admin-grid">

            <div class="extra-admin-field">
              <label for="settingClinicName">Clinic Name</label>
              <input id="settingClinicName" maxlength="150">
            </div>

            <div class="extra-admin-field">
              <label for="settingHospitalName">Hospital Name</label>
              <input id="settingHospitalName" maxlength="150">
            </div>

            <div class="extra-admin-field full">
              <label for="settingAddress">Clinic Address</label>
              <textarea id="settingAddress" maxlength="1000"></textarea>
            </div>

            <div class="extra-admin-field">
              <label for="settingPhone">Phone</label>
              <input id="settingPhone" type="tel" maxlength="40">
            </div>

            <div class="extra-admin-field">
              <label for="settingWhatsapp">WhatsApp</label>
              <input id="settingWhatsapp" type="tel" maxlength="40">
            </div>

            <div class="extra-admin-field">
              <label for="settingEmail">Email</label>
              <input id="settingEmail" type="email" maxlength="150">
            </div>

            <div class="extra-admin-field">
              <label for="settingHours">Opening Hours</label>
              <input id="settingHours" maxlength="250">
            </div>

            <div class="extra-admin-field full">
              <label for="settingMapsUrl">Google Maps URL</label>
              <input id="settingMapsUrl" type="url" maxlength="1000"
                placeholder="https://maps.google.com/...">
            </div>

          </div>

          <div class="extra-admin-field">
            <label>
              <input type="checkbox" id="settingLocationEnabled">
              Show clinic location and map link on public website
            </label>
          </div>

          <div class="extra-admin-field">
            <label>
              <input type="checkbox" id="settingIsPublic">
              Make clinic details publicly visible
            </label>
          </div>

          <div class="editor-actions">
            <button type="submit" id="saveClinicSettingsButton"
              class="extra-primary-button">
              Save Clinic Settings
            </button>

            <button type="button" id="reloadClinicSettingsButton"
              class="extra-secondary-button">
              Reload Settings
            </button>
          </div>

          <p id="clinicSettingsMessage" role="status"></p>

          <p class="extra-settings-help">
            The public website only displays clinic settings when
            public visibility is enabled.
          </p>

        </form>
      </div>
    `;

    main.append(inquiries, calendar, settings);
  }

  async function verifyAdmin() {
    const { data: userData, error: userError } =
      await db.auth.getUser();

    if (userError || !userData.user) {
      adminVerified = false;
      return false;
    }

    const { data, error } = await db.rpc("is_portfolio_admin");

    if (error || data !== true) {
      adminVerified = false;
      return false;
    }

    adminVerified = true;
    return true;
  }

  function showView(viewName) {
    if (!adminVerified) return;

    const views = [
      "overview",
      "create",
      "manage",
      "reviews",
      "appointments",
      "inquiries",
      "calendar",
      "settings"
    ];

    if (!views.includes(viewName)) return;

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

    if (viewName === "inquiries") loadInquiries();
    if (viewName === "calendar") loadCalendar();
    if (viewName === "settings") loadClinicSettings();
  }

  async function loadInquiries() {
    if (!adminVerified) return;

    const container = $("inquiriesList");
    if (!container) return;

    container.textContent = "Loading enquiries...";
    showMessage("inquiriesMessage", "");

    try {
      const { data, error } = await db
        .from("patient_inquiries")
        .select("*")
        .order("created_at", { ascending: false });

      if (error) throw error;

      const filter = $("inquiryStatusFilter").value;

      const items = (data || []).filter((item) =>
        filter === "all" || item.status === filter
      );

      if (!items.length) {
        container.textContent = "No enquiries found.";
        return;
      }

      container.innerHTML = items.map((item) => {
        const statusOptions = STATUS_OPTIONS.map(([value, label]) => `
          <option value="${value}"
            ${item.status === value ? "selected" : ""}>
            ${label}
          </option>
        `).join("");

        return `
          <article class="inquiry-admin-card"
            data-inquiry-card="${escapeHTML(item.id)}">

            <h3>${escapeHTML(item.patient_name)}</h3>

            <div class="inquiry-admin-meta">
              <div><strong>Phone:</strong>
                ${escapeHTML(item.phone)}</div>

              <div><strong>Email:</strong>
                ${escapeHTML(item.email || "Not provided")}</div>

              <div><strong>Subject:</strong>
                ${escapeHTML(item.subject || "General enquiry")}</div>

              <div><strong>Received:</strong>
                ${escapeHTML(localDate(item.created_at))}</div>
            </div>

            <p><strong>Message:</strong></p>
            <p>${escapeHTML(item.message)}</p>

            <label for="inquiryStatus-${escapeHTML(item.id)}">
              Enquiry Status
            </label>

            <select id="inquiryStatus-${escapeHTML(item.id)}"
              data-inquiry-status>
              ${statusOptions}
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
                class="extra-primary-button"
                data-save-inquiry="${escapeHTML(item.id)}">
                Save Changes
              </button>

              <button type="button"
                class="extra-danger-button"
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

      showMessage(
        "inquiriesMessage",
        "Check admin authorization and patient_inquiries table permissions.",
        "admin-error"
      );
    }
  }

  async function saveInquiry(id, card) {
    if (!adminVerified) return;

    const status = card.querySelector("[data-inquiry-status]").value;
    const note = card.querySelector("[data-inquiry-note]").value.trim();
    const feedback = card.querySelector("[data-inquiry-feedback]");

    const button = card.querySelector("[data-save-inquiry]");
    setButtonBusy(button, true, "Saving...");

    try {
      const { error } = await db
        .from("patient_inquiries")
        .update({
          status,
          admin_note: note,
          updated_at: new Date().toISOString()
        })
        .eq("id", id);

      if (error) throw error;

      feedback.textContent = "Changes saved successfully.";
      feedback.className = "admin-success";

    } catch (error) {
      feedback.textContent = "Save failed: " + error.message;
      feedback.className = "admin-error";
    } finally {
      setButtonBusy(button, false);
    }
  }

  async function deleteInquiry(id) {
    if (!adminVerified) return;

    if (!confirm("Permanently delete this enquiry?")) return;

    try {
      const { error } = await db
        .from("patient_inquiries")
        .delete()
        .eq("id", id);

      if (error) throw error;

      await loadInquiries();

    } catch (error) {
      showMessage(
        "inquiriesMessage",
        "Could not delete enquiry: " + error.message,
        "admin-error"
      );
    }
  }

  async function loadClinicSettings() {
    if (!adminVerified) return;

    showMessage("clinicSettingsMessage", "Loading clinic settings...");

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
        settings.email || "dr-hina@example.com";

      $("settingHours").value =
        settings.opening_hours || "";

      $("settingMapsUrl").value =
        settings.maps_url || "";

      $("settingLocationEnabled").checked =
        settings.location_enabled === true;

      $("settingIsPublic").checked =
        settings.is_public !== false;

      showMessage(
        "clinicSettingsMessage",
        "Clinic settings loaded.",
        "admin-success"
      );

    } catch (error) {
      showMessage(
        "clinicSettingsMessage",
        "Could not load clinic settings: " + error.message,
        "admin-error"
      );
    }
  }

  async function saveClinicSettings(event) {
    event.preventDefault();

    if (!adminVerified) return;

    const button = $("saveClinicSettingsButton");
    setButtonBusy(button, true, "Saving...");

    try {
      const mapsUrl = $("settingMapsUrl").value.trim();

      if (mapsUrl) {
        const parsed = new URL(mapsUrl);

        if (!["https:", "http:"].includes(parsed.protocol)) {
          throw new Error("Please enter a valid HTTP or HTTPS Maps URL.");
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

      showMessage(
        "clinicSettingsMessage",
        "Clinic settings saved successfully.",
        "admin-success"
      );

    } catch (error) {
      showMessage(
        "clinicSettingsMessage",
        "Could not save clinic settings: " + error.message,
        "admin-error"
      );
    } finally {
      setButtonBusy(button, false);
    }
  }

  let calendarAppointments = [];

  async function loadCalendar() {
    if (!adminVerified) return;

    showMessage("calendarMessage", "Loading appointments...");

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

      showMessage(
        "calendarMessage",
        "Calendar updated.",
        "admin-success"
      );

    } catch (error) {
      $("calendarGrid").innerHTML = "";
      $("calendarAppointmentsList").textContent =
        "Could not load appointments: " + error.message;

      showMessage(
        "calendarMessage",
        "Please check appointment access: " + error.message,
        "admin-error"
      );
    }
  }

  function renderCalendar() {
    const year = selectedCalendarDate.getFullYear();
    const month = selectedCalendarDate.getMonth();

    const monthName = selectedCalendarDate.toLocaleDateString("en-US", {
      month: "long",
      year: "numeric"
    });

    $("calendarMonthTitle").textContent = monthName;

    const firstDay = new Date(year, month, 1).getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const previousMonthDays = new Date(year, month, 0).getDate();

    const headings = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

    let html = headings.map((day) => `
      <div class="calendar-day-name">${day}</div>
    `).join("");

    const totalCells = Math.ceil((firstDay + daysInMonth) / 7) * 7;
    const today = todayISO();

    for (let cell = 0; cell < totalCells; cell++) {
      let date;
      let muted = false;

      if (cell < firstDay) {
        date = new Date(year, month - 1, previousMonthDays - firstDay + cell + 1);
        muted = true;
      } else if (cell >= firstDay + daysInMonth) {
        date = new Date(year, month + 1, cell - firstDay - daysInMonth + 1);
        muted = true;
      } else {
        date = new Date(year, month, cell - firstDay + 1);
      }

      const iso = [
        date.getFullYear(),
        String(date.getMonth() + 1).padStart(2, "0"),
        String(date.getDate()).padStart(2, "0")
      ].join("-");

      const count = calendarAppointments.filter(
        (appointment) => appointment.preferred_date === iso
      ).length;

      const selected = iso === todayISOSelected();

      html += `
        <button type="button"
          class="calendar-date
            ${muted ? "muted" : ""}
            ${iso === today ? "today" : ""}
            ${selected ? "selected" : ""}"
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

  function todayISOSelected() {
    return [
      selectedCalendarDate.getFullYear(),
      String(selectedCalendarDate.getMonth() + 1).padStart(2, "0"),
      String(selectedCalendarDate.getDate()).padStart(2, "0")
    ].join("-");
  }

  function renderSelectedDate() {
    const iso = todayISOSelected();

    $("calendarSelectedTitle").textContent =
      "Appointments for " + localDate(iso);

    const items = calendarAppointments.filter(
      (appointment) => appointment.preferred_date === iso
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
        <p><strong>Status:</strong> ${escapeHTML(item.status)}</p>
      </article>
    `).join("");
  }

  function bindEvents() {
    document.querySelectorAll(".admin-nav [data-view]").forEach((button) => {
      button.addEventListener("click", () => {
        showView(button.dataset.view);
      });
    });

    $("inquiriesList").addEventListener("click", (event) => {
      const saveButton = event.target.closest("[data-save-inquiry]");
      const deleteButton = event.target.closest("[data-delete-inquiry]");

      if (saveButton) {
        const id = saveButton.dataset.saveInquiry;
        const card = saveButton.closest("[data-inquiry-card]");
        saveInquiry(id, card);
      }

      if (deleteButton) {
        deleteInquiry(deleteButton.dataset.deleteInquiry);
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

    $("clinicSettingsForm").addEventListener(
      "submit",
      saveClinicSettings
    );

    $("reloadClinicSettingsButton").addEventListener(
      "click",
      loadClinicSettings
    );

    $("calendarPrevious").addEventListener("click", () => {
      selectedCalendarDate.setMonth(
        selectedCalendarDate.getMonth() - 1
      );
      renderCalendar();
    });

    $("calendarNext").addEventListener("click", () => {
      selectedCalendarDate.setMonth(
        selectedCalendarDate.getMonth() + 1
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

  async function handleAuthChange(event, session) {
    if (event === "SIGNED_OUT" || !session) {
      adminVerified = false;
      return;
    }

    try {
      const verified = await verifyAdmin();

      if (!verified) {
        adminVerified = false;
        console.warn("Admin extension: user is not an authorized admin.");
        return;
      }

      console.log("Admin extensions authorized.");
    } catch (error) {
      adminVerified = false;
      console.error("Admin extension authorization error:", error);
    }
  }

  function start() {
    if (
      !window.supabase ||
      !window.SUPABASE_URL ||
      !window.SUPABASE_ANON_KEY
    ) {
      console.error("Admin extension: Supabase configuration missing.");
      return;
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

    addStyles();
    addViews();
    bindEvents();

    db.auth.onAuthStateChange((event, session) => {
      setTimeout(() => {
        handleAuthChange(event, session);
      }, 0);
    });

    console.log("Admin extensions initialized.");
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", start, { once: true });
  } else {
    start();
  }

})();
