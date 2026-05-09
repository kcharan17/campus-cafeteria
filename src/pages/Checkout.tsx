import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useCart } from "@/contexts/CartContext";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Clock, CreditCard, Wallet } from "lucide-react";
import { toast } from "sonner";

const Checkout = () => {
  const { items, total, discount, ecoMode, clear } = useCart();
  const { user } = useAuth();
  const nav = useNavigate();

  // Default pickup = now + 20 min
  const defaultTime = (() => {
    const d = new Date(Date.now() + 20 * 60 * 1000);
    d.setSeconds(0, 0);
    return d.toISOString().slice(0, 16);
  })();
  const [pickupTime, setPickupTime] = useState(defaultTime);
  const [classroom, setClassroom] = useState("");
  const [method, setMethod] = useState<"online" | "cash">("online");
  const [busy, setBusy] = useState(false);

  if (items.length === 0) { nav("/"); return null; }

  const place = async () => {
    if (!user) return;
    if (new Date(pickupTime).getTime() < Date.now() + 5 * 60 * 1000) {
      toast.error("Pickup must be at least 5 minutes from now");
      return;
    }
    setBusy(true);
    try {
      const { data: order, error } = await supabase
        .from("orders")
        .insert({
          user_id: user.id,
          total,
          discount,
          status: "pending",
          payment_method: method,
          pickup_time: new Date(pickupTime).toISOString(),
          classroom: classroom || null,
          eco_mode: ecoMode,
          qr_code: crypto.randomUUID(),
        })
        .select()
        .single();
      if (error) throw error;

      const { error: oiErr } = await supabase.from("order_items").insert(
        items.map(i => ({
          order_id: order.id, menu_item_id: i.id, name: i.name,
          unit_price: i.price, quantity: i.qty,
        }))
      );
      if (oiErr) throw oiErr;

      await supabase.from("payments").insert({
        order_id: order.id, amount: total, method,
        status: method === "online" ? "success" : "pending",
      });

      clear();
      toast.success("Order placed!");
      nav(`/order/${order.id}`);
    } catch (e: any) {
      toast.error(e.message ?? "Failed to place order");
    } finally { setBusy(false); }
  };

  return (
    <div className="max-w-xl mx-auto px-4 py-4 space-y-4">
      <h1 className="text-2xl font-bold">Schedule & Pay</h1>

      <Card className="p-4 shadow-card border-l-4 border-l-action-red">
        <Label className="flex items-center gap-2 mb-2 font-semibold"><Clock className="w-4 h-4 text-action-red" /> Pickup time</Label>
        <Input type="datetime-local" value={pickupTime} min={defaultTime} onChange={(e) => setPickupTime(e.target.value)} />
        <p className="text-xs text-muted-foreground mt-2">You can cancel or reschedule within 10 minutes of placing the order.</p>
      </Card>

      <Card className="p-4 shadow-card">
        <Label className="font-semibold mb-2 block">Classroom (helps prep timing)</Label>
        <Input value={classroom} onChange={(e) => setClassroom(e.target.value)} placeholder="e.g. CS-302" />
      </Card>

      <Card className="p-4 shadow-card border-l-4 border-l-action-red">
        <Label className="font-semibold mb-3 block">Payment method</Label>
        <RadioGroup value={method} onValueChange={(v) => setMethod(v as any)} className="space-y-2">
          <label className="flex items-center gap-3 p-3 rounded-lg border cursor-pointer hover:bg-muted/50">
            <RadioGroupItem value="online" id="online" />
            <CreditCard className="w-4 h-4" />
            <div className="flex-1">
              <div className="font-medium">Online (QR / UPI)</div>
              <div className="text-xs text-muted-foreground">Mock payment — instant success</div>
            </div>
          </label>
          <label className="flex items-center gap-3 p-3 rounded-lg border cursor-pointer hover:bg-muted/50">
            <RadioGroupItem value="cash" id="cash" />
            <Wallet className="w-4 h-4" />
            <div className="flex-1">
              <div className="font-medium">Cash on pickup</div>
              <div className="text-xs text-muted-foreground">Pay at the counter</div>
            </div>
          </label>
        </RadioGroup>
      </Card>

      <Card className="p-4 shadow-card">
        <div className="flex justify-between font-bold text-lg"><span>Pay</span><span>₹{total.toFixed(2)}</span></div>
      </Card>

      <Button onClick={place} disabled={busy} size="lg"
        className="w-full bg-action-red text-action-red-foreground hover:bg-action-red/90 font-bold">
        {busy ? "Placing…" : `Confirm & Pay ₹${total.toFixed(2)}`}
      </Button>
    </div>
  );
};

export default Checkout;
