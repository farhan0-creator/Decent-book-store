import nodemailer from 'nodemailer';
import { PRIMARY_ADMIN_EMAIL } from './db.ts';

export interface OrderEmailPayload {
  orderNumber: string;
  bookTitle: string;
  quantity: number;
  unitPriceInr: number;
  totalAmountInr: number;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  deliveryAddress: string;
  city: string;
  state: string;
  pincode: string;
  notes?: string;
}

function getSmtpTransporter() {
  const gmailUser = process.env.GMAIL_USER?.trim();
  const gmailAppPass = process.env.GMAIL_APP_PASSWORD?.trim();
  if (gmailUser && gmailAppPass) {
    return {
      from: `"Decent Book Store" <${gmailUser}>`,
      transporter: nodemailer.createTransport({
        service: 'gmail',
        auth: { user: gmailUser, pass: gmailAppPass },
      }),
    };
  }

  const host = process.env.SMTP_HOST?.trim();
  const user = process.env.SMTP_USER?.trim();
  const pass = process.env.SMTP_PASS?.trim();
  const port = Number(process.env.SMTP_PORT || 587);

  if (host && user && pass) {
    return {
      from: `"Decent Book Store" <${user}>`,
      transporter: nodemailer.createTransport({
        host,
        port,
        secure: port === 465,
        auth: { user, pass },
      }),
    };
  }

  return null;
}

export function isServerMailerConfigured(): boolean {
  return Boolean(getSmtpTransporter());
}

