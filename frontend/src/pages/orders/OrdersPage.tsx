import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Package } from 'lucide-react';
import { Seo } from '@/components/common/Seo';
import { useOrders } from '@/hooks/useOrders';
import { useCart } from '@/hooks/useCart';
import { EmptyState } from '@/components/ui/EmptyState';
import { Skeleton } from '@/components/ui/Skeleton';
import { OrderCard } from '@/components/orders/OrderCard';
import { ReturnRequestModal } from '@/components/orders/ReturnRequestModal';
import { ExchangeRequestModal } from '@/components/orders/ExchangeRequestModal';
import type { Order, OrderItem } from '@/types';

export function OrdersPage() {
  const navigate = useNavigate();
  const { data: orders, isLoading } = useOrders();
  const { addItem } = useCart();

  const [returnTarget, setReturnTarget] = useState<{ order: Order; item: OrderItem } | null>(null);
  const [exchangeTarget, setExchangeTarget] = useState<{ order: Order; item: OrderItem } | null>(null);

  const visibleOrders = useMemo(() => {
    return [...(orders ?? [])].sort((a, b) => new Date(b.placed_at).getTime() - new Date(a.placed_at).getTime());
  }, [orders]);

  const handleBuyAgain = async (order: Order) => {
    for (const item of order.items) {
      await addItem({ productId: item.product_id, variantId: item.variant_id, quantity: item.quantity });
    }
    navigate('/cart');
  };

  return (
    <div className="container-app py-8">
      <Seo title="My Orders" />
      <h1 className="mb-4 hidden text-2xl font-bold md:block">My Orders</h1>

      {isLoading && (
        <div className="space-y-3">
          <Skeleton className="h-32 w-full" />
          <Skeleton className="h-32 w-full" />
        </div>
      )}

      {!isLoading && visibleOrders.length === 0 && (
        <EmptyState
          icon={Package}
          title="No orders yet"
          description="When you place an order, it will show up here."
          actionLabel="Start Shopping"
          actionHref="/"
        />
      )}
      <div className="space-y-3">
        {visibleOrders.map((order) => (
          <OrderCard
            key={order.id}
            order={order}
            onBuyAgain={handleBuyAgain}
            onRequestReturn={(o, item) => setReturnTarget({ order: o, item })}
            onRequestExchange={(o, item) => setExchangeTarget({ order: o, item })}
          />
        ))}
      </div>

      {returnTarget && (
        <ReturnRequestModal
          isOpen={Boolean(returnTarget)}
          onClose={() => setReturnTarget(null)}
          order={returnTarget.order}
          item={returnTarget.item}
        />
      )}
      {exchangeTarget && (
        <ExchangeRequestModal
          isOpen={Boolean(exchangeTarget)}
          onClose={() => setExchangeTarget(null)}
          order={exchangeTarget.order}
          item={exchangeTarget.item}
        />
      )}
    </div>
  );
}
