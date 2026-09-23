import { useEffect, useState } from 'react';
import { Capacitor } from '@capacitor/core';
import { collection, getDocs, query, where } from 'firebase/firestore';
import { AlertTriangle } from 'lucide-react';
import { Seo } from '@/components/common/Seo';
import { Card } from '@/components/ui/Card';
import { useAuth } from '@/contexts/AuthContext';
import { auth, db } from '@/lib/firebase';
import { env } from '@/lib/env';

interface OrdersCheck {
  count: number;
  orderNumbers: string[];
  error: string | null;
}

const TARGET_ORDER_NUMBER = 'ORD1790146302219';

/**
 * Temporary cross-device diagnostic — NOT a permanent page. Open this same URL while logged into
 * the SAME account on Web and on Android and compare the two: it shows the raw Firebase Auth
 * identity for the current session, plus runs the exact `where('buyer_id', '==', uid)` query
 * orderService.subscribeForBuyer() already uses for "My Orders", right here, so there's no need to
 * trust the Orders page's rendering to know whether the query itself finds anything for this UID.
 * If the UID differs between platforms for what's supposed to be the same account, that alone
 * explains a "0 orders on one device" report — the two sessions are two different Firebase Auth
 * users, not a query/sync bug. Safe to delete this file + its route once the diagnosis is done.
 */
export function DebugMyIdentityPage() {
  const { user } = useAuth();
  const [check, setCheck] = useState<OrdersCheck | null>(null);

  useEffect(() => {
    if (!user) return;
    const platform = Capacitor.isNativePlatform() ? 'android' : 'web';
    const providerIds = auth.currentUser?.providerData.map((p) => p.providerId).join(',') || '(none)';

    getDocs(query(collection(db, 'orders'), where('buyer_id', '==', user.id)))
      .then((snap) => {
        const orderNumbers = snap.docs.map((d) => d.data().order_number as string);
        setCheck({ count: snap.size, orderNumbers, error: null });
        // eslint-disable-next-line no-console -- temporary diagnostic, matches the exact format requested for this investigation.
        console.log('[ORDERS DEBUG]', {
          platform,
          firebaseProject: env.firebase.projectId,
          authUid: auth.currentUser?.uid,
          authEmail: auth.currentUser?.email,
          providerIds,
          orderQueryBuyerId: user.id,
          snapshotSize: snap.size,
          snapshotError: 'none',
          targetOrderFound: orderNumbers.includes(TARGET_ORDER_NUMBER),
        });
      })
      .catch((err) => {
        const message = err instanceof Error ? err.message : String(err);
        setCheck({ count: 0, orderNumbers: [], error: message });
        // eslint-disable-next-line no-console -- temporary diagnostic; a real Firestore error (e.g. permission-denied) must be visible, never swallowed into an empty list.
        console.log('[ORDERS DEBUG]', {
          platform,
          firebaseProject: env.firebase.projectId,
          authUid: auth.currentUser?.uid,
          authEmail: auth.currentUser?.email,
          providerIds,
          orderQueryBuyerId: user.id,
          snapshotSize: 0,
          snapshotError: message,
        });
      });
  }, [user]);

  return (
    <div className="mx-auto max-w-xl space-y-4 p-4 sm:p-6">
      <Seo title="Identity Debug" />
      <Card className="space-y-4 p-6">
        <div className="flex items-start gap-3">
          <AlertTriangle className="mt-0.5 shrink-0 text-amber-500" size={24} />
          <h1 className="text-lg font-bold text-acc-text dark:text-white">Identity Debug (temporary)</h1>
        </div>

        {!user ? (
          <p className="text-sm text-acc-text-secondary">Not signed in on this device.</p>
        ) : (
          <div className="space-y-3 text-sm">
            <Row label="Platform" value={Capacitor.isNativePlatform() ? 'android' : 'web'} />
            <Row label="Firebase Project ID" value={env.firebase.projectId} />
            <Row label="Firebase Auth UID" value={auth.currentUser?.uid ?? '(none)'} mono />
            <Row label="Firebase Auth email" value={auth.currentUser?.email ?? '(none)'} />
            <Row label="Sign-in providers" value={auth.currentUser?.providerData.map((p) => p.providerId).join(', ') || '(none)'} />
            <Row label="users/{uid} doc id" value={user.id} mono />
            <Row label="Profile email" value={user.email} />
            <Row label="Profile full_name" value={user.full_name} />

            <div className="rounded-xl border border-primary-200 p-3 dark:border-primary-700">
              <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-acc-text-secondary">
                orders where buyer_id == this UID
              </p>
              {!check ? (
                <p className="text-acc-text-secondary">Querying…</p>
              ) : check.error ? (
                <p className="text-red-600 dark:text-red-400">Query failed: {check.error}</p>
              ) : (
                <>
                  <p className="font-semibold text-acc-text dark:text-white">{check.count} order(s) found</p>
                  {check.orderNumbers.length > 0 && <p className="mt-1 text-acc-text-secondary">{check.orderNumbers.join(', ')}</p>}
                  <p className="mt-2 text-xs">
                    {TARGET_ORDER_NUMBER}:{' '}
                    <span className={check.orderNumbers.includes(TARGET_ORDER_NUMBER) ? 'font-semibold text-green-600' : 'font-semibold text-red-600'}>
                      {check.orderNumbers.includes(TARGET_ORDER_NUMBER) ? 'FOUND on this account' : 'NOT found on this account'}
                    </span>
                  </p>
                </>
              )}
            </div>
          </div>
        )}
      </Card>
    </div>
  );
}

function Row({ label, value, mono }: { label: string; value: string; mono?: boolean }) {
  return (
    <div className="flex flex-col gap-0.5">
      <span className="text-xs font-semibold uppercase tracking-wide text-acc-text-secondary">{label}</span>
      <span className={mono ? 'break-all font-mono text-acc-text dark:text-white' : 'text-acc-text dark:text-white'}>{value}</span>
    </div>
  );
}
