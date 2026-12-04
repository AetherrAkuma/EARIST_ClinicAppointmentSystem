const nodemailer = require('nodemailer');

// Create reusable transporter if SMTP credentials are provided in environment
let transporter = null;

function getTransporter() {
  const host = process.env.SMTP_HOST || (process.env.BREVO_SMTP_KEY ? 'smtp-relay.brevo.com' : null);
  const user = process.env.SMTP_USER || process.env.BREVO_SMTP_USER;
  const pass = process.env.SMTP_PASS || process.env.BREVO_SMTP_KEY;

  if (!transporter && host && user && pass) {
    transporter = nodemailer.createTransport({
      host: host,
      port: parseInt(process.env.SMTP_PORT || '587', 10),
      secure: process.env.SMTP_PORT === '465',
      auth: { user, pass }
    });
  }
  return transporter;
}

/**
 * Dispatch an email via Brevo REST API if API Key is configured
 */
async function sendViaBrevoApi({ to, subject, htmlContent }) {
  const apiKey = process.env.BREVO_API_KEY;
  if (!apiKey || apiKey.includes('your_brevo_api_key_here') || apiKey.trim() === '') return null;

  try {
    const fromEmail = process.env.BREVO_SENDER_EMAIL || 'no-reply@uplift.ragetech.dev';
    const fromName = process.env.BREVO_SENDER_NAME || 'EARIST e-Clinic';

    const response = await fetch('https://api.brevo.com/v3/smtp/email', {
      method: 'POST',
      headers: {
        'accept': 'application/json',
        'api-key': apiKey,
        'content-type': 'application/json'
      },
      body: JSON.stringify({
        sender: { name: fromName, email: fromEmail },
        to: [{ email: to }],
        subject: subject,
        htmlContent: htmlContent
      })
    });

    const data = await response.json();
    if (response.ok) {
      console.log(`[Email Service - Brevo API] Sent to ${to} (MessageID: ${data.messageId})`);
      return { success: true, messageId: data.messageId, mode: 'brevo_api' };
    } else {
      console.error(`[Email Service - Brevo API Error]`, data);
      return { success: false, error: data.message, mode: 'brevo_api_error' };
    }
  } catch (err) {
    console.error(`[Email Service - Brevo API Fetch Error]:`, err.message);
    return { success: false, error: err.message, mode: 'brevo_api_error' };
  }
}

/**
 * Shared email dispatcher: Brevo REST API -> SMTP -> Console fallback
 */
async function dispatchEmail({ to, subject, htmlContent, label = 'EMAIL' }) {
  const fromAddress = process.env.SMTP_FROM || process.env.BREVO_SENDER_EMAIL || '"EARIST e-Clinic" <no-reply@e-clinic.ragetech.dev>';

  if (process.env.BREVO_API_KEY) {
    const apiResult = await sendViaBrevoApi({ to, subject, htmlContent });
    if (apiResult && apiResult.success) return apiResult;
  }

  const activeTransporter = getTransporter();
  if (activeTransporter) {
    try {
      const info = await activeTransporter.sendMail({ from: fromAddress, to, subject, html: htmlContent });
      console.log(`[Email Service - SMTP] Sent ${label} to ${to} (MessageID: ${info.messageId})`);
      return { success: true, messageId: info.messageId, mode: 'smtp' };
    } catch (err) {
      console.error(`[Email Service - SMTP] Delivery Error for ${label} to ${to}:`, err.message);
      return { success: false, error: err.message, mode: 'smtp_error' };
    }
  }

  console.log(`[EMAIL SERVICE - LOG MODE] ${label} | To: ${to} | Subject: ${subject}`);
  return { success: true, mode: 'logged' };
}

/**
 * Send an official appointment confirmation & ticket pass email to the patient
 * @param {Object} details
 * @param {string} details.email
 * @param {string} details.reference_code
 * @param {string} details.patient_name
 * @param {string} details.id_number
 * @param {string} details.patient_type
 * @param {string} details.department
 * @param {string} details.appointment_date
 * @param {string} details.time_slot
 * @param {string} details.service_type
 * @param {string} details.doctor_name
 * @param {string} details.room_number
 * @param {string} details.symptoms
 */
