// =========================================================================
// PUPili Foods — api/_email.js
// Dedicated No-Reply Email Service using Nodemailer with Strict TLS Validation
// =========================================================================
const nodemailer = require('nodemailer');

function escapeHtml(str) {
  return String(str ?? '').replace(/[&<>"']/g, m => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  }[m]));
}

async function sendPasswordResetVerificationEmail(
  recipientEmail,
  recipientName,
  roleLabel,
  sixDigitCode,
  expiryMinutes = 5
) {
  const smtpHost = (process.env.SMTP_HOST || '').trim();
  const smtpPort = Number(process.env.SMTP_PORT || 587);
  const smtpUser = (process.env.SMTP_USER || '').trim();
  const smtpPass = process.env.SMTP_PASS || '';
  const smtpEncryption = (process.env.SMTP_ENCRYPTION || 'tls').toLowerCase().trim();
  const fromEmail = (process.env.NO_REPLY_EMAIL || smtpUser).trim();
  const fromName = (process.env.NO_REPLY_NAME || 'PUPili Foods No-Reply').trim();

  if (!smtpHost || !smtpUser || !smtpPass || !fromEmail) {
    return {
      ok: false,
      error: 'Email service is not configured on the server. Please configure SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS, and NO_REPLY_EMAIL.'
    };
  }

  const tlsOptions = {
    rejectUnauthorized: true,
    servername: smtpHost,
    minVersion: 'TLSv1.2'
  };

  const rawSmtpCa = (process.env.SMTP_CA_CERT || '').trim();
  if (rawSmtpCa) {
    tlsOptions.ca = rawSmtpCa.includes('-----BEGIN CERTIFICATE-----')
      ? rawSmtpCa.replace(/\\n/g, '\n')
      : Buffer.from(rawSmtpCa, 'base64').toString('utf8');
  }

  const transporter = nodemailer.createTransport({
    host: smtpHost,
    port: smtpPort,
    secure: smtpEncryption === 'ssl' || smtpPort === 465,
    auth: {
      user: smtpUser,
      pass: smtpPass
    },
    tls: tlsOptions
  });

  const safeName = escapeHtml(recipientName || 'PUPian');
  const safeRole = escapeHtml(roleLabel);
  const safeCode = escapeHtml(sixDigitCode);

  const htmlBody = `
<!DOCTYPE html>
<html lang="en">
<head><meta charset="UTF-8"><title>Password Reset Verification Code</title></head>
<body style="margin:0;padding:24px;background-color:#FAF8F6;font-family:'Inter','Segoe UI',Arial,sans-serif;color:#1C1917;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:520px;margin:0 auto;background:#FFFFFF;border:1px solid #E8E2DF;border-radius:12px;overflow:hidden;">
    <tr>
      <td style="background-color:#800000;color:#FFFFFF;padding:22px 24px;">
        <h1 style="margin:0;font-size:19px;font-weight:700;letter-spacing:-0.01em;">PUPili Foods</h1>
        <p style="margin:4px 0 0;font-size:13px;color:#F5D6D6;">${safeRole} Account &middot; Password Reset Verification</p>
      </td>
    </tr>
    <tr>
      <td style="padding:28px 24px;">
        <p style="margin:0 0 14px;font-size:15px;">Hello <strong>${safeName}</strong>,</p>
        <p style="margin:0 0 18px;font-size:14px;line-height:1.6;color:#44403C;">
          We received a request to reset the password for your <strong>${safeRole}</strong> account on PUPili Foods.
          Use the six-digit verification code below to complete your request:
        </p>
        <div style="margin:24px 0;padding:18px;background-color:#FAF8F6;border:1px solid #E8E2DF;border-radius:10px;text-align:center;">
          <span style="font-size:30px;font-weight:700;letter-spacing:10px;color:#800000;font-family:Consolas,monospace;">${safeCode}</span>
        </div>
        <p style="margin:0 0 14px;font-size:13px;color:#57534E;">
          <strong>Expires in ${expiryMinutes} minutes:</strong> This code is valid for a single use only.
        </p>
        <p style="margin:0;font-size:13px;color:#78716C;line-height:1.5;">
          If you did not request a password reset, you can safely ignore this email. Your account remains secure.
        </p>
      </td>
    </tr>
    <tr>
      <td style="background-color:#F5F2EF;padding:14px 24px;text-align:center;font-size:12px;color:#78716C;">
        Sent from an unmonitored no-reply address (${escapeHtml(fromEmail)}).
      </td>
    </tr>
  </table>
</body>
</html>`;

  try {
    await transporter.sendMail({
      from: `"${fromName}" <${fromEmail}>`,
      to: recipientEmail,
      subject: 'Password Reset Verification Code - PUPili Foods',
      html: htmlBody
    });
    return { ok: true, error: null };
  } catch (err) {
    console.error('SMTP error:', err);
    return {
      ok: false,
      error: 'Unable to send verification email. Please verify your SMTP configuration and certificate settings.'
    };
  }
}

module.exports = { sendPasswordResetVerificationEmail };