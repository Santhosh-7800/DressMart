import { onDocumentUpdated } from 'firebase-functions/v2/firestore';
import { emailPass } from '../lib/config';
import { sendEmail } from '../lib/mailer';
import type { Profile } from '../lib/types';

/**
 * Fires whenever `users/{uid}.last_login_at` changes — the client stamps that field on every
 * successful sign-in, across every auth method (email/password, Google popup/redirect); see
 * `touchLastLogin()` in `frontend/src/services/authService.ts`. Sends a "new sign-in" email to the
 * account's own address so the user notices a login they didn't make. Never throws — a failed email
 * must not retry-loop this trigger or surface as an error to the (already-completed) sign-in.
 */
export const onUserLogin = onDocumentUpdated({ document: 'users/{uid}', secrets: [emailPass] }, async (event) => {
  const before = event.data?.before.data() as Profile | undefined;
  const after = event.data?.after.data() as Profile | undefined;
  if (!after?.email || !after.last_login_at) return;
  if (before?.last_login_at === after.last_login_at) return;

  const when = new Date(after.last_login_at).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' });

  try {
    await sendEmail({
      to: after.email,
      subject: 'New sign-in to your DS Looks account',
      html: `
        <p>Hi ${after.full_name || 'there'},</p>
        <p>We noticed a new sign-in to your DS Looks account on <strong>${when}</strong>.</p>
        <p>If this was you, no action is needed.</p>
        <p>If you don't recognize this activity, please reset your password immediately from the DS Looks app.</p>
      `,
    });
  } catch (err) {
    console.error('onUserLogin: failed to send login notification email', err instanceof Error ? err.message : String(err));
  }
});
