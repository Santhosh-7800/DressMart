import nodemailer from 'nodemailer';
import { emailHost, emailPass, emailPort, emailUser } from './config';

let transporter: nodemailer.Transporter | null = null;

/** Built lazily (not at module load) since defineString/defineSecret values aren't populated until
 *  the function actually runs — see config.ts. Cached across invocations of the same warm instance. */
function getTransporter(): nodemailer.Transporter {
  if (!transporter) {
    transporter = nodemailer.createTransport({
      host: emailHost.value(),
      port: Number(emailPort.value()),
      secure: Number(emailPort.value()) === 465,
      auth: { user: emailUser.value(), pass: emailPass.value() },
    });
  }
  return transporter;
}

interface SendEmailArgs {
  to: string;
  subject: string;
  html: string;
}

/** Any function that calls this must list `emailPass` in its `secrets` option so the runtime
 *  injects it (same requirement as `razorpayKeySecret`/`geminiApiKey` elsewhere in this codebase). */
export async function sendEmail({ to, subject, html }: SendEmailArgs): Promise<void> {
  await getTransporter().sendMail({
    from: `"DS Looks" <${emailUser.value()}>`,
    to,
    subject,
    html,
  });
}
