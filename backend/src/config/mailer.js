const nodemailer = require('nodemailer');
const env = require('./env');
const logger = require('./logger');

let transporter;

function getTransporter() {
  if (transporter) return transporter;

  if (env.SMTP_HOST && env.SMTP_USER && env.SMTP_PASS) {
    transporter = nodemailer.createTransport({
      host: env.SMTP_HOST,
      port: env.SMTP_PORT,
      secure: env.SMTP_SECURE,
      auth: {
        user: env.SMTP_USER,
        pass: env.SMTP_PASS,
      },
    });
  } else {
    // JSON transport for local development & testing without external SMTP credentials
    transporter = nodemailer.createTransport({
      jsonTransport: true,
    });
  }

  return transporter;
}

async function sendMail({ to, subject, html, text }) {
  const transport = getTransporter();
  const info = await transport.sendMail({
    from: env.EMAIL_FROM,
    to,
    subject,
    html,
    text,
  });

  if (!env.SMTP_HOST) {
    logger.info({ to, subject, messageId: info.messageId }, 'Email dispatched via JSON transport (no SMTP configured)');
  }

  return info;
}

module.exports = {
  getTransporter,
  sendMail,
};