export function formatOrderEmailText(order: OrderEmailPayload, recipient: 'admin' | 'customer'): string {
  const header =
    recipient === 'admin'
      ? `New Cash on Delivery (COD) Order Received — ${order.orderNumber}`
      : `Your Decent Book Store Order Confirmation — ${order.orderNumber}`;

  return [
    header,
    '',
    `Order Number: ${order.orderNumber}`,
    `Book Title: ${order.bookTitle}`,
    `Quantity: ${order.quantity}`,
    `Unit Price: Rs. ${order.unitPriceInr}`,
    `Total Payable (Cash on Delivery): Rs. ${order.totalAmountInr}`,
    `Payment Method: Cash on Delivery (COD)`,
    '',
    'Customer & Delivery Details:',
    `Name: ${order.customerName}`,
    `Email / Gmail: ${order.customerEmail}`,
    `Phone: ${order.customerPhone}`,
    `Address: ${order.deliveryAddress}, ${order.city}, ${order.state} - ${order.pincode}`,
    order.notes ? `Notes: ${order.notes}` : '',
    '',
    'Decent Book Store',
    '17-2-893, Milad Rd, Phool Bagh, Parinda, Madannapet Colony, Hyderabad, Telangana 500023',
    'Contact: +91 8688251268',
  ]
    .filter(Boolean)
    .join('\n');
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function formatOrderEmailHtml(order: OrderEmailPayload, recipient: 'admin' | 'customer'): string {
  const headline =
    recipient === 'admin'
      ? `New Cash on Delivery Order — ${escapeHtml(order.orderNumber)}`
      : `Order Confirmed — ${escapeHtml(order.orderNumber)}`;
  const intro =
    recipient === 'admin'
      ? 'A new Cash on Delivery (COD) order has been placed on Decent Book Store.'
      : `Thank you for your order, ${escapeHtml(order.customerName)}. Your Cash on Delivery order has been confirmed and is being prepared for dispatch.`;

  return `
  <div style="font-family: Georgia, serif; background: #F8F6F1; padding: 28px; color: #1A1917;">
    <div style="max-width: 600px; margin: 0 auto; background: #FFFFFF; border: 1px solid #E2DDD3; border-radius: 14px; overflow: hidden;">
      <div style="background: #1F4E46; color: #FFFFFF; padding: 20px 24px;">
        <div style="font-size: 11px; letter-spacing: 0.14em; text-transform: uppercase; opacity: 0.85;">Decent Book Store</div>
        <h1 style="margin: 6px 0 0; font-size: 22px; font-weight: 600;">${headline}</h1>
      </div>
      <div style="padding: 24px; font-family: Arial, sans-serif; font-size: 14px; line-height: 1.6; color: #4A463F;">
        <p style="margin-top: 0;">${intro}</p>
        <div style="background: #F8F6F1; border: 1px solid #E2DDD3; border-radius: 10px; padding: 16px; margin: 18px 0;">
          <p style="margin: 0 0 8px;"><strong>Order Number:</strong> ${escapeHtml(order.orderNumber)}</p>
          <p style="margin: 0 0 8px;"><strong>Book Title:</strong> ${escapeHtml(order.bookTitle)}</p>
          <p style="margin: 0 0 8px;"><strong>Quantity:</strong> ${order.quantity} (Rs. ${order.unitPriceInr} each)</p>
          <p style="margin: 0 0 8px;"><strong>Total Payable (COD):</strong> <strong style="color: #1F4E46;">Rs. ${order.totalAmountInr}</strong></p>
          <p style="margin: 0;"><strong>Payment Method:</strong> Cash on Delivery (COD)</p>
        </div>
        <h2 style="font-size: 14px; color: #1A1917; margin: 18px 0 8px; text-transform: uppercase; letter-spacing: 0.06em;">Shipping Details</h2>
        <p style="margin: 0;">
          <strong>${escapeHtml(order.customerName)}</strong><br />
          Phone: ${escapeHtml(order.customerPhone)}<br />
          Email: ${escapeHtml(order.customerEmail)}<br />
          ${escapeHtml(order.deliveryAddress)}, ${escapeHtml(order.city)}, ${escapeHtml(order.state)} - ${escapeHtml(order.pincode)}
          ${order.notes ? `<br /><em>Notes: ${escapeHtml(order.notes)}</em>` : ''}
        </p>
      </div>
      <div style="background: #EFECE5; padding: 14px 24px; font-family: Arial, sans-serif; font-size: 12px; color: #787268;">
        Decent Book Store · 17-2-893, Milad Rd, Phool Bagh, Parinda, Madannapet Colony, Hyderabad, Telangana 500023 · +91 8688251268
      </div>
    </div>
  </div>`;
}

function encodeRawMimeMessage(to: string, subject: string, body: string): string {
  const safeTo = to.replace(/[\r\n]/g, '');
  const safeSubject = subject.replace(/[\r\n]/g, ' ');
  const mime = [
    `To: ${safeTo}`,
    `Subject: ${safeSubject}`,
    'Content-Type: text/plain; charset="UTF-8"',
    'MIME-Version: 1.0',
    '',
    body,
  ].join('\r\n');

  return Buffer.from(mime, 'utf8')
    .toString('base64')
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');
}

export async function sendViaGmailApiToken(
  gmailAccessToken: string,
  to: string,
  subject: string,
  body: string
): Promise<{ sent: boolean; error?: string }> {
  try {
    const raw = encodeRawMimeMessage(to, subject, body);
    const res = await fetch('https://gmail.googleapis.com/gmail/v1/users/me/messages/send', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${gmailAccessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ raw }),
    });
    if (!res.ok) {
      const errText = await res.text();
      return { sent: false, error: `Gmail API ${res.status}: ${errText.slice(0, 140)}` };
    }
    return { sent: true };
  } catch (err: any) {
    return { sent: false, error: err?.message || 'Gmail API request failed' };
  }
}

