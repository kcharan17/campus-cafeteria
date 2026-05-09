import { useCart } from "@/contexts/CartContext";
import { useCrowd, crowdMeta } from "@/hooks/useCrowd";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { Minus, Plus, Trash2, Leaf } from "lucide-react";
import { Link, useNavigate } from "react-router-dom";

const Cart = () => {
  const { items, setQty, remove, totalQty, subtotal, discount, total, ecoMode, setEcoMode } = useCart();
  const { crowd } = useCrowd();
  const meta = crowdMeta(crowd);
  const nav = useNavigate();

  if (items.length === 0) {
    return (
      <div className="max-w-md mx-auto p-6 text-center mt-12">
        <div className="text-5xl mb-3">🛒</div>
        <h2 className="font-bold text-xl mb-2">Your cart is empty</h2>
        <p className="text-muted-foreground mb-4">Add some delicious items from the menu.</p>
        <Button asChild className="gradient-warm text-white border-0"><Link to="/">Browse menu</Link></Button>
      </div>
    );
  }

  return (
    <div className="max-w-2xl mx-auto px-4 py-4 pb-32">
      <h1 className="text-2xl font-bold mb-3">Your Cart</h1>

      <Card className="divide-y shadow-card">
        {items.map(i => (
          <div key={i.id} className="p-3 flex items-center gap-3">
            {i.image_url && <div className="w-14 h-14 rounded-lg bg-muted shrink-0" style={{ backgroundImage: `url(${i.image_url})`, backgroundSize:'cover' }} />}
            <div className="flex-1 min-w-0">
              <div className="font-medium truncate">{i.name}</div>
              <div className="text-sm text-muted-foreground">₹{i.price} each</div>
            </div>
            <div className="flex items-center gap-2">
              <Button size="icon" variant="outline" className="h-8 w-8" onClick={() => setQty(i.id, i.qty - 1)}><Minus className="w-3 h-3" /></Button>
              <span className="font-bold w-6 text-center">{i.qty}</span>
              <Button size="icon" variant="outline" className="h-8 w-8" onClick={() => setQty(i.id, i.qty + 1)}><Plus className="w-3 h-3" /></Button>
              <Button size="icon" variant="ghost" className="h-8 w-8 text-action-red" onClick={() => remove(i.id)}><Trash2 className="w-4 h-4" /></Button>
            </div>
          </div>
        ))}
      </Card>

      <Card className="p-4 mt-4 shadow-card">
        <Label className="flex items-center justify-between cursor-pointer">
          <span className="flex items-center gap-2"><Leaf className="w-4 h-4 text-crowd-low" /> Eco mode (no plastic / cutlery)</span>
          <Switch checked={ecoMode} onCheckedChange={setEcoMode} />
        </Label>
      </Card>

      <Card className="p-4 mt-4 shadow-card space-y-2">
        <div className="flex justify-between text-sm"><span>Subtotal ({totalQty} items)</span><span>₹{subtotal.toFixed(2)}</span></div>
        {discount > 0 ? (
          <div className="flex justify-between text-sm">
            <span className="text-coupon font-semibold">🎟 Coupon (10+ items, 10% off)</span>
            <span className="text-coupon font-semibold">−₹{discount.toFixed(2)}</span>
          </div>
        ) : (
          <div className="text-xs text-coupon bg-coupon/10 rounded-md p-2">Add {11 - totalQty} more item{11 - totalQty === 1 ? "" : "s"} to unlock 10% off</div>
        )}
        <div className="flex justify-between font-bold text-lg pt-2 border-t"><span>Total</span><span>₹{total.toFixed(2)}</span></div>
      </Card>

      <div className="text-xs text-muted-foreground mt-2">
        Crowd status: <span className="font-semibold">{meta.label}</span> — {meta.text}
      </div>

      <div className="fixed bottom-0 left-0 right-0 bg-background border-t p-3 sm:static sm:p-0 sm:mt-4 sm:bg-transparent sm:border-0">
        <div className="max-w-2xl mx-auto">
          <Button onClick={() => nav("/checkout")} disabled={crowd === "high"} size="lg"
            className="w-full bg-action-red text-action-red-foreground hover:bg-action-red/90 font-bold">
            {crowd === "high" ? "Ordering paused" : `Schedule pickup • ₹${total.toFixed(2)}`}
          </Button>
        </div>
      </div>
    </div>
  );
};

export default Cart;
