import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";

export type Crowd = "low" | "medium" | "high";

export const useCrowd = () => {
  const [crowd, setCrowd] = useState<Crowd>("low");

  useEffect(() => {
    supabase.from("cafeteria_status").select("crowd").eq("id", 1).maybeSingle().then(({ data }) => {
      if (data) setCrowd(data.crowd as Crowd);
    });
    const ch = supabase
      .channel("crowd")
      .on("postgres_changes", { event: "*", schema: "public", table: "cafeteria_status" }, (p: any) => {
        if (p.new?.crowd) setCrowd(p.new.crowd);
      })
      .subscribe();
    return () => { supabase.removeChannel(ch); };
  }, []);

  const max = crowd === "medium" ? 5 : crowd === "high" ? 0 : Infinity;
  return { crowd, max };
};

export const crowdMeta = (c: Crowd) => ({
  low:    { label: "Low crowd", color: "bg-crowd-low",  text: "Order anytime" },
  medium: { label: "Busy",      color: "bg-crowd-med",  text: "Max 5 items per order" },
  high:   { label: "Very busy", color: "bg-crowd-high", text: "Ordering paused" },
}[c]);
