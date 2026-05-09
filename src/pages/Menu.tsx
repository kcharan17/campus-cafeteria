import { useEffect, useMemo, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useCart } from "@/contexts/CartContext";
import { useCrowd, crowdMeta } from "@/hooks/useCrowd";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Plus, Search, Sparkles, Repeat } from "lucide-react";
import { Link } from "react-router-dom";

type Item = { id: string; name: string; category: string; price: number; image_url: string | null; available: boolean };

const Menu = () => {
  const [items, setItems] = useState<Item[]>([]);
  const [q, setQ] = useState("");
  const [cat, setCat] = useState<string>("All");
  const [recommended, setRecommended] = useState<string[]>([]);
  const [lastOrderItems, setLastOrderItems] = useState<{id:string;name:string;price:number;image_url:string|null;qty:number}[]>([]);
  const { add, items: cartItems } = useCart();
  const { crowd, max } = useCrowd();
  const meta = crowdMeta(crowd);

  useEffect(() => {
    supabase.from("menu_items").select("*").order("category").order("name").then(({ data }) => {
      if (data) setItems(data as Item[]);
    });
    const ch = supabase.channel("menu").on("postgres_changes", { event: "*", schema: "public", table: "menu_items" }, () => {
      supabase.from("menu_items").select("*").order("category").order("name").then(({ data }) => data && setItems(data as Item[]));
    }).subscribe();

    // Last order for one-tap reorder + simple recommendations
    supabase.auth.getUser().then(async ({ data: { user } }) => {
      if (!user) return;
      const { data: lastOrder } = await supabase
        .from("orders").select("id").eq("user_id", user.id).order("created_at", { ascending: false }).limit(1).maybeSingle();
      if (lastOrder) {
        const { data: oi } = await supabase
          .from("order_items").select("menu_item_id, name, unit_price, quantity, menu_items(image_url)").eq("order_id", lastOrder.id);
        if (oi) setLastOrderItems(oi.map((r: any) => ({
          id: r.menu_item_id, name: r.name, price: Number(r.unit_price),
          image_url: r.menu_items?.image_url ?? null, qty: r.quantity,
        })));
      }
      // Recommendations: 3 most-ordered items by this user, fallback to cheap top picks
      const { data: hist } = await supabase
        .from("order_items").select("menu_item_id, quantity, orders!inner(user_id)").eq("orders.user_id", user.id);
      if (hist?.length) {
        const counts: Record<string, number> = {};
        hist.forEach((r: any) => { counts[r.menu_item_id] = (counts[r.menu_item_id] ?? 0) + r.quantity; });
        setRecommended(Object.entries(counts).sort((a,b)=>b[1]-a[1]).slice(0,3).map(([id])=>id));
      }
    });

    return () => { supabase.removeChannel(ch); };
  }, []);

  const cats = useMemo(() => ["All", ...Array.from(new Set(items.map(i => i.category)))], [items]);
  const filtered = items.filter(i =>
    (cat === "All" || i.category === cat) &&
    (q === "" || i.name.toLowerCase().includes(q.toLowerCase()))
  );
  const recs = items.filter(i => recommended.includes(i.id) && i.available);

  const handleAdd = (i: Item) => {
    if (crowd === "high") return;
    add({ id: i.id, name: i.name, price: Number(i.price), image_url: i.image_url }, max);
  };

  const reorder = () => {
    if (!lastOrderItems.length) return;
    lastOrderItems.forEach(it => {
      for (let n = 0; n < it.qty; n++) add({ id: it.id, name: it.name, price: it.price, image_url: it.image_url }, max);
    });
  };

  return (
    <div className="max-w-6xl mx-auto px-4 py-4 pb-32 sm:pb-6">
      {/* Crowd banner */}
      <div className="rounded-2xl p-4 mb-4 shadow-card bg-card flex items-center justify-between">
        <div className="flex items-center gap-3">
          <span className={`inline-block w-3 h-3 rounded-full ${meta.color}`} />
          <div>
            <div className="font-semibold text-sm">{meta.label}</div>
            <div className="text-xs text-muted-foreground">{meta.text}</div>
          </div>
        </div>
        {lastOrderItems.length > 0 && (
          <Button size="sm" variant="outline" onClick={reorder} disabled={crowd === "high"}>
            <Repeat className="w-4 h-4 mr-1" /> Reorder last
          </Button>
        )}
      </div>

      {/* Search */}
      <div className="relative mb-3">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
        <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search dishes…" className="pl-9 h-11 rounded-xl" />
      </div>

      {/* Categories */}
      <div className="flex gap-2 overflow-x-auto scrollbar-hide pb-2 mb-3 -mx-4 px-4">
        {cats.map(c => (
          <button key={c} onClick={() => setCat(c)}
            className={`px-4 py-2 rounded-full text-sm font-medium whitespace-nowrap transition ${
              cat === c ? "bg-primary text-primary-foreground shadow-pop" : "bg-muted text-foreground hover:bg-muted/70"
            }`}>{c}</button>
        ))}
      </div>

      {/* Recommendations */}
      {recs.length > 0 && cat === "All" && q === "" && (
        <div className="mb-5">
          <div className="flex items-center gap-2 mb-2">
            <Sparkles className="w-4 h-4 text-secondary" />
            <h3 className="font-semibold text-sm">Recommended for you</h3>
          </div>
          <div className="flex gap-3 overflow-x-auto scrollbar-hide -mx-4 px-4 pb-1">
            {recs.map(i => (
              <Card key={i.id} className="min-w-[180px] overflow-hidden shadow-card">
                {i.image_url && <div className="h-24 bg-muted" style={{ backgroundImage: `url(${i.image_url})`, backgroundSize:'cover', backgroundPosition:'center' }} />}
                <div className="p-3">
                  <div className="font-medium text-sm truncate">{i.name}</div>
                  <div className="flex items-center justify-between mt-2">
                    <span className="font-bold">₹{i.price}</span>
                    <Button size="sm" className="h-8" onClick={() => handleAdd(i)} disabled={crowd === "high"}><Plus className="w-3 h-3" /></Button>
                  </div>
                </div>
              </Card>
            ))}
          </div>
        </div>
      )}

      {/* Grid */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3">
        {filtered.map(i => {
          const inCart = cartItems.find(c => c.id === i.id)?.qty ?? 0;
          return (
            <Card key={i.id} className={`overflow-hidden shadow-card transition ${!i.available ? "grayscale-soft" : "hover:shadow-pop"}`}>
              {i.image_url && (
                <div className="h-28 bg-muted relative" style={{ backgroundImage: `url(${i.image_url})`, backgroundSize:'cover', backgroundPosition:'center' }}>
                  {!i.available && <Badge className="absolute top-2 left-2 bg-foreground text-background">Unavailable</Badge>}
                </div>
              )}
              <div className="p-3">
                <div className="font-medium text-sm leading-tight line-clamp-2 min-h-[2.5rem]">{i.name}</div>
                <div className="text-xs text-muted-foreground mt-0.5">{i.category}</div>
                <div className="flex items-center justify-between mt-2">
                  <span className="font-bold text-base">₹{i.price}</span>
                  <Button size="sm" disabled={!i.available || crowd === "high"} onClick={() => handleAdd(i)} className="h-8 gap-1">
                    <Plus className="w-3 h-3" /> {inCart > 0 ? inCart : "Add"}
                  </Button>
                </div>
              </div>
            </Card>
          );
        })}
      </div>

      {/* Floating cart bar (mobile) */}
      {cartItems.length > 0 && (
        <Link to="/cart" className="fixed bottom-4 left-4 right-4 sm:hidden">
          <div className="gradient-warm text-white rounded-2xl shadow-pop px-4 py-3 flex items-center justify-between font-semibold">
            <span>{cartItems.reduce((s,i)=>s+i.qty,0)} items</span>
            <span>View cart →</span>
          </div>
        </Link>
      )}
    </div>
  );
};

export default Menu;
