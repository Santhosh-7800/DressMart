import { useState } from 'react';
import { Link } from 'react-router-dom';
import { collection, doc, getDocs, writeBatch } from 'firebase/firestore';
import { AlertTriangle, CheckCircle2 } from 'lucide-react';
import { Seo } from '@/components/common/Seo';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { db } from '@/lib/firebase';
import { calculateDiscount } from '@/lib/utils';

interface ResultState {
  updatedCount: number;
  testProduct: { id: string; name: string; sku: string };
}

/**
 * One-off test-data tool, not a permanent feature — sets every product's price into a believable
 * ₹100–₹500 range (with a matching MRP so the discount badge stays sane) and forces exactly ONE
 * random product down to ₹1, for cheaply exercising the real checkout/payment flow end-to-end.
 * Touches only price/mrp/discount_percent/updated_at — never name, SKU, images, variants, or stock.
 * Safe to delete this page + its route once you're done testing.
 */
export function AdminRandomizePricesPage() {
  const [isConfirming, setIsConfirming] = useState(false);
  const [isRunning, setIsRunning] = useState(false);
  const [result, setResult] = useState<ResultState | null>(null);
  const [error, setError] = useState<string | null>(null);

  const runUpdate = async () => {
    setIsRunning(true);
    setError(null);
    try {
      const snap = await getDocs(collection(db, 'products'));
      const docs = snap.docs;
      if (docs.length === 0) throw new Error('No products found.');

      const testIndex = Math.floor(Math.random() * docs.length);
      const batch = writeBatch(db);
      const nowIso = new Date().toISOString();

      docs.forEach((docSnap, index) => {
        const ref = doc(db, 'products', docSnap.id);
        if (index === testIndex) {
          batch.update(ref, { price: 1, mrp: 1, discount_percent: 0, updated_at: nowIso });
          return;
        }
        const price = Math.floor(Math.random() * (500 - 100 + 1)) + 100;
        const markupPercent = Math.floor(Math.random() * (25 - 10 + 1)) + 10;
        const mrp = Math.round(price * (1 + markupPercent / 100));
        batch.update(ref, { price, mrp, discount_percent: calculateDiscount(mrp, price), updated_at: nowIso });
      });

      await batch.commit();

      const testDoc = docs[testIndex].data();
      setResult({
        updatedCount: docs.length,
        testProduct: { id: docs[testIndex].id, name: testDoc.name as string, sku: testDoc.sku as string },
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong. Please try again.');
    } finally {
      setIsRunning(false);
      setIsConfirming(false);
    }
  };

  return (
    <div className="mx-auto max-w-xl space-y-4 p-4 sm:p-6">
      <Seo title="Randomize Prices (Test Data)" />
      <Card className="space-y-4 p-6">
        <div className="flex items-start gap-3">
          <AlertTriangle className="mt-0.5 shrink-0 text-amber-500" size={24} />
          <div>
            <h1 className="text-lg font-bold text-acc-text dark:text-white">Randomize Prices — Test Data Only</h1>
            <p className="mt-1 text-sm text-acc-text-secondary">
              Sets every product's price to a random value between ₹100–₹500 (with a matching MRP), then picks ONE random
              product and sets its price to ₹1 for cheap payment-flow testing. This overwrites the real price/MRP on every
              product in the live catalog — nothing else (name, images, stock, SKU) is touched. This cannot be undone
              automatically.
            </p>
          </div>
        </div>

        {!result && (
          <>
            {!isConfirming ? (
              <Button variant="danger" onClick={() => setIsConfirming(true)} disabled={isRunning}>
                Randomize All Prices
              </Button>
            ) : (
              <div className="space-y-3 rounded-xl border border-amber-300 bg-amber-50 p-4 dark:border-amber-700 dark:bg-amber-900/20">
                <p className="text-sm font-medium text-amber-800 dark:text-amber-300">
                  Are you sure? This will overwrite the price and MRP on every product right now.
                </p>
                <div className="flex gap-2">
                  <Button variant="danger" isLoading={isRunning} onClick={() => void runUpdate()}>
                    Yes, update all prices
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
          <div className="space-y-3 rounded-xl border border-green-300 bg-green-50 p-4 dark:border-green-700 dark:bg-green-900/20">
            <div className="flex items-center gap-2 text-green-700 dark:text-green-400">
              <CheckCircle2 size={18} />
              <p className="text-sm font-semibold">Updated {result.updatedCount} products.</p>
            </div>
            <p className="text-sm text-acc-text dark:text-white">
              ₹1 test product: <span className="font-semibold">{result.testProduct.name}</span> (SKU: {result.testProduct.sku})
            </p>
            <Link to={`/admin/products/${result.testProduct.id}/edit`} className="text-sm font-medium text-acc-primary hover:underline">
              Open this product in the Admin editor →
            </Link>
          </div>
        )}
      </Card>
    </div>
  );
}
