import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

const labels: Record<string,string> = { pending:"Placed", preparing:"Preparing", ready:"Ready", picked:"Picked", cancelled:"Cancelled" };
const colors: Record<string,string> = {
  pending: "bg-secondary text-secondary-foreground",
  preparing: "bg-primary text-primary-foreground",
  ready: "bg-crowd-low text-white",
  picked: "bg-muted text-muted-foreground",
  cancelled: "bg-action-red text-action-red-foreground",
};

const Orders = () => {
  const { user } = useAuth();
  const [orders, setOrders] = useState<any[]>([]);

  useEffect(() => {
    if (!user) return;
    const load = () => supabase.from("orders").select("*").eq("user_id", user.id).order("created_at", { ascending: false }).then(({ data }) => setOrders(data ?? []));
    load();
    const ch = supabase.channel("my-orders").on("postgres_changes", { event: "*", schema: "public", table: "orders", filter: `user_id=eq.${user.id}` }, load).subscribe();
    return () => { supabase.removeChannel(ch); };
  }, [user]);

  return (
    <div className="max-w-2xl mx-auto px-4 py-4 space-y-3">
      <h1 className="text-2xl font-bold">Your Orders</h1>
      {orders.length === 0 && <p className="text-muted-foreground text-sm">No orders yet.</p>}
      {orders.map(o => (
        <Link key={o.id} to={`/order/${o.id}`}>
          <Card className="p-4 shadow-card hover:shadow-pop transition flex items-center justify-between">
            <div>
              <div className="font-semibold">#{o.id.slice(0,8).toUpperCase()}</div>
              <div className="text-xs text-muted-foreground">{new Date(o.created_at).toLocaleString()}</div>
              <div className="text-sm font-medium mt-1">₹{Number(o.total).toFixed(2)}</div>
            </div>
            <Badge className={colors[o.status]}>{labels[o.status]}</Badge>
          </Card>
        </Link>
      ))}
    </div>
  );
};

export default Orders;
