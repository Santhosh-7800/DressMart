import { HttpsError, onCall } from 'firebase-functions/v2/https';
import { db } from '../lib/admin';
import { runCallable } from '../lib/callableGuard';
import type { Profile, StaffProfile } from '../lib/types';

interface ResetStaffPasswordData {
  staffId: string;
}

/**
 * Admin-only: authorizes a password reset for a staff account and returns their email so
 * the client can trigger the same standard sendPasswordResetEmail flow used everywhere else —
 * this function performs the permission check only, it never sets or sees an actual password.
 */
export const resetStaffPassword = onCall<ResetStaffPasswordData>(async (request) =>
  runCallable("Could not reset this staff member's password. Please try again.", async () => {
    if (!request.auth) {
      throw new HttpsError('unauthenticated', 'You must be signed in.');
    }
    const { staffId } = request.data ?? ({} as ResetStaffPasswordData);
    if (!staffId) {
      throw new HttpsError('invalid-argument', 'staffId is required.');
    }

    const callerSnap = await db.collection('users').doc(request.auth.uid).get();
    const caller = callerSnap.data() as Profile | undefined;
    if (!caller || caller.role !== 'admin') {
      throw new HttpsError('permission-denied', "Only the Admin can reset a staff member's password.");
    }

    const targetSnap = await db.collection('users').doc(staffId).get();
    if (!targetSnap.exists) {
      throw new HttpsError('not-found', 'Staff account not found.');
    }
    const target = targetSnap.data() as Profile;
    if (target.role !== 'staff') {
      throw new HttpsError('failed-precondition', 'This account is not a staff account.');
    }

    // Security audit (2026-09): matches removeStaff.ts's ownership check, added here for the same
    // reason — under today's single-Admin model this can never actually diverge (there's only ever
    // one admin, so "any staff account" and "this admin's staff" are the same set), but this
    // callable would otherwise let ANY admin request a password-reset trigger (which reveals the
    // target's email) for a staff account belonging to a different store the moment this system
    // ever supports more than one admin/seller. Fails closed if the extended staff/{staffId}
    // profile doc is missing, same as removeStaff.ts.
    const staffDocSnap = await db.collection('staff').doc(staffId).get();
    const staffDoc = staffDocSnap.data() as StaffProfile | undefined;
    if (!staffDoc || staffDoc.seller_id !== request.auth.uid) {
      throw new HttpsError('permission-denied', "You can only reset a password for staff you created.");
    }

    return { email: target.email };
  }),
);
