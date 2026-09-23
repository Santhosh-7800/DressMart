import { useState } from 'react';
import { collection, doc, getDocs, writeBatch } from 'firebase/firestore';
import { AlertTriangle, CheckCircle2 } from 'lucide-react';
import { Seo } from '@/components/common/Seo';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { db } from '@/lib/firebase';
import { useAuth } from '@/contexts/AuthContext';

interface ResultState {
  scanned: number;
  updated: number;
}

const CHUNK_SIZE = 200; // 200 product writes + up to 200 inventory writes per batch, under Firestore's 500-op batch cap.

/**
 * One-off data-repair tool, not a permanent feature. The entire product catalog was seeded under
 * placeholder marketplace seller ids (seed-seller-northfield / seed-seller-urban-threadworks /
 * seed-seller-kids-world / seed-seller-dressmart-marketplace) from before this app collapsed to a
 * single Admin — none of it is actually attributed to any real Admin account's uid. Every stat that
 * filters by seller_id (Total Products, Total Revenue, Today's Orders, …) reads 0 as a result, and
 * any order placed against one of these products inherits that same wrong seller_id (see
 * backend/functions/src/lib/orderPlacement.ts's `bySeller` grouping), so it can never show up for
 * the real Admin either. This re-attributes every mismatched product + its paired inventory doc to
 * whichever Admin account runs this page — both are freely Admin-writable per firestore.rules.
 *
 * Deliberately does NOT touch existing `orders`/`returns`/`exchanges` docs — firestore.rules
 * restricts an order update to status-transition fields only (`isValidOrderTransition` +
 * `affectedKeys().hasOnly([...])`), by design, to stop a client from rewriting order data after the
 * fact. Fixing an already-placed order's seller_id needs the Admin SDK (a deployed Cloud Function
 * or a service-account script), not a client write — so a handful of already-existing orders may
 * still not show up even after this runs. Every order placed AFTER this runs will have the right
 * seller_id from the start, since it comes from the (now-fixed) product.
 */
export function AdminFixCatalogOwnershipPage() {
  const { user } = useAuth();
  const [isConfirming, setIsConfirming] = useState(false);
  const [isRunning, setIsRunning] = useState(false);
  const [result, setResult] = useState<ResultState | null>(null);
  const [error, setError] = useState<string | null>(null);

  const runFix = async () => {
    if (!user) return;
    setIsRunning(true);
    setError(null);
    try {
      const snap = await getDocs(collection(db, 'products'));
      const mismatched = snap.docs.filter((d) => d.data().seller_id !== user.id);
      const nowIso = new Date().toISOString();
      const sellerName = user.store_name || user.full_name;

      for (let i = 0; i < mismatched.length; i += CHUNK_SIZE) {
        const chunk = mismatched.slice(i, i + CHUNK_SIZE);
        const batch = writeBatch(db);
        chunk.forEach((docSnap) => {
          batch.update(doc(db, 'products', docSnap.id), { seller_id: user.id, seller_name: sellerName, updated_at: nowIso });
          batch.update(doc(db, 'inventory', docSnap.id), { seller_id: user.id });
        });
        await batch.commit();
      }

      setResult({ scanned: snap.docs.length, updated: mismatched.length });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong. Please try again.');
    } finally {
      setIsRunning(false);
      setIsConfirming(false);
    }
  };

  return (
    <div className="mx-auto max-w-xl space-y-4 p-4 sm:p-6">
      <Seo title="Fix Catalog Ownership (Data Repair)" />
      <Card className="space-y-4 p-6">
        <div className="flex items-start gap-3">
          <AlertTriangle className="mt-0.5 shrink-0 text-amber-500" size={24} />
          <div>
            <h1 className="text-lg font-bold text-acc-text dark:text-white">Fix Catalog Ownership — Data Repair</h1>
            <p className="mt-1 text-sm text-acc-text-secondary">
              Re-attributes every product (and its inventory record) currently owned by an old placeholder seller id to
              YOUR account ({user?.email}). This is why Total Products/Revenue show 0 and placed orders don't appear on
              your dashboard — the catalog was never actually linked to your admin account. Only <code>seller_id</code>,{' '}
              <code>seller_name</code>, and <code>updated_at</code> are changed — nothing else is touched. Orders already
              placed before this fix will still not show up (that needs a backend fix); every order placed after this
              will.
            </p>
          </div>
        </div>

        {!result && (
          <>
            {!isConfirming ? (
              <Button variant="danger" onClick={() => setIsConfirming(true)} disabled={isRunning || !user}>
                Fix Catalog Ownership
              </Button>
            ) : (
              <div className="space-y-3 rounded-xl border border-amber-300 bg-amber-50 p-4 dark:border-amber-700 dark:bg-amber-900/20">
                <p className="text-sm font-medium text-amber-800 dark:text-amber-300">
                  This will reassign every mismatched product to your account right now. Continue?
                </p>
                <div className="flex gap-2">
                  <Button variant="danger" isLoading={isRunning} onClick={() => void runFix()}>
                    Yes, fix ownership
                  </Button>
                  <Button variant="outline" onClick={() => setIsConfirming(false)} disabled={isRunning}>
                    Cancel
                  </Button>
                </div>
              </div>
            )}
          </>
        )}

        {error && <p className="text-sm text-red-600 dark:text-red-400">{error}</p>}

        {result && (
          <div className="space-y-2 rounded-xl border border-green-300 bg-green-50 p-4 dark:border-green-700 dark:bg-green-900/20">
            <div className="flex items-center gap-2 text-green-700 dark:text-green-400">
              <CheckCircle2 size={18} />
              <p className="text-sm font-semibold">
                Scanned {result.scanned} products, fixed {result.updated}.
              </p>
            </div>
            <p className="text-sm text-acc-text dark:text-white">
              Refresh the Admin Dashboard — Total Products/Revenue should now reflect your real catalog.
            </p>
          </div>
        )}
      </Card>
    </div>
  );
}
