import { HttpsError, onCall } from 'firebase-functions/v2/https';
import { auth, db } from '../lib/admin';
import { runCallable } from '../lib/callableGuard';
import type { Profile, StaffProfile } from '../lib/types';

interface RemoveStaffData {
  staffId: string;
}

/**
 * Admin-only hard delete of a staff account — staff never own products/orders themselves
 * (everything they touch is attributed to the store's own seller_id), so there's no
 * order-history guard or product/inventory cleanup needed here; just the Auth account and the
 * two staff-only profile docs.
 */
export const removeStaff = onCall<RemoveStaffData>(async (request) =>
  runCallable('Could not remove this staff member. Please try again.', async () => {
    if (!request.auth) {
      throw new HttpsError('unauthenticated', 'You must be signed in.');
    }
    const { staffId } = request.data ?? ({} as RemoveStaffData);
    if (!staffId) {
      throw new HttpsError('invalid-argument', 'staffId is required.');
    }

    const callerSnap = await db.collection('users').doc(request.auth.uid).get();
    const caller = callerSnap.data() as Profile | undefined;
    if (!caller || caller.role !== 'admin') {
      throw new HttpsError('permission-denied', 'Only the Admin can remove staff.');
    }

    const targetSnap = await db.collection('users').doc(staffId).get();
    if (!targetSnap.exists) {
      throw new HttpsError('not-found', 'Staff account not found.');
    }
    const target = targetSnap.data() as Profile;
    if (target.role !== 'staff') {
      throw new HttpsError('failed-precondition', 'This account is not a staff account.');
    }

    // Fails closed (missing doc == not yours), not open — this only holds a single Admin today
    // (a missing staff/{staffId} doc would previously let ownership silently go unchecked), but
    // should the store model ever grow multiple admins, a deleted/missing extended-profile doc
    // must never fall back to "assume authorized."
    const staffDocSnap = await db.collection('staff').doc(staffId).get();
    const staffDoc = staffDocSnap.data() as StaffProfile | undefined;
    if (!staffDoc || staffDoc.seller_id !== request.auth.uid) {
      throw new HttpsError('permission-denied', 'You can only remove staff you created.');
    }

    await auth.deleteUser(staffId);
    await db.collection('staff_permissions').doc(staffId).delete();
    await db.collection('staff').doc(staffId).delete();
    await db.collection('users').doc(staffId).delete();

    return { success: true };
  }),
);