export async function dispatchCodOrderEmails(
  order: OrderEmailPayload,
  callerGmailToken?: string
): Promise<{ adminStatus: string; customerStatus: string }> {
  const adminSubject = `New COD Order ${order.orderNumber}: ${order.bookTitle}`;
  const customerSubject = `Order Confirmed (${order.orderNumber}) — Decent Book Store`;
  const adminBody = formatOrderEmailText(order, 'admin');
  const customerBody = formatOrderEmailText(order, 'customer');
  const adminHtml = formatOrderEmailHtml(order, 'admin');
  const customerHtml = formatOrderEmailHtml(order, 'customer');

  const smtp = getSmtpTransporter();
  if (smtp) {
    let adminStatus = 'sent_smtp';
    let customerStatus = 'sent_smtp';

    try {
      await smtp.transporter.sendMail({
        from: smtp.from,
        to: PRIMARY_ADMIN_EMAIL,
        subject: adminSubject,
        text: adminBody,
        html: adminHtml,
      });
    } catch (err) {
      console.error('SMTP admin notification failed:', err);
      adminStatus = 'smtp_failed';
    }

    try {
      await smtp.transporter.sendMail({
        from: smtp.from,
        to: order.customerEmail,
        subject: customerSubject,
        text: customerBody,
        html: customerHtml,
      });
    } catch (err) {
      console.error('SMTP customer confirmation failed:', err);
      customerStatus = 'smtp_failed';
    }

    return { adminStatus, customerStatus };
  }

  if (callerGmailToken) {
    const adminRes = await sendViaGmailApiToken(callerGmailToken, PRIMARY_ADMIN_EMAIL, adminSubject, adminBody);
    const custRes = await sendViaGmailApiToken(callerGmailToken, order.customerEmail, customerSubject, customerBody);
    return {
      adminStatus: adminRes.sent ? 'sent_gmail_api' : 'pending_gmail_dispatch',
      customerStatus: custRes.sent ? 'sent_gmail_api' : 'pending_gmail_dispatch',
    };
  }

  return {
    adminStatus: 'pending_gmail_dispatch',
    customerStatus: 'pending_gmail_dispatch',
  };
}

async function sendSmtpMessage(to: string, subject: string, text: string, html: string): Promise<boolean> {
  const smtp = getSmtpTransporter();
  if (!smtp) return false;
  try {
    await smtp.transporter.sendMail({
      from: smtp.from,
      to: to.replace(/[\r\n]/g, ''),
      subject: subject.replace(/[\r\n]/g, ' '),
      text,
      html,
    });
    return true;
  } catch (err) {
    console.error('SMTP delivery error:', err);
    return false;
  }
}

function wrapEditorialHtml(title: string, bodyHtml: string): string {
  return `
  <div style="font-family: Georgia, serif; background: #F8F6F1; padding: 28px; color: #1A1917;">
    <div style="max-width: 580px; margin: 0 auto; background: #FFFFFF; border: 1px solid #E2DDD3; border-radius: 14px; overflow: hidden;">
      <div style="background: #1F4E46; color: #FFFFFF; padding: 20px 24px;">
        <div style="font-size: 11px; letter-spacing: 0.14em; text-transform: uppercase; opacity: 0.85;">Decent Book Store</div>
        <h1 style="margin: 6px 0 0; font-size: 20px; font-weight: 600;">${escapeHtml(title)}</h1>
      </div>
      <div style="padding: 24px; font-family: Arial, sans-serif; font-size: 14px; line-height: 1.65; color: #4A463F;">
        ${bodyHtml}
      </div>
      <div style="background: #EFECE5; padding: 14px 24px; font-family: Arial, sans-serif; font-size: 12px; color: #787268;">
        Decent Book Store · 17-2-893, Milad Rd, Phool Bagh, Parinda, Madannapet Colony, Hyderabad, Telangana 500023 · +91 8688251268
      </div>
    </div>
  </div>`;
}

export async function sendPasswordResetEmail(email: string, fullName: string, resetUrl: string): Promise<boolean> {
  const safeName = fullName || 'Reader';
  const subject = 'Reset Your Password — Decent Book Store';
  const text = [
    `Hello ${safeName},`,
    '',
    'We received a request to reset your Decent Book Store account password.',
    `Open the secure link below within 30 minutes to choose a new password:`,
    resetUrl,
    '',
    'If you did not request this reset, you can safely ignore this message.',
  ].join('\n');
  const html = wrapEditorialHtml(
    'Password Reset Request',
    `<p style="margin-top:0;">Hello ${escapeHtml(safeName)},</p>
     <p>We received a request to reset the password for your Decent Book Store account. This link remains valid for 30 minutes and can only be used once.</p>
     <p style="margin: 22px 0;">
       <a href="${escapeHtml(resetUrl)}" style="display:inline-block;background:#1F4E46;color:#FFFFFF;text-decoration:none;padding:12px 22px;border-radius:8px;font-weight:600;">Reset Password</a>
     </p>
     <p style="font-size:12px;color:#787268;">Or copy this link into your browser:<br />${escapeHtml(resetUrl)}</p>`
  );
  return sendSmtpMessage(email, subject, text, html);
}

