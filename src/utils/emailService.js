/**
 * Email Service - Nodemailer SMTP implementation
 * This sends the password-reset OTP via SMTP using backend env variables.
 */

const nodemailer = require('nodemailer');

function getEnv(name, fallback) {
  const value = process.env[name];
  if (value === undefined || value === '') return fallback;
  return value;
}

function requireEnv(name) {
  const value = process.env[name];
  if (!value) {
    throw new Error(`Missing required env var: ${name}`);
  }
  return value;
}

function createTransporter() {
  const smtpHost = requireEnv('SMTP_HOST');
  const smtpPort = parseInt(getEnv('SMTP_PORT', '587'), 10);
  const smtpUser = requireEnv('SMTP_USER');
  const smtpPass = requireEnv('SMTP_PASS');
  const secure = getEnv('SMTP_SECURE', 'false') === 'true';

  return nodemailer.createTransport({
    host: smtpHost,
    port: smtpPort,
    secure,
    auth: {
      user: smtpUser,
      pass: smtpPass,
    },
  });
}

function escapeHtml(input) {
  return String(input)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

/**
 * Send password reset OTP via email
 * @param {string} email - Recipient email address
 * @param {string} otp - Numeric OTP code
 */
const sendPasswordResetEmail = async (email, otp) => {
  try {
    const transporter = createTransporter();
    const from = getEnv('EMAIL_FROM', process.env.SMTP_USER);

    if (!from) {
      throw new Error('Missing EMAIL_FROM (and SMTP_USER fallback is empty)');
    }

    const subject = 'Locatify: Your Password Reset Code';
    const expiresText = getEnv('OTP_EXPIRES_TEXT', '5 minutes');
    const otpSafe = escapeHtml(otp);
    const supportEmail = getEnv('SUPPORT_EMAIL', 'support@locatify.org');

    const text = [
      `Your Locatify password reset code is: ${otp}`,
      ``,
      `This code will expire in ${expiresText}.`,
      `If you didn't request this, you can safely ignore this email.`,
      ``,
      `Support: ${supportEmail}`,
    ].join('\n');

    const html = `
      <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Arial, sans-serif; color: #0f172a;">
        <div style="max-width: 560px; margin: 0 auto; padding: 24px;">
          <div style="height: 4px; width: 100%; border-radius: 999px; background: linear-gradient(90deg, #2f6fed, #22c1ff); margin-bottom: 18px;"></div>
          
          <h2 style="margin: 0 0 10px; font-size: 20px; letter-spacing: -0.2px;">Password Reset</h2>
          <p style="margin: 0 0 16px; color: #64748b; font-size: 14.5px; line-height: 20px;">
            We received a request to reset your Locatify password. Use the code below to continue.
          </p>
          
          <div style="background: #f5f7ff; border: 1px solid #e5e7eb; border-radius: 14px; padding: 16px; margin: 18px 0;">
            <p style="margin: 0 0 8px; font-size: 13px; color: #64748b; font-weight: 600;">Your reset code</p>
            <div style="font-size: 28px; font-weight: 800; letter-spacing: 4px; text-align: center;">${otpSafe}</div>
          </div>
          
          <p style="margin: 0 0 10px; font-size: 13.5px; color: #475569; line-height: 20px;">
            This code expires in <strong>${escapeHtml(expiresText)}</strong>.
          </p>
          <p style="margin: 0 0 24px; font-size: 13.5px; color: #64748b; line-height: 20px;">
            If you did not request a password reset, you can ignore this email.
          </p>
          
          <div style="border-top: 1px solid #e5e7eb; padding-top: 16px; font-size: 12.5px; color: #94a3b8;">
            Need help? Contact <strong>${escapeHtml(supportEmail)}</strong>
          </div>
        </div>
      </div>
    `;

    // Note: do NOT log otp to console in real production.
    const info = await transporter.sendMail({
      from,
      to: email,
      subject,
      text,
      html,
    });

    return { success: true, messageId: info?.messageId ?? null };
  } catch (error) {
    console.error('[Email Service] Error sending password reset email:', error?.message ?? error);
    throw new Error('Failed to send email');
  }
};

module.exports = {
  sendPasswordResetEmail,
};

