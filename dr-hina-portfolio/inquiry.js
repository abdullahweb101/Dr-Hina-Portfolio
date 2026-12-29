
/* =====================================================
   DR HINA PORTFOLIO
   HOMEPAGE INQUIRY + CLINIC LOCATION
   COMPLETE VERSION WITH ERROR DETAILS
   ===================================================== */

(() => {
  "use strict";

  const start = () => {
    const configReady =
      window.SUPABASE_URL &&
      window.SUPABASE_ANON_KEY &&
      window.supabase;

    if (!configReady) {
      console.error("Supabase configuration is missing.");
      return;
    }

    const db = window.supabase.createClient(
      window.SUPABASE_URL,
      window.SUPABASE_ANON_KEY
    );

    const contact = document.querySelector("#contact");

    if (!contact) {
      console.error("Homepage contact section #contact not found.");
      return;
    }

    if (document.querySelector("#patientInquirySection")) return;

    /* ---------- STYLES ---------- */

    const style = document.createElement("style");

    style.textContent = `
      .inquiry-section {
        padding: 75px 0;
        background: #f5f8fa;
      }

      .inquiry-layout {
        display: grid;
        grid-template-columns: 1fr 1fr;
        gap: 35px;
        align-items: start;
      }

      .inquiry-card,
      .clinic-location-card {
        background: #fff;
        border: 1px solid #e2e9ee;
        border-radius: 9px;
        padding: 30px;
        box-shadow: 0 12px 35px rgba(18,43,64,.06);
        min-width: 0;
      }

      .inquiry-card h2,
      .clinic-location-card h2 {
        color: #10243a;
        font-family: "Playfair Display", Georgia, serif;
        font-size: 29px;
        margin: 0 0 10px;
      }

      .inquiry-card > p,
      .clinic-location-card > p {
        font-size: 13px;
        color: #718096;
        margin-bottom: 20px;
      }

      .inquiry-card label {
        display: block;
        margin: 13px 0 6px;
        color: #465b6c;
        font-size: 11px;
        font-weight: 700;
      }

      .inquiry-card input,
      .inquiry-card textarea {
        width: 100%;
        max-width: 100%;
        padding: 12px;
        border: 1px solid #d8e1e6;
        border-radius: 5px;
        font: 13px "DM Sans", Arial, sans-serif;
        color: #243447;
        background: #fff;
      }

      .inquiry-card textarea {
        min-height: 115px;
        resize: vertical;
      }

      .inquiry-card input:focus,
      .inquiry-card textarea:focus {
        outline: none;
        border-color: #3d9b98;
        box-shadow: 0 0 0 3px rgba(61,155,152,.1);
      }

      .inquiry-submit {
        width: 100%;
        margin-top: 18px;
        padding: 14px;
        background: #3d9b98;
        color: white;
        border: 0;
        border-radius: 5px;
        font-weight: 700;
        cursor: pointer;
      }

      .inquiry-submit:disabled {
        opacity: .6;
        cursor: not-allowed;
      }

      .inquiry-message {
        font-size: 12px;
        margin-top: 12px;
        color: #247a59;
        overflow-wrap: anywhere;
      }

      .inquiry-message.error {
        color: #b33b3b;
      }

      .inquiry-info {
        padding: 14px 0;
        border-bottom: 1px solid #e2e9ee;
      }

      .inquiry-info:last-child {
        border-bottom: 0;
      }

      .inquiry-info strong {
        display: block;
        font-size: 11px;
        color: #718096;
        margin-bottom: 4px;
      }

      .inquiry-info span,
      .inquiry-info a {
        color: #10243a;
        font-size: 13px;
        overflow-wrap: anywhere;
      }

      .clinic-map-link {
        display: inline-block;
        margin-top: 17px;
        padding: 11px 16px;
        border-radius: 5px;
        background: #10243a;
        color: #fff !important;
        font-size: 11px !important;
        font-weight: 700;
      }

      .inquiry-honeypot {
        position: absolute !important;
        left: -9999px !important;
        width: 1px !important;
        height: 1px !important;
        overflow: hidden !important;
      }

      @media(max-width:680px) {
        .inquiry-section {
          padding: 55px 0;
        }

        .inquiry-layout {
          grid-template-columns: minmax(0, 1fr);
          gap: 20px;
        }

        .inquiry-card,
        .clinic-location-card {
          padding: 22px;
          width: 100%;
        }

        .inquiry-card h2,
        .clinic-location-card h2 {
          font-size: 25px;
        }
      }
    `;

    document.head.appendChild(style);

    /* ---------- CREATE HOMEPAGE SECTIONS ---------- */

    const section = document.createElement("section");

    section.className = "inquiry-section";
    section.id = "patientInquirySection";

    section.innerHTML = `
      <div class="container">

        <div class="inquiry-layout">

          <div class="inquiry-card">

            <p class="eyebrow">PATIENT ENQUIRIES</p>

            <h2>Send an Enquiry</h2>

            <p>
              Have a question or need information about an appointment?
              Send your enquiry to the clinic.
            </p>

            <form id="patientInquiryForm">

              <label for="inquiryName">Your Name *</label>
              <input
                id="inquiryName"
                name="patient_name"
                type="text"
                maxlength="100"
                autocomplete="name"
                required
                placeholder="Enter your full name"
              >

              <label for="inquiryPhone">Phone Number *</label>
              <input
                id="inquiryPhone"
                name="phone"
                type="tel"
                maxlength="25"
                autocomplete="tel"
                required
                placeholder="03XX XXXXXXX"
              >

              <label for="inquiryEmail">Email Address</label>
              <input
                id="inquiryEmail"
                name="email"
                type="email"
                maxlength="150"
                autocomplete="email"
                placeholder="Your email address"
              >

              <label for="inquirySubject">Subject</label>
              <input
                id="inquirySubject"
                name="subject"
                type="text"
                maxlength="150"
                placeholder="What is your enquiry about?"
              >

              <label for="inquiryMessage">Your Message *</label>
              <textarea
                id="inquiryMessage"
                name="message"
                maxlength="2000"
                required
                placeholder="Write your enquiry here..."
              ></textarea>

              <div class="inquiry-honeypot" aria-hidden="true">
                <label for="inquiryWebsite">Website</label>
                <input
                  id="inquiryWebsite"
                  name="website"
                  type="text"
                  tabindex="-1"
                  autocomplete="off"
                >
              </div>

              <button
                type="submit"
                class="inquiry-submit"
                id="inquirySubmit"
              >
                Submit Enquiry
              </button>

              <div
                class="inquiry-message"
                id="inquiryFeedback"
                role="status"
                aria-live="polite"
              ></div>

            </form>
          </div>

          <div class="clinic-location-card">

            <p class="eyebrow">VISIT THE CLINIC</p>

            <h2>Clinic Location & Details</h2>

            <p>
              Clinic address, hospital details and consultation timings
              will be displayed here when published by the administrator.
            </p>

            <div id="clinicPublicDetails">

              <div class="inquiry-info">
                <strong>Doctor</strong>
                <span>Dr. Hina Murtaza</span>
              </div>

              <div class="inquiry-info">
                <strong>Location</strong>
                <span>Rawalpindi, Pakistan</span>
              </div>

              <div class="inquiry-info">
                <strong>Contact</strong>
                <a href="tel:+923328752807">+92 332 8752807</a>
              </div>

              <div class="inquiry-info">
                <strong>Email</strong>
                <a href="mailto:drhinajanjua@gmail.com">
                  drhinajanjua@gmail.com
                </a>
              </div>

              <p id="clinicLocationStatus" class="inquiry-message">
                Detailed clinic location will be updated by the administrator.
              </p>

            </div>

          </div>

        </div>
      </div>
    `;

    contact.parentNode.insertBefore(section, contact);

    /* ---------- NAVIGATION LINK ---------- */

    const nav = document.querySelector("#mainNav");

    if (nav && !nav.querySelector('[href="#patientInquirySection"]')) {
      const link = document.createElement("a");

      link.href = "#patientInquirySection";
      link.textContent = "Enquiry";

      const contactLink = nav.querySelector('[href="#contact"]');

      if (contactLink) {
        nav.insertBefore(link, contactLink);
      } else {
        nav.appendChild(link);
      }
    }

    /* ---------- LOAD CLINIC SETTINGS ---------- */

    async function loadClinicSettings() {
      const status =
        document.querySelector("#clinicLocationStatus");

      const details =
        document.querySelector("#clinicPublicDetails");

      try {
        const { data, error } = await db
          .from("clinic_settings")
          .select(`
            clinic_name,
            hospital_name,
            address,
            phone,
            whatsapp,
            email,
            opening_hours,
            maps_url,
            location_enabled
          `)
          .eq("id", 1)
          .eq("is_public", true)
          .maybeSingle();

        if (error) throw error;

        if (!data) {
          status.textContent =
            "Clinic location details have not been published yet.";
          return;
        }

        const fields = [
          ["Clinic", data.clinic_name],
          ["Hospital", data.hospital_name],
          ["Address", data.address],
          ["Consultation Timings", data.opening_hours]
        ];

        fields.forEach(([label, value]) => {
          if (!value) return;

          const item = document.createElement("div");
          item.className = "inquiry-info";

          const heading = document.createElement("strong");
          heading.textContent = label;

          const content = document.createElement("span");
          content.textContent = value;

          item.append(heading, content);
          details.insertBefore(item, status);
        });

        if (data.phone) {
          const item = document.createElement("div");
          item.className = "inquiry-info";

          const heading = document.createElement("strong");
          heading.textContent = "Clinic Phone";

          const link = document.createElement("a");
          link.href = "tel:" + data.phone.replace(/[^\d+]/g, "");
          link.textContent = data.phone;

          item.append(heading, link);
          details.insertBefore(item, status);
        }

        if (data.email) {
          const item = document.createElement("div");
          item.className = "inquiry-info";

          const heading = document.createElement("strong");
          heading.textContent = "Clinic Email";

          const link = document.createElement("a");
          link.href = "mailto:" + data.email;
          link.textContent = data.email;

          item.append(heading, link);
          details.insertBefore(item, status);
        }

        if (data.location_enabled && data.maps_url) {
          try {
            const url = new URL(data.maps_url);

            if (url.protocol === "https:" || url.protocol === "http:") {
              const mapLink = document.createElement("a");

              mapLink.className = "clinic-map-link";
              mapLink.href = url.href;
              mapLink.target = "_blank";
              mapLink.rel = "noopener noreferrer";
              mapLink.textContent = "View Clinic on Google Maps ↗";

              details.insertBefore(mapLink, status);
            }
          } catch {
            console.warn("Invalid clinic maps URL.");
          }
        }

        status.textContent =
          data.location_enabled
            ? "Clinic location details are published."
            : "Detailed clinic location will be published by the administrator.";

      } catch (error) {
        console.error("CLINIC SETTINGS ERROR:", error);

        status.textContent =
          "Clinic details are temporarily unavailable.";
      }
    }

    /* ---------- SUBMIT INQUIRY ---------- */

    const form =
      document.querySelector("#patientInquiryForm");

    const button =
      document.querySelector("#inquirySubmit");

    const feedback =
      document.querySelector("#inquiryFeedback");

    form.addEventListener("submit", async (event) => {
      event.preventDefault();

      feedback.textContent = "";
      feedback.classList.remove("error");

      if (document.querySelector("#inquiryWebsite").value.trim()) {
        feedback.textContent =
          "Unable to submit this enquiry.";

        feedback.classList.add("error");
        return;
      }

      const patientName =
        document.querySelector("#inquiryName").value.trim();

      const phone =
        document.querySelector("#inquiryPhone").value.trim();

      const email =
        document.querySelector("#inquiryEmail").value.trim();

      const subject =
        document.querySelector("#inquirySubject").value.trim();

      const message =
        document.querySelector("#inquiryMessage").value.trim();

      if (!patientName || !phone || !message) {
        feedback.textContent =
          "Please complete all required fields.";

        feedback.classList.add("error");
        return;
      }

      if (
        patientName.length > 100 ||
        phone.length > 25 ||
        email.length > 150 ||
        subject.length > 150 ||
        message.length > 2000
      ) {
        feedback.textContent =
          "Please check the length of your information.";

        feedback.classList.add("error");
        return;
      }

      button.disabled = true;
      button.textContent = "Submitting...";

      try {
        const { data, error } = await db
          .from("patient_inquiries")
          .insert({
            patient_name: patientName,
            phone: phone,
            email: email || null,
            subject: subject || null,
            message: message,
            status: "new"
          })
          .select("id")
          .single();

        if (error) {
          console.error("SUPABASE INSERT ERROR:", error);
          throw error;
        }

        if (!data || !data.id) {
          throw new Error("The enquiry could not be confirmed.");
        }

        feedback.textContent =
          "Your enquiry has been submitted successfully. The clinic will review your message.";

        form.reset();

      } catch (error) {
        console.error("INQUIRY ERROR DETAILS:", error);

        let errorText =
          error.message ||
          error.details ||
          error.hint ||
          "Unknown database error";

        if (error.code) {
          errorText += " (Code: " + error.code + ")";
        }

        feedback.textContent = "Submission failed: " + errorText;
        feedback.classList.add("error");

      } finally {
        button.disabled = false;
        button.textContent = "Submit Enquiry";
      }
    });

    loadClinicSettings();
  };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", start, {
      once: true
    });
  } else {
    start();
  }

})();