async function sendAppointmentConfirmationEmail(details) {
  const {
    email,
    reference_code,
    patient_name,
    id_number,
    patient_type,
    department,
    appointment_date,
    time_slot,
    service_type,
    doctor_name,
    room_number,
    symptoms,
    is_rescheduled = false
  } = details;

  if (!email || !email.includes('@')) {
    console.log(`[Email Service] Skipped: No valid email provided for ${reference_code}`);
    return { success: false, message: 'Invalid or missing email' };
  }

  const categoryLabel =
    patient_type === 'student'
      ? 'EARIST Student'
      : patient_type === 'outsource_extension'
      ? 'Outsource / Extension Personnel'
      : 'Academic / Non-Academic Personnel';

  const fromAddress = process.env.SMTP_FROM || process.env.BREVO_SENDER_EMAIL || '"EARIST e-Clinic" <no-reply@uplift.ragetech.dev>';
  const subject = is_rescheduled
    ? `EARIST Clinic Appointment Rescheduled — Ticket #${reference_code}`
    : `EARIST Clinic Appointment Confirmation — Ticket #${reference_code}`;

  const cleanDoctor = (doctor_name || 'Assigned Officer').replace(/^Dr\.?\s+/i, '').trim();
  const doctorDisplay = cleanDoctor.toLowerCase() === 'assigned officer' ? 'Assigned Officer' : `Dr. ${cleanDoctor}`;

  const qrUrl = `https://api.qrserver.com/v1/create-qr-code/?size=220x220&color=580016&bgcolor=FFFFFF&margin=4&data=${encodeURIComponent(reference_code)}`;
  const passTitle = is_rescheduled ? 'Appointment Rescheduled!' : 'Appointment Successfully Reserved!';
  const passBadge = is_rescheduled ? 'RESCHEDULED PRIORITY PASS' : 'VERIFIED PRIORITY PASS';

  const htmlContent = `
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="utf-8" />
      <meta name="viewport" content="width=device-width, initial-scale=1.0" />
      <title>EARIST Clinic Ticket Pass</title>
    </head>
    <body style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; background-color: #f8fafc; margin: 0; padding: 20px; color: #1e293b;">
      <div style="max-width: 600px; margin: 0 auto; background-color: #ffffff; border-radius: 16px; border: 1px solid #e2e8f0; overflow: hidden; box-shadow: 0 4px 12px rgba(15, 23, 42, 0.06);">

        <!-- Top Confirmation Banner -->
        <div style="padding: 24px 24px 16px; text-align: center; background-color: #ffffff;">
          <span style="display: inline-block; background-color: #fef3c7; color: #92400e; padding: 4px 12px; border-radius: 9999px; font-size: 10px; font-weight: 800; text-transform: uppercase; letter-spacing: 0.8px; border: 1px solid #fcd34d;">
            • OFFICIAL CLINIC TICKET PASS
          </span>
          <h1 style="margin: 10px 0 4px; font-size: 20px; font-weight: 800; color: #0f172a;">${passTitle}</h1>
          <p style="margin: 0; font-size: 12px; color: #64748b;">
            Please present this verified pass or QR code at the clinic triage reception upon arrival.
          </p>
        </div>

        <!-- Inner Ticket Pass Card (Matches Web Portal Design) -->
        <div style="margin: 0 20px 20px; border: 1px solid #e2e8f0; border-radius: 14px; overflow: hidden;">

          <!-- Maroon Ticket Header -->
          <table width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color: #800020; color: #ffffff;">
            <tr>
              <td style="padding: 14px 18px; vertical-align: middle;">
                <div style="font-size: 12px; font-weight: 800; letter-spacing: 0.6px; text-transform: uppercase; color: #ffffff;">
                  EARIST HEALTH SERVICES CLINIC
                </div>
                <div style="font-size: 11px; color: #fde68a; margin-top: 2px;">
                  Manila Main Campus • Nagtahan, Sampaloc
                </div>
              </td>
              <td align="right" style="padding: 14px 18px; vertical-align: middle;">
                <span style="display: inline-block; background-color: #580016; color: #fde68a; border: 1px solid #9e1b32; padding: 4px 10px; border-radius: 6px; font-size: 10px; font-weight: 800; letter-spacing: 0.6px; text-transform: uppercase;">
                  ${passBadge}
                </span>
              </td>
            </tr>
          </table>

          <!-- Reference Code Row -->
          <div style="padding: 16px 18px 12px; border-bottom: 1px solid #f1f5f9;">
            <div style="font-size: 10px; font-weight: 700; color: #64748b; text-transform: uppercase; letter-spacing: 0.8px;">
              BOOKING REFERENCE CODE
            </div>
            <div style="font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace; font-size: 26px; font-weight: 800; color: #580016; letter-spacing: 2px; margin-top: 4px;">
              ${reference_code}
            </div>
          </div>

          <!-- 2-Column Details + QR Code -->
          <table width="100%" cellpadding="0" cellspacing="0" border="0" style="padding: 16px 18px;">
            <tr>
              <!-- Left Column: Patient & Station Details -->
              <td style="vertical-align: top; padding-right: 12px;">
                <table width="100%" cellpadding="0" cellspacing="0" border="0">
                  <tr>
                    <td width="50%" style="padding-bottom: 14px; padding-right: 8px; vertical-align: top;">
                      <div style="font-size: 10px; font-weight: 700; color: #94a3b8; text-transform: uppercase; letter-spacing: 0.6px;">PATIENT NAME:</div>
                      <div style="font-size: 13px; font-weight: 700; color: #0f172a; margin-top: 2px;">${patient_name}</div>
                      <div style="font-size: 11px; color: #64748b; margin-top: 1px;">${id_number}</div>
                    </td>
                    <td width="50%" style="padding-bottom: 14px; vertical-align: top;">
                      <div style="font-size: 10px; font-weight: 700; color: #94a3b8; text-transform: uppercase; letter-spacing: 0.6px;">VISITOR CATEGORY:</div>
                      <div style="font-size: 13px; font-weight: 700; color: #0f172a; margin-top: 2px;">${categoryLabel}</div>
                      <div style="font-size: 11px; color: #64748b; margin-top: 1px;">${department || 'N/A'}</div>
                    </td>
                  </tr>
                  <tr>
                    <td width="50%" style="padding-right: 8px; vertical-align: top;">
                      <div style="font-size: 10px; font-weight: 700; color: #94a3b8; text-transform: uppercase; letter-spacing: 0.6px;">CONSULTATION SERVICE:</div>
                      <div style="font-size: 13px; font-weight: 700; color: #0f172a; margin-top: 2px;">${service_type || 'General Medical Consultation'}</div>
                      <div style="font-size: 11px; color: #64748b; margin-top: 1px;">${symptoms || 'Standard Campus Care'}</div>
                    </td>
                    <td width="50%" style="vertical-align: top;">
                      <div style="font-size: 10px; font-weight: 700; color: #94a3b8; text-transform: uppercase; letter-spacing: 0.6px;">STATION &amp; DOCTOR:</div>
                      <div style="font-size: 13px; font-weight: 700; color: #0f172a; margin-top: 2px;">${doctorDisplay}</div>
                      <div style="font-size: 11px; color: #64748b; margin-top: 1px;">${room_number || 'Main Clinic Rm 101'}</div>
                    </td>
                  </tr>
                </table>
              </td>

              <!-- Right Column: Quick-Scan QR Code -->
              <td width="132" align="center" style="vertical-align: middle; text-align: center;">
                <div style="display: inline-block; padding: 8px; background-color: #ffffff; border: 1px solid #e2e8f0; border-radius: 12px;">
                  <img src="${qrUrl}" width="108" height="108" alt="QR Pass ${reference_code}" style="display: block; border-radius: 6px;" />
                </div>
                <div style="font-size: 9px; font-weight: 700; color: #64748b; text-transform: uppercase; letter-spacing: 0.7px; margin-top: 6px;">
                  SCAN AT TRIAGE DESK
                </div>
              </td>
            </tr>
          </table>

          <!-- Scheduled Arrival Window Bar -->
          <table width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color: #f8fafc; border-top: 1px solid #e2e8f0;">
            <tr>
              <td style="padding: 12px 18px; vertical-align: middle;">
                <div style="font-size: 10px; font-weight: 700; color: #64748b; text-transform: uppercase; letter-spacing: 0.6px;">
                  SCHEDULED ARRIVAL WINDOW:
                </div>
                <div style="font-size: 13px; font-weight: 800; color: #0f172a; margin-top: 2px;">
                  ${appointment_date} • ${time_slot}
                </div>
              </td>
              <td align="right" style="padding: 12px 18px; vertical-align: middle;">
                <span style="display: inline-block; background-color: #ffffff; color: #475569; border: 1px solid #cbd5e1; padding: 4px 10px; border-radius: 9999px; font-size: 10px; font-weight: 700;">
                  Buffer: 15–30 min arrival
                </span>
              </td>
            </tr>
          </table>
        </div>

        <!-- Triage Reminder -->
        <div style="margin: 0 20px 20px; background-color: #fffbeb; border: 1px solid #fde68a; border-radius: 10px; padding: 12px 14px; font-size: 12px; color: #92400e; line-height: 1.5;">
          <strong>Triage Reminder:</strong> Please present your physical EARIST Student ID or validated Registration Form (COR) upon arrival at the Ground Floor Main Administration Clinic Wing.
        </div>

        <!-- Footer -->
        <div style="padding: 16px 24px; background-color: #f1f5f9; text-align: center; font-size: 11px; color: #64748b; border-top: 1px solid #e2e8f0;">
          <p style="margin: 0 0 3px;"><strong>Eulogio "Amang" Rodriguez Institute of Science and Technology</strong></p>
          <p style="margin: 0;">Nagtahan St., Sampaloc, City of Manila • Trunkline: (02) 8716-6273 Ext. 104</p>
        </div>
      </div>
    </body>
    </html>
  `;

  // 1. Try Brevo REST API if API Key configured
  if (process.env.BREVO_API_KEY) {
    const apiResult = await sendViaBrevoApi({ to: email, subject, htmlContent });
    if (apiResult && apiResult.success) return apiResult;
  }

  // 2. Try SMTP Transporter (Brevo SMTP relay or custom host)
  const activeTransporter = getTransporter();

  if (activeTransporter) {
    try {
      const info = await activeTransporter.sendMail({
        from: fromAddress,
        to: email,
        subject: subject,
        html: htmlContent
      });
      console.log(`[Email Service - SMTP] Sent confirmation email to ${email} (MessageID: ${info.messageId})`);
      return { success: true, messageId: info.messageId, mode: 'smtp' };
    } catch (err) {
      console.error(`[Email Service - SMTP] Delivery Error for ${email}:`, err.message);
      return { success: false, error: err.message, mode: 'smtp_error' };
    }
  } else {
    // Graceful fallback mode: log preview to console so booking continues smoothly without SMTP configuration
    console.log(`========================================================================`);
    console.log(`[EMAIL SERVICE - LOG MODE (Configure Brevo / SMTP in .env for live dispatch)]`);
    console.log(`To: ${email}`);
    console.log(`From: ${fromAddress}`);
    console.log(`Subject: ${subject}`);
    console.log(`Patient: ${patient_name} (${id_number})`);
    console.log(`Tracking Reference Code: ${reference_code}`);
    console.log(`Appointment: ${appointment_date} at ${time_slot} with ${doctorDisplay}`);
    console.log(`========================================================================`);
    return { success: true, mode: 'logged' };
  }
}