export async function sendWelcomeEmail(fullName: string, email: string): Promise<boolean> {
  const subject = 'Welcome to Decent Book Store';
  const text = `Hello ${fullName},\n\nWelcome to Decent Book Store. Your reader library is ready for saving books, organizing reading lists, and placing Cash on Delivery orders across Hyderabad and India.\n\nWarm regards,\nDecent Book Store`;
  const html = wrapEditorialHtml(
    'Welcome to Decent Book Store',
    `<p style="margin-top:0;">Hello ${escapeHtml(fullName)},</p>
     <p>Thank you for creating your account at Decent Book Store. You can now save editions to your personal library, arrange curated reading lists, and place Cash on Delivery orders seamlessly.</p>`
  );
  return sendSmtpMessage(email, subject, text, html);
}

export async function sendOrderStatusUpdateEmail(
  order: { orderNumber: string; bookTitle: string; customerName: string; customerEmail: string; totalAmountInr: number },
  status: string
): Promise<boolean> {
  const label = status.charAt(0).toUpperCase() + status.slice(1);
  const subject = `Order ${order.orderNumber} is ${label} — Decent Book Store`;
  const text = `Hello ${order.customerName},\n\nYour Cash on Delivery order ${order.orderNumber} for "${order.bookTitle}" (Rs. ${order.totalAmountInr}) has been updated to: ${label}.\n\nDecent Book Store · +91 8688251268`;
  const html = wrapEditorialHtml(
    `Order Update — ${order.orderNumber}`,
    `<p style="margin-top:0;">Hello ${escapeHtml(order.customerName)},</p>
     <p>Your Cash on Delivery order <strong>${escapeHtml(order.orderNumber)}</strong> for <strong>${escapeHtml(order.bookTitle)}</strong> (Rs. ${order.totalAmountInr}) is now <strong>${escapeHtml(label)}</strong>.</p>`
  );
  return sendSmtpMessage(order.customerEmail, subject, text, html);
}

export async function sendNewsletterConfirmationEmail(email: string): Promise<boolean> {
  const subject = 'Subscribed to Reading Dispatches — Decent Book Store';
  const text = `Thank you for subscribing to Decent Book Store editorial reading dispatches and seasonal catalog announcements.`;
  const html = wrapEditorialHtml(
    'Reading Dispatches Confirmed',
    `<p style="margin-top:0;">Thank you for subscribing to Decent Book Store.</p>
     <p>You will receive curated notes on new 10th TG SSC, CBSE, NCERT, NEET, and literary catalog editions.</p>`
  );
  return sendSmtpMessage(email, subject, text, html);
}

export async function sendContactInquiryAlertEmail(inquiry: {
  name: string;
  email: string;
  subject: string;
  message: string;
}): Promise<boolean> {
  const mailSubject = `Contact Inquiry: ${inquiry.subject}`;
  const text = `From: ${inquiry.name} <${inquiry.email}>\nSubject: ${inquiry.subject}\n\n${inquiry.message}`;
  const html = wrapEditorialHtml(
    'New Store Contact Inquiry',
    `<p style="margin-top:0;"><strong>From:</strong> ${escapeHtml(inquiry.name)} (${escapeHtml(inquiry.email)})</p>
     <p><strong>Subject:</strong> ${escapeHtml(inquiry.subject)}</p>
     <div style="background:#F8F6F1;border:1px solid #E2DDD3;border-radius:8px;padding:14px;white-space:pre-wrap;">${escapeHtml(inquiry.message)}</div>`
  );
  return sendSmtpMessage(PRIMARY_ADMIN_EMAIL, mailSubject, text, html);
}
