import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { QRCodeSVG } from "qrcode.react";
import { toast } from "sonner";
import { CheckCircle2, Clock, Loader2, Package } from "lucide-react";

type Order = any;
const STATUS = ["pending", "preparing", "ready", "picked"] as const;
const labels: Record<string, string> = { pending:"Placed", preparing:"Preparing", ready:"Ready for pickup", picked:"Picked up", cancelled:"Cancelled" };

const OrderDetail = () => {
  const { id } = useParams<{ id: string }>();
  const [order, setOrder] = useState<Order | null>(null);
  const [items, setItems] = useState<any[]>([]);
  const [eta, setEta] = useState<number>(0);

  useEffect(() => {
    if (!id) return;
    const load = async () => {
      const { data: o } = await supabase.from("orders").select("*").eq("id", id).maybeSingle();
      const { data: oi } = await supabase.from("order_items").select("*").eq("order_id", id);
      setOrder(o); setItems(oi ?? []);
    };
    load();
    const ch = supabase.channel(`order-${id}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "orders", filter: `id=eq.${id}` }, () => load())
      .subscribe();
    return () => { supabase.removeChannel(ch); };
  }, [id]);

  // Order Ready Predictor
  useEffect(() => {
    if (!order || order.status === "ready" || order.status === "picked") return;
    supabase.from("orders").select("id", { count: "exact", head: true }).in("status", ["pending","preparing"]).lt("created_at", order.created_at).then(({ count }) => {
      const pending = count ?? 0;
      const avg = 6; // avg prep minutes
      setEta(pending * avg + 5);
    });
  }, [order]);

  if (!order) return <div className="p-6 text-center text-muted-foreground">Loading…</div>;

  const placedAt = new Date(order.created_at).getTime();
  const cancelOpen = Date.now() - placedAt < 10 * 60 * 1000 && !order.locked && order.status !== "picked" && order.status !== "cancelled";
  const stepIdx = STATUS.indexOf(order.status);

  const cancel = async () => {
    const { error } = await supabase.from("orders").update({ status: "cancelled", locked: true }).eq("id", order.id);
    if (error) return toast.error(error.message);
    toast.success("Order cancelled");
  };

  return (
    <div className="max-w-xl mx-auto px-4 py-4 space-y-4">
      <Card className="p-4 shadow-card text-center">
        {order.status === "picked" ? <CheckCircle2 className="w-12 h-12 text-crowd-low mx-auto mb-2" /> : <Package className="w-12 h-12 text-primary mx-auto mb-2" />}
        <h1 className="text-xl font-bold">Order #{order.id.slice(0,8).toUpperCase()}</h1>
        <Badge className="mt-2 gradient-warm text-white border-0">{labels[order.status]}</Badge>
        {order.status !== "picked" && order.status !== "cancelled" && eta > 0 && (
          <p className="text-sm text-muted-foreground mt-2 flex items-center justify-center gap-1">
            <Clock className="w-3 h-3" /> Estimated ready in ~{eta} min
          </p>
        )}
      </Card>

      {/* Status timeline */}
      {order.status !== "cancelled" && (
        <Card className="p-4 shadow-card">
          <div className="flex items-center justify-between">
            {STATUS.map((s, idx) => (
              <div key={s} className="flex-1 flex flex-col items-center">
                <div className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold ${idx <= stepIdx ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground"}`}>
                  {idx <= stepIdx ? "✓" : idx + 1}
                </div>
                <span className="text-[10px] mt-1 text-center capitalize">{s}</span>
                {idx < STATUS.length - 1 && <div className={`h-0.5 w-full ${idx < stepIdx ? "bg-primary" : "bg-muted"}`} style={{ position:"relative", top:"-15px", zIndex:-1 }} />}
              </div>
            ))}
          </div>
        </Card>
      )}

      {/* QR */}
      {order.status !== "cancelled" && order.status !== "picked" && (
        <Card className="p-6 shadow-card text-center">
          <div className="font-semibold mb-3">Show this QR at pickup</div>
          <div className="inline-block bg-white p-4 rounded-xl">
            <QRCodeSVG value={order.qr_code || order.id} size={180} />
          </div>
          <div className="text-xs text-muted-foreground mt-3 font-mono">{(order.qr_code || order.id).slice(0,8).toUpperCase()}</div>
        </Card>
      )}

      {/* Items */}
      <Card className="p-4 shadow-card">
        <div className="font-semibold mb-2">Items</div>
        <div className="divide-y">
          {items.map(i => (
            <div key={i.id} className="py-2 flex justify-between text-sm">
              <span>{i.quantity} × {i.name}</span>
              <span>₹{(Number(i.unit_price) * i.quantity).toFixed(2)}</span>
            </div>
          ))}
        </div>
        {Number(order.discount) > 0 && (
          <div className="flex justify-between text-sm pt-2 mt-2 border-t text-coupon font-semibold">
            <span>🎟 Coupon</span><span>−₹{Number(order.discount).toFixed(2)}</span>
          </div>
        )}
        <div className="flex justify-between font-bold pt-2 mt-2 border-t"><span>Total paid</span><span>₹{Number(order.total).toFixed(2)}</span></div>
        <div className="text-xs text-muted-foreground mt-2 capitalize">Payment: {order.payment_method} {order.eco_mode && "• 🌿 Eco mode"}</div>
        <div className="text-xs text-muted-foreground">Pickup: {new Date(order.pickup_time).toLocaleString()}</div>
      </Card>

      {cancelOpen && (
        <Button variant="outline" className="w-full border-action-red text-action-red hover:bg-action-red hover:text-action-red-foreground" onClick={cancel}>
          Cancel order (within 10 min)
        </Button>
      )}

      <Button asChild variant="ghost" className="w-full"><Link to="/">Back to menu</Link></Button>
    </div>
  );
};

export default OrderDetail;