/**
 * Send an OTP verification code to verify email authenticity before booking
 * @param {string} email
 * @param {string} otpCode
 */
async function sendOtpVerificationEmail(email, otpCode) {
  if (!email || !email.includes('@')) {
    return { success: false, message: 'Invalid or missing email' };
  }

  const subject = `Your EARIST Clinic Verification Code: ${otpCode}`;
  const fromAddress = process.env.SMTP_FROM || process.env.BREVO_SENDER_EMAIL || '"EARIST e-Clinic" <no-reply@uplift.ragetech.dev>';

  const htmlContent = `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <title>Clinic Verification Code</title>
</head>
<body style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; background-color: #f8fafc; margin: 0; padding: 24px; color: #1e293b;">
  <div style="max-width: 520px; margin: 0 auto; background-color: #ffffff; border-radius: 16px; overflow: hidden; border: 1px solid #e2e8f0; box-shadow: 0 4px 6px -1px rgba(0,0,0,0.05);">
    <div style="background-color: #800020; padding: 24px; text-align: center;">
      <h1 style="color: #ffffff; margin: 0; font-size: 18px; font-weight: 800; letter-spacing: 0.5px;">
        EARIST HEALTH SERVICES DIRECTORATE
      </h1>
      <p style="color: #fde68a; margin: 4px 0 0 0; font-size: 11px; text-transform: uppercase; font-weight: 700; letter-spacing: 1px;">
        Email Authenticity Verification
      </p>
    </div>
    <div style="padding: 28px 24px; text-align: center;">
      <p style="font-size: 14px; color: #475569; margin: 0 0 20px 0;">
        You requested a verification code to schedule an appointment at the EARIST Campus Clinic. Use the code below to complete your booking:
      </p>
      <div style="display: inline-block; background-color: #fffbeb; border: 2px dashed #d97706; border-radius: 12px; padding: 14px 28px; margin-bottom: 20px;">
        <span style="font-family: monospace, Courier; font-size: 32px; font-weight: 800; letter-spacing: 6px; color: #800020;">
          ${otpCode}
        </span>
      </div>
      <p style="font-size: 12px; color: #64748b; margin: 0 0 8px 0;">
        This code is valid for <strong>10 minutes</strong>. Do not share this code with anyone.
      </p>
      <p style="font-size: 11px; color: #94a3b8; margin: 0;">
        If you did not request this code, you can safely ignore this email.
      </p>
    </div>
    <div style="background-color: #f1f5f9; padding: 16px 20px; text-align: center; border-top: 1px solid #e2e8f0; font-size: 11px; color: #64748b;">
      EARIST Manila Campus • Nagtahan, Sampaloc, Manila • Data Privacy Act Compliant
    </div>
  </div>
</body>
</html>
  `;

  // 1. Try Brevo REST API if API Key configured
  if (process.env.BREVO_API_KEY) {
    const apiResult = await sendViaBrevoApi({ to: email, subject, htmlContent });
    if (apiResult && apiResult.success) return apiResult;
  }

  // 2. Try SMTP Transporter (Brevo SMTP relay or custom host)
  const activeTransporter = getTransporter();

  if (activeTransporter) {
    try {
      const info = await activeTransporter.sendMail({
        from: fromAddress,
        to: email,
        subject,
        html: htmlContent
      });
      console.log(`[Email Service - SMTP] Sent OTP email to ${email} (MessageID: ${info.messageId})`);
      return { success: true, messageId: info.messageId, mode: 'smtp' };
    } catch (err) {
      console.error(`[Email Service - SMTP] Delivery Error for OTP to ${email}:`, err.message);
      return { success: false, error: err.message, mode: 'smtp_error' };
    }
  } else {
    console.log(`========================================================================`);
    console.log(`[EMAIL SERVICE - LOG MODE (Configure Brevo / SMTP in .env for live dispatch)]`);
    console.log(`To: ${email}`);
    console.log(`From: ${fromAddress}`);
    console.log(`Subject: ${subject}`);
    console.log(`Verification Code (OTP): [ ${otpCode} ] (Valid for 10 minutes)`);
    console.log(`========================================================================`);
    return { success: true, mode: 'logged' };
  }
}


