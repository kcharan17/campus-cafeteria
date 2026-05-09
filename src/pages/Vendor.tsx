import { useEffect, useRef, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { useCrowd, crowdMeta, type Crowd } from "@/hooks/useCrowd";
import { toast } from "sonner";
import { Pencil, Trash2, Plus, ScanLine, TrendingUp } from "lucide-react";

const STATUS_NEXT: Record<string, string | null> = { pending:"preparing", preparing:"ready", ready:"picked", picked:null, cancelled:null };
const labels: Record<string,string> = { pending:"New", preparing:"Preparing", ready:"Ready", picked:"Picked", cancelled:"Cancelled" };

const Vendor = () => {
  const [orders, setOrders] = useState<any[]>([]);
  const [orderItems, setOrderItems] = useState<Record<string, any[]>>({});
  const [menu, setMenu] = useState<any[]>([]);
  const lastIdRef = useRef<string | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const { crowd } = useCrowd();

  // Beep using WebAudio
  const beep = () => {
    try {
      const ctx = new (window.AudioContext || (window as any).webkitAudioContext)();
      const o = ctx.createOscillator(); const g = ctx.createGain();
      o.connect(g); g.connect(ctx.destination);
      o.frequency.value = 880; g.gain.value = 0.15;
      o.start(); setTimeout(() => { o.stop(); ctx.close(); }, 250);
    } catch {}
  };

  useEffect(() => {
    const load = async () => {
      const { data: o } = await supabase.from("orders").select("*").order("created_at", { ascending: false });
      setOrders(o ?? []);
      if (o && o.length) {
        if (lastIdRef.current && o[0].id !== lastIdRef.current && o[0].status === "pending") {
          beep(); toast.success("🔔 New order received!");
        }
        lastIdRef.current = o[0].id;
      }
      const ids = (o ?? []).map(x => x.id);
      if (ids.length) {
        const { data: oi } = await supabase.from("order_items").select("*").in("order_id", ids);
        const grouped: Record<string, any[]> = {};
        (oi ?? []).forEach(r => { (grouped[r.order_id] = grouped[r.order_id] || []).push(r); });
        setOrderItems(grouped);
      }
    };
    load();
    const ch = supabase.channel("vendor-orders")
      .on("postgres_changes", { event: "*", schema: "public", table: "orders" }, load)
      .on("postgres_changes", { event: "*", schema: "public", table: "order_items" }, load)
      .subscribe();
    supabase.from("menu_items").select("*").order("category").order("name").then(({ data }) => setMenu(data ?? []));
    const mch = supabase.channel("vendor-menu").on("postgres_changes", { event: "*", schema: "public", table: "menu_items" }, () => {
      supabase.from("menu_items").select("*").order("category").order("name").then(({ data }) => setMenu(data ?? []));
    }).subscribe();
    return () => { supabase.removeChannel(ch); supabase.removeChannel(mch); };
  }, []);

  const advance = async (o: any) => {
    const next = STATUS_NEXT[o.status];
    if (!next) return;
    const { error } = await supabase.from("orders").update({ status: next as any, locked: true }).eq("id", o.id);
    if (error) toast.error(error.message); else toast.success(`Order → ${labels[next]}`);
  };

  const setCrowd = async (c: Crowd) => {
    const { error } = await supabase.from("cafeteria_status").update({ crowd: c, updated_at: new Date().toISOString() }).eq("id", 1);
    if (error) toast.error(error.message); else toast.success(`Crowd: ${c}`);
  };

  // Analytics
  const totalOrders = orders.length;
  const counts: Record<string, number> = {};
  Object.values(orderItems).flat().forEach((r: any) => { counts[r.name] = (counts[r.name] ?? 0) + r.quantity; });
  const top = Object.entries(counts).sort((a,b)=>b[1]-a[1]).slice(0,5);
  const hourCounts: Record<number, number> = {};
  orders.forEach(o => { const h = new Date(o.created_at).getHours(); hourCounts[h] = (hourCounts[h] ?? 0) + 1; });
  const peakHour = Object.entries(hourCounts).sort((a,b)=>Number(b[1])-Number(a[1]))[0]?.[0];

  const meta = crowdMeta(crowd);

  return (
    <div className="max-w-6xl mx-auto px-4 py-4">
      <Tabs defaultValue="orders">
        <TabsList>
          <TabsTrigger value="orders">Live Orders</TabsTrigger>
          <TabsTrigger value="menu">Menu</TabsTrigger>
          <TabsTrigger value="scan">QR Scan</TabsTrigger>
          <TabsTrigger value="analytics">Analytics</TabsTrigger>
        </TabsList>

        {/* ORDERS */}
        <TabsContent value="orders" className="space-y-3 mt-4">
          <Card className="p-4 shadow-card flex items-center justify-between flex-wrap gap-3">
            <div className="flex items-center gap-3">
              <span className={`inline-block w-3 h-3 rounded-full ${meta.color}`} />
              <div>
                <div className="font-semibold text-sm">Crowd: {meta.label}</div>
                <div className="text-xs text-muted-foreground">{meta.text}</div>
              </div>
            </div>
            <div className="flex gap-2">
              {(["low","medium","high"] as Crowd[]).map(c => (
                <Button key={c} size="sm" variant={crowd === c ? "default" : "outline"} onClick={() => setCrowd(c)} className="capitalize">{c}</Button>
              ))}
            </div>
          </Card>

          {orders.length === 0 && <p className="text-center text-muted-foreground py-8">No orders yet.</p>}
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {orders.map(o => (
              <Card key={o.id} className="p-4 shadow-card">
                <div className="flex items-center justify-between mb-2">
                  <div className="font-bold">#{o.id.slice(0,8).toUpperCase()}</div>
                  <Badge className={
                    o.status === "pending" ? "bg-secondary text-secondary-foreground" :
                    o.status === "preparing" ? "bg-primary text-primary-foreground" :
                    o.status === "ready" ? "bg-crowd-low text-white" :
                    o.status === "cancelled" ? "bg-action-red text-action-red-foreground" :
                    "bg-muted text-muted-foreground"
                  }>{labels[o.status]}</Badge>
                </div>
                <div className="text-xs text-muted-foreground mb-2">
                  {new Date(o.created_at).toLocaleTimeString()} • Pickup {new Date(o.pickup_time).toLocaleTimeString()}
                  {o.classroom && ` • ${o.classroom}`}
                  {o.eco_mode && " • 🌿"}
                </div>
                <div className="text-sm space-y-0.5 mb-3">
                  {(orderItems[o.id] ?? []).map((i: any) => (
                    <div key={i.id} className="flex justify-between"><span>{i.quantity}× {i.name}</span><span className="text-muted-foreground">₹{(Number(i.unit_price)*i.quantity).toFixed(0)}</span></div>
                  ))}
                </div>
                <div className="flex justify-between items-center font-semibold text-sm pt-2 border-t">
                  <span>₹{Number(o.total).toFixed(2)} • {o.payment_method}</span>
                  {STATUS_NEXT[o.status] && (
                    <Button size="sm" onClick={() => advance(o)} className="gradient-warm text-white border-0">
                      Mark {labels[STATUS_NEXT[o.status]!]}
                    </Button>
                  )}
                </div>
              </Card>
            ))}
          </div>
        </TabsContent>

        {/* MENU CRUD */}
        <TabsContent value="menu" className="space-y-3 mt-4">
          <MenuCrud menu={menu} />
        </TabsContent>

        {/* SCAN */}
        <TabsContent value="scan" className="mt-4">
          <ScanPickup />
        </TabsContent>

        {/* ANALYTICS */}
        <TabsContent value="analytics" className="space-y-3 mt-4">
          <div className="grid sm:grid-cols-3 gap-3">
            <Card className="p-4 shadow-card"><div className="text-xs text-muted-foreground">Total orders</div><div className="text-3xl font-bold mt-1">{totalOrders}</div></Card>
            <Card className="p-4 shadow-card"><div className="text-xs text-muted-foreground">Peak hour</div><div className="text-3xl font-bold mt-1">{peakHour ? `${peakHour}:00` : "—"}</div></Card>
            <Card className="p-4 shadow-card"><div className="text-xs text-muted-foreground">Revenue</div><div className="text-3xl font-bold mt-1">₹{orders.filter(o=>o.status!=="cancelled").reduce((s,o)=>s+Number(o.total),0).toFixed(0)}</div></Card>
          </div>
          <Card className="p-4 shadow-card">
            <div className="font-semibold flex items-center gap-2 mb-3"><TrendingUp className="w-4 h-4" /> Top items</div>
            {top.length === 0 ? <div className="text-sm text-muted-foreground">No data yet</div> :
              <div className="space-y-2">
                {top.map(([name, qty]) => (
                  <div key={name} className="flex items-center gap-2">
                    <div className="text-sm w-32 truncate">{name}</div>
                    <div className="flex-1 bg-muted rounded-full h-2 overflow-hidden"><div className="h-full gradient-warm" style={{ width: `${(qty / top[0][1]) * 100}%` }} /></div>
                    <div className="text-sm font-semibold w-10 text-right">{qty}</div>
                  </div>
                ))}
              </div>
            }
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
};

const MenuCrud = ({ menu }: { menu: any[] }) => {
  const [editing, setEditing] = useState<any | null>(null);
  const [form, setForm] = useState({ name: "", category: "", price: 0, image_url: "" });

  const save = async () => {
    if (!form.name || !form.category || form.price <= 0) return toast.error("Fill all fields");
    if (editing) {
      const { error } = await supabase.from("menu_items").update(form).eq("id", editing.id);
      if (error) return toast.error(error.message);
      toast.success("Updated"); setEditing(null);
    } else {
      const { error } = await supabase.from("menu_items").insert(form);
      if (error) return toast.error(error.message);
      toast.success("Added");
    }
    setForm({ name: "", category: "", price: 0, image_url: "" });
  };

  const toggle = async (i: any) => {
    await supabase.from("menu_items").update({ available: !i.available }).eq("id", i.id);
  };
  const del = async (i: any) => {
    if (!confirm(`Delete ${i.name}?`)) return;
    await supabase.from("menu_items").delete().eq("id", i.id);
    toast.success("Deleted");
  };

  const grouped = menu.reduce((acc: Record<string, any[]>, i) => { (acc[i.category] = acc[i.category] || []).push(i); return acc; }, {});

  return (
    <>
      <Card className="p-4 shadow-card">
        <div className="font-semibold mb-3">{editing ? `Edit: ${editing.name}` : "Add new item"}</div>
        <div className="grid sm:grid-cols-4 gap-2">
          <Input placeholder="Name" value={form.name} onChange={e => setForm({...form, name: e.target.value})} />
          <Input placeholder="Category" value={form.category} onChange={e => setForm({...form, category: e.target.value})} />
          <Input type="number" placeholder="Price" value={form.price || ""} onChange={e => setForm({...form, price: Number(e.target.value)})} />
          <Input placeholder="Image URL" value={form.image_url} onChange={e => setForm({...form, image_url: e.target.value})} />
        </div>
        <div className="flex gap-2 mt-3">
          <Button onClick={save} className="gradient-warm text-white border-0"><Plus className="w-4 h-4 mr-1" />{editing ? "Save" : "Add"}</Button>
          {editing && <Button variant="outline" onClick={() => { setEditing(null); setForm({ name: "", category: "", price: 0, image_url: "" }); }}>Cancel</Button>}
        </div>
      </Card>

      {Object.entries(grouped).map(([cat, list]) => (
        <Card key={cat} className="p-4 shadow-card">
          <div className="font-semibold mb-2">{cat}</div>
          <div className="divide-y">
            {(list as any[]).map(i => (
              <div key={i.id} className={`py-2 flex items-center gap-3 ${!i.available && "opacity-50"}`}>
                {i.image_url && <div className="w-10 h-10 rounded bg-muted shrink-0" style={{ backgroundImage: `url(${i.image_url})`, backgroundSize:'cover' }} />}
                <div className="flex-1"><div className="font-medium text-sm">{i.name}</div><div className="text-xs text-muted-foreground">₹{i.price}</div></div>
                <Label className="flex items-center gap-2 text-xs"><Switch checked={i.available} onCheckedChange={() => toggle(i)} /> Available</Label>
                <Button size="icon" variant="ghost" className="h-8 w-8" onClick={() => { setEditing(i); setForm({ name: i.name, category: i.category, price: Number(i.price), image_url: i.image_url ?? "" }); }}><Pencil className="w-3.5 h-3.5" /></Button>
                <Button size="icon" variant="ghost" className="h-8 w-8 text-action-red" onClick={() => del(i)}><Trash2 className="w-3.5 h-3.5" /></Button>
              </div>
            ))}
          </div>
        </Card>
      ))}
    </>
  );
};

const ScanPickup = () => {
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const submit = async () => {
    if (!code.trim()) return;
    setBusy(true);
    const c = code.trim();
    const { data: byQr } = await supabase.from("orders").select("*").eq("qr_code", c).maybeSingle();
    let order = byQr;
    if (!order) {
      // try by id prefix
      const { data: byId } = await supabase.from("orders").select("*").ilike("id", `${c.toLowerCase()}%`).limit(1);
      order = byId?.[0];
    }
    if (!order) { setBusy(false); return toast.error("Order not found"); }
    if (order.status === "picked") { setBusy(false); return toast.error("Already picked up"); }
    if (order.status !== "ready") { setBusy(false); return toast.error(`Order is ${order.status}, not ready yet`); }
    const { error } = await supabase.from("orders").update({ status: "picked", locked: true }).eq("id", order.id);
    setBusy(false);
    if (error) return toast.error(error.message);
    toast.success(`Order #${order.id.slice(0,8).toUpperCase()} marked picked!`);
    setCode("");
  };
  return (
    <Card className="p-6 shadow-card max-w-md mx-auto text-center">
      <ScanLine className="w-12 h-12 mx-auto mb-3 text-primary" />
      <h2 className="font-bold text-lg mb-2">Mark order as Picked</h2>
      <p className="text-sm text-muted-foreground mb-4">Paste the QR code value or order ID prefix.</p>
      <Input value={code} onChange={e => setCode(e.target.value)} placeholder="QR code or order ID…" className="text-center font-mono" />
      <Button onClick={submit} disabled={busy} className="w-full mt-3 gradient-warm text-white border-0">{busy ? "…" : "Mark Picked"}</Button>
    </Card>
  );
};

export default Vendor;
