import { redirect } from "next/navigation";
import { getSession, isApprovedSeller } from "@/lib/session";
import type { Order } from "@/lib/orders";
import { OrderList } from "../../orders/order-list";
import { SellTabs } from "../sell-tabs";

export default async function IncomingOrdersPage() {
  const { supabase, user, account } = await getSession();
  if (!user) redirect("/login");
  if (!isApprovedSeller(account)) redirect("/portal/sell");
  const { data } = await supabase.rpc("get_my_orders");
  const orders = ((data ?? []) as Order[]).filter((o) => o.side === "seller");
  const waiting = orders.filter((o) => o.status === "requested").length;
  return (
    <div className="space-y-6">
      <SellTabs active="orders" waiting={waiting} />
      <div>
        <h1 className="text-2xl font-bold">Incoming orders</h1>
        <p className="text-sm text-slate-600">
          Binding requests from verified buyers for your listings. Buyers stay anonymous until you accept.
        </p>
      </div>
      <OrderList orders={orders} side="seller" empty={{ title: "No requests yet", text: "Buyers find your listings under Product listings. Requests appear here." }} />
    </div>
  );
}