/**
 * Send an official consultation discharge summary & prescription email to the patient
 * @param {Object} details
 */
async function sendPrescriptionEmail(details) {
  const {
    email,
    reference_code,
    patient_name,
    id_number,
    patient_type,
    department,
    course,
    year_section,
    doctor_name,
    doctor_specialization,
    room_number,
    appointment_date,
    time_slot,
    service_type,
    symptoms,
    symptom_severity,
    allergies,
    reason,
    bp_systolic,
    bp_diastolic,
    temperature,
    pulse_rate,
    respiratory_rate,
    spo2,
    weight_kg,
    diagnosis,
    prescription,
    dosage_instructions
  } = details;

  if (!email || !email.includes('@')) {
    console.log(`[Email Service] Skipped prescription email: No valid email provided for ${reference_code}`);
    return { success: false, message: 'Invalid or missing email' };
  }

  const categoryLabel =
    patient_type === 'student'
      ? 'EARIST Student'
      : patient_type === 'outsource_extension'
      ? 'Outsource / Extension Personnel'
      : patient_type === 'faculty_staff'
      ? 'Faculty & Academic Personnel'
      : 'Academic / Non-Academic Personnel';

  const fromAddress = process.env.SMTP_FROM || process.env.BREVO_SENDER_EMAIL || '"EARIST Health Services Clinic" <no-reply@uplift.ragetech.dev>';
  const subject = `EARIST Clinic Consultation Summary & Prescription — Ref #${reference_code}`;

  const cleanDoctor = (doctor_name || 'Attending Physician').replace(/^Dr\.?\s+/i, '').trim();
  const doctorDisplay = cleanDoctor.toLowerCase() === 'attending physician' ? 'Attending Physician' : `Dr. ${cleanDoctor}`;

  // Format vitals display
  const bpStr = (bp_systolic && bp_diastolic) ? `${bp_systolic}/${bp_diastolic} mmHg` : null;
  const tempStr = (temperature !== null && temperature !== undefined && temperature !== '') ? `${temperature} °C` : null;
  const hrStr = (pulse_rate !== null && pulse_rate !== undefined && pulse_rate !== '') ? `${pulse_rate} bpm` : null;
  const spo2Str = (spo2 !== null && spo2 !== undefined && spo2 !== '') ? `${spo2}%` : null;
  const rrStr = (respiratory_rate !== null && respiratory_rate !== undefined && respiratory_rate !== '') ? `${respiratory_rate} cpm` : null;
  const wtStr = (weight_kg !== null && weight_kg !== undefined && weight_kg !== '') ? `${weight_kg} kg` : null;

  const hasVitals = bpStr || tempStr || hrStr || spo2Str || rrStr || wtStr;

  const htmlContent = `
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="utf-8" />
      <meta name="viewport" content="width=device-width, initial-scale=1.0" />
      <title>EARIST Clinic Consultation Summary & Prescription</title>
      <style>
        body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; background-color: #f8fafc; margin: 0; padding: 24px; color: #1e293b; }
        .card { max-width: 640px; margin: 0 auto; background: #ffffff; border-radius: 16px; border: 1px solid #e2e8f0; overflow: hidden; box-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.05); }
        .header { background: #800020; padding: 28px 24px; color: #ffffff; text-align: center; }
        .header h1 { margin: 0; font-size: 20px; font-weight: 800; letter-spacing: 0.5px; }
        .header p { margin: 6px 0 0; font-size: 12px; color: #fde68a; font-weight: 700; text-transform: uppercase; letter-spacing: 1px; }
        .body { padding: 28px 24px; }
        .badge-success { display: inline-block; background: #dcfce7; color: #166534; padding: 4px 14px; border-radius: 9999px; font-size: 11px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.5px; border: 1px solid #86efac; }
        .ref-box { background: #f8fafc; border: 2px dashed #800020; border-radius: 12px; padding: 16px 20px; margin: 18px 0; text-align: center; }
        .ref-label { font-size: 11px; font-weight: 700; text-transform: uppercase; letter-spacing: 1px; color: #64748b; margin-bottom: 4px; }
        .ref-code { font-family: monospace; font-size: 26px; font-weight: 800; color: #800020; letter-spacing: 2px; }
        .section-header { font-size: 12px; font-weight: 800; text-transform: uppercase; letter-spacing: 1px; color: #800020; margin: 24px 0 10px; border-bottom: 2px solid #fee2e2; padding-bottom: 6px; }
        .details-table { width: 100%; border-collapse: collapse; margin-bottom: 12px; }
        .details-table td { padding: 9px 4px; border-bottom: 1px solid #f1f5f9; font-size: 13px; vertical-align: top; }
        .details-label { color: #64748b; font-weight: 600; width: 36%; }
        .details-value { color: #0f172a; font-weight: 700; }
        .vitals-table { width: 100%; border-collapse: collapse; margin-bottom: 16px; background: #f8fafc; border-radius: 10px; border: 1px solid #e2e8f0; overflow: hidden; }
        .vitals-table th { background: #f1f5f9; padding: 8px 10px; font-size: 11px; font-weight: 700; color: #475569; text-transform: uppercase; border-bottom: 1px solid #e2e8f0; text-align: center; }
        .vitals-table td { padding: 10px 10px; font-size: 13px; font-weight: 700; color: #0f172a; text-align: center; border-bottom: 1px solid #f1f5f9; border-right: 1px solid #f1f5f9; }
        .vitals-table td:last-child { border-right: none; }
        .rx-card { background: #f0fdf4; border: 2px solid #22c55e; border-radius: 12px; padding: 18px 20px; margin: 18px 0; }
        .rx-badge { display: inline-block; background: #15803d; color: #ffffff; font-weight: 900; font-size: 16px; padding: 2px 10px; border-radius: 6px; margin-bottom: 10px; }
        .rx-meds { font-family: monospace, Courier, sans-serif; font-size: 14px; font-weight: 700; color: #0f172a; background: #ffffff; padding: 14px 16px; border-radius: 8px; border: 1px solid #bbf7d0; line-height: 1.6; white-space: pre-wrap; margin-bottom: 14px; }
        .dosage-card { background: #eff6ff; border: 1px solid #bfdbfe; border-radius: 10px; padding: 14px 16px; margin-top: 10px; }
        .dosage-title { font-size: 11px; font-weight: 800; text-transform: uppercase; letter-spacing: 0.5px; color: #1d4ed8; margin-bottom: 6px; }
        .dosage-text { font-size: 13px; color: #1e3a8a; font-weight: 600; line-height: 1.5; margin: 0; white-space: pre-wrap; }
        .diagnosis-card { background: #fafaf9; border-left: 4px solid #800020; border-radius: 4px 8px 8px 4px; padding: 12px 16px; margin: 12px 0 16px; }
        .advisory-box { background: #fff1f2; border: 1px solid #fecdd3; border-radius: 10px; padding: 14px 16px; margin-top: 24px; font-size: 12px; color: #9f1239; line-height: 1.5; }
        .signature-section { margin-top: 24px; padding-top: 16px; border-top: 1px dashed #cbd5e1; display: table; width: 100%; }
        .sig-left { display: table-cell; vertical-align: bottom; font-size: 11px; color: #64748b; }
        .sig-right { display: table-cell; vertical-align: bottom; text-align: right; }
        .sig-name { font-size: 15px; font-weight: 800; color: #800020; margin: 0; }
        .sig-title { font-size: 11px; color: #475569; margin: 2px 0 0; }
        .footer { padding: 18px 24px; background: #f1f5f9; text-align: center; font-size: 11px; color: #64748b; border-top: 1px solid #e2e8f0; }
      </style>
    </head>
    <body>
      <div class="card">
        <div class="header">
          <h1>EARIST CLINICAL CONSULTATION SUMMARY & PRESCRIPTION</h1>
          <p>Health & Wellness Services Directorate • Manila Campus</p>
        </div>
        <div class="body">
          <div style="text-align: center;">
            <span class="badge-success">✓ Consultation Completed & Recorded</span>
            <h2 style="margin: 12px 0 6px; font-size: 18px; color: #0f172a;">Medical Logsheet & Prescription Pass</h2>
            <p style="margin: 0; font-size: 13px; color: #64748b;">
              Dear <strong>${patient_name}</strong>, your clinical consultation has concluded. Below is your official prescription, dosage guidelines, vital signs, and discharge instructions.
            </p>
          </div>

          <div class="ref-box">
            <div class="ref-label">Clinical Encounter Tracking Code</div>
            <div class="ref-code">${reference_code}</div>
            <div style="font-size: 11px; color: #64748b; margin-top: 4px;">
              Date of Encounter: <strong>${appointment_date}</strong> (${time_slot})
            </div>
          </div>

          <!-- Section 1: Patient Details -->
          <div class="section-header">Patient Identification</div>
          <table class="details-table">
            <tr>
              <td class="details-label">Patient Name:</td>
              <td class="details-value">${patient_name}</td>
            </tr>
            <tr>
              <td class="details-label">Student / Employee ID:</td>
              <td class="details-value">${id_number}</td>
            </tr>
            <tr>
              <td class="details-label">Classification:</td>
              <td class="details-value">${categoryLabel}</td>
            </tr>
            <tr>
              <td class="details-label">College / Department:</td>
              <td class="details-value">${department || 'N/A'}${course ? ` • ${course}` : ''}${year_section ? ` (${year_section})` : ''}</td>
            </tr>
            <tr>
              <td class="details-label">Reported Complaints:</td>
              <td class="details-value">${symptoms || reason || 'Campus Clinic Visit'}</td>
            </tr>
            <tr>
              <td class="details-label">Known Allergies:</td>
              <td class="details-value" style="color: ${allergies && allergies.toLowerCase() !== 'none' ? '#b91c1c' : '#0f172a'}; font-weight: 700;">
                ${allergies && allergies.trim() ? allergies : 'No known drug allergies reported'}
              </td>
            </tr>
          </table>

          <!-- Section 2: Clinical Vitals if present -->
          ${hasVitals ? `
          <div class="section-header">Recorded Vital Signs (Triage Assessment)</div>
          <table class="vitals-table">
            <tr>
              ${bpStr ? '<th>Blood Pressure</th>' : ''}
              ${tempStr ? '<th>Temperature</th>' : ''}
              ${hrStr ? '<th>Heart / Pulse</th>' : ''}
              ${spo2Str ? '<th>Oxygen (SpO2)</th>' : ''}
              ${wtStr ? '<th>Weight</th>' : ''}
              ${rrStr ? '<th>Resp. Rate</th>' : ''}
            </tr>
            <tr>
              ${bpStr ? `<td>${bpStr}</td>` : ''}
              ${tempStr ? `<td>${tempStr}</td>` : ''}
              ${hrStr ? `<td>${hrStr}</td>` : ''}
              ${spo2Str ? `<td>${spo2Str}</td>` : ''}
              ${wtStr ? `<td>${wtStr}</td>` : ''}
              ${rrStr ? `<td>${rrStr}</td>` : ''}
            </tr>
          </table>
          ` : ''}

          <!-- Section 3: Diagnosis & Clinical Management -->
          <div class="section-header">Clinical Management & Interventions</div>
          <div class="diagnosis-card">
            <div style="font-size: 11px; font-weight: 800; text-transform: uppercase; color: #800020; margin-bottom: 4px;">Attending Officer's Assessment & Clinical Notes:</div>
            <div style="font-size: 13px; color: #1c1917; font-weight: 600; line-height: 1.5;">${diagnosis || 'Clinically evaluated. Fit for regular campus and academic activities.'}</div>
          </div>

          <!-- Section 4: Official Prescription (Rx) -->
          <div class="section-header">Prescription & Dispensed Medications</div>
          <div class="rx-card">
            <span class="rx-badge">℞</span>
            <div style="font-size: 11px; font-weight: 800; text-transform: uppercase; letter-spacing: 0.5px; color: #166534; margin-bottom: 6px;">Medicines Issued / Prescribed:</div>
            <div class="rx-meds">${prescription || 'No oral/topical medications prescribed during this visit.'}</div>

            <div class="dosage-card">
              <div class="dosage-title">📋 Dosage, Administration & Post-Care Instructions:</div>
              <p class="dosage-text">${dosage_instructions || 'Rest adequately, maintain sufficient hydration, and adhere to standard preventive hygiene.'}</p>
            </div>
          </div>

          <!-- Medical Advisory Notice -->
          <div class="advisory-box">
            <strong>⚠️ Medical Advisory & Precautions:</strong><br />
            • Take all dispensed medications strictly as directed. Do not exceed recommended dosages.<br />
            • If you experience adverse reactions (e.g., skin rash, swelling, nausea, dizziness) or if symptoms persist/worsen, report back to the EARIST Clinic immediately or go to the nearest emergency medical facility.<br />
            • Keep this digital consultation receipt and prescription for your medical records.
          </div>

          <!-- Section 5: Attending Doctor Signature & Clinic Info -->
          <div class="signature-section">
            <div class="sig-left">
              Service: <strong>${service_type || 'General Medical Consultation'}</strong><br />
              Location: <strong>${room_number || 'Main Clinic Rm 101'}</strong><br />
              Encounter Status: <strong>Completed & Logged</strong>
            </div>
            <div class="sig-right">
              <div style="font-size: 11px; color: #64748b; margin-bottom: 4px;">Attending Health Officer:</div>
              <p class="sig-name">${doctorDisplay}</p>
              <p class="sig-title">${doctor_specialization || 'EARIST Health Services Directorate'}</p>
            </div>
          </div>
        </div>

        <div class="footer">
          EARIST Manila Campus • Nagtahan, Sampaloc, Manila • Tel: (02) 8716-6273 / Clinic Ext. 104<br />
          Official Campus Health Portal • Compliant with Republic Act No. 10173 (Data Privacy Act of 2012)
        </div>
      </div>
    </body>
    </html>
  `;

  function logPrescriptionToConsole(mode) {
    console.log('\n========================================================================');
    console.log(`💊 [EARIST CLINIC] OFFICIAL PRESCRIPTION & DISCHARGE EMAIL [${mode}]`);
    console.log(`📧 Patient Recipient : ${patient_name} (${id_number}) <${email}>`);
    console.log(`🏢 College / Dept    : ${department || 'N/A'}`);
    console.log(`👨‍⚕️ Attending Doctor  : ${doctorDisplay} (${room_number || 'Main Clinic Rm 101'})`);
    console.log(`🎫 Tracking Code     : ${reference_code}`);
    console.log(`📋 Chief Complaints  : ${symptoms || reason || 'General Clinic Consultation'}`);
    console.log(`⚠️ Allergies         : ${allergies || 'No known allergies reported'}`);
    if (bp_systolic || temperature || pulse_rate || spo2) {
      console.log(`🩺 Vitals Recorded   : BP: ${bp_systolic ? `${bp_systolic}/${bp_diastolic} mmHg` : 'N/A'} | Temp: ${temperature ? `${temperature}°C` : 'N/A'} | HR: ${pulse_rate ? `${pulse_rate} bpm` : 'N/A'} | SpO2: ${spo2 ? `${spo2}%` : 'N/A'}`);
    }
    console.log(`🏥 Clinical Diagnosis: ${diagnosis || 'Clinically evaluated'}`);
    console.log(`💊 Prescription (Rx) : ${prescription || 'None prescribed'}`);
    console.log(`📝 Dosage & Post-Care: ${dosage_instructions || 'Follow general healthy habits'}`);
    console.log('========================================================================\n');
  }

  // 1. Try Brevo REST API if configured
  if (process.env.BREVO_API_KEY) {
    const apiResult = await sendViaBrevoApi({ to: email, subject, htmlContent });
    if (apiResult && apiResult.success) {
      logPrescriptionToConsole('Brevo REST API');
      return apiResult;
    }
  }

  // 2. Try SMTP Transporter
  const activeTransporter = getTransporter();
  if (activeTransporter) {
    try {
      const info = await activeTransporter.sendMail({
        from: fromAddress,
        to: email,
        subject,
        html: htmlContent
      });
      console.log(`[Email Service - SMTP] Sent prescription email to ${email} (MessageID: ${info.messageId})`);
      logPrescriptionToConsole('SMTP Relay');
      return { success: true, messageId: info.messageId, mode: 'smtp' };
    } catch (err) {
      console.error(`[Email Service - SMTP] Delivery Error for prescription to ${email}:`, err.message);
      logPrescriptionToConsole('SMTP Error - Console Fallback');
      return { success: false, error: err.message, mode: 'smtp_error' };
    }
  } else {
    logPrescriptionToConsole('Console Log Mode (Configure Brevo / SMTP in .env for live dispatch)');
    return { success: true, mode: 'logged' };
  }
}

/**
 * Send a status update email for Cancelled or NoShow appointments
 */
async function sendAppointmentStatusEmail(details) {
  const {
    email,
    reference_code,
    patient_name,
    id_number,
    appointment_date,
    time_slot,
    status,
    reason
  } = details;

  if (!email || !email.includes('@')) {
    return { success: false, message: 'Invalid or missing email' };
  }

  const statusMeta = {
    Cancelled: {
      title: 'Appointment Cancelled',
      badge: 'CANCELLED',
      accent: '#be123c',
      bg: '#fff1f2',
      message: 'Your campus clinic appointment has been cancelled.',
      guidance: 'If you still need medical or dental assistance, you may book a new slot anytime on the EARIST Clinic Portal.'
    },
    NoShow: {
      title: 'Appointment Marked as No-Show',
      badge: 'NO-SHOW',
      accent: '#b45309',
      bg: '#fffbeb',
      message: 'You were not able to check in for your scheduled clinic consultation.',
      guidance: 'If you still need a consultation, please schedule a new appointment on the EARIST Clinic Portal or visit the clinic desk.'
    }
  }[status] || {
    title: `Appointment Status Update: ${status}`,
    badge: String(status || 'UPDATED').toUpperCase(),
    accent: '#334155',
    bg: '#f8fafc',
    message: `Your appointment status has been updated to ${status}.`,
    guidance: 'Track your appointment anytime using your Reference Code on the EARIST Clinic Portal.'
  };

  const subject = `EARIST Clinic ${statusMeta.title} — Ticket #${reference_code}`;
  const htmlContent = `
    <!DOCTYPE html>
    <html>
    <head><meta charset="utf-8" /><title>${statusMeta.title}</title></head>
    <body style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; background-color: #f8fafc; margin: 0; padding: 24px; color: #1e293b;">
      <div style="max-width: 560px; margin: 0 auto; background: #ffffff; border-radius: 16px; overflow: hidden; border: 1px solid #e2e8f0;">
        <div style="background-color: #800020; padding: 24px; text-align: center;">
          <h1 style="color: #ffffff; margin: 0; font-size: 18px; font-weight: 800;">EARIST HEALTH SERVICES DIRECTORATE</h1>
          <p style="color: #fde68a; margin: 6px 0 0 0; font-size: 12px; font-weight: 700; text-transform: uppercase;">${statusMeta.title}</p>
        </div>
        <div style="padding: 24px;">
          <p style="font-size: 14px; margin: 0 0 16px 0;">Hello <strong>${patient_name || 'Patient'}</strong> (${id_number || 'N/A'}),</p>
          <p style="font-size: 14px; color: #475569; margin: 0 0 18px 0;">${statusMeta.message}</p>
          <div style="background: ${statusMeta.bg}; border-left: 4px solid ${statusMeta.accent}; padding: 14px 16px; border-radius: 8px; margin-bottom: 18px;">
            <div style="font-size: 11px; font-weight: 800; color: ${statusMeta.accent}; letter-spacing: 0.8px;">STATUS: ${statusMeta.badge}</div>
            <div style="font-size: 13px; margin-top: 6px;"><strong>Reference Code:</strong> ${reference_code}</div>
            <div style="font-size: 13px; margin-top: 4px;"><strong>Original Schedule:</strong> ${appointment_date} • ${time_slot}</div>
            ${reason ? `<div style="font-size: 13px; margin-top: 4px;"><strong>Note / Reason:</strong> ${reason}</div>` : ''}
          </div>
          <p style="font-size: 13px; color: #475569; margin: 0;">${statusMeta.guidance}</p>
        </div>
        <div style="background: #f1f5f9; padding: 14px 24px; text-align: center; font-size: 11px; color: #64748b;">
          EARIST Manila Campus • Nagtahan, Sampaloc, Manila • Trunkline: (02) 8716-6273 Ext. 104
        </div>
      </div>
    </body>
    </html>
  `;

  return dispatchEmail({ to: email, subject, htmlContent, label: `${status} Notice` });
}

module.exports = {
  sendAppointmentConfirmationEmail,
  sendOtpVerificationEmail,
  sendPrescriptionEmail,
  sendAppointmentStatusEmail
};
