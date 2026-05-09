import { useEffect, useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card } from "@/components/ui/card";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { toast } from "sonner";
import { z } from "zod";
import { Utensils } from "lucide-react";

const schema = z.object({
  email: z.string().trim().email().max(255),
  password: z.string().min(6).max(72),
  display_name: z.string().trim().min(1).max(60).optional(),
  classroom: z.string().trim().max(40).optional(),
});

const Auth = () => {
  const nav = useNavigate();
  const { user, role, loading } = useAuth();
  const [busy, setBusy] = useState(false);
  const [tab, setTab] = useState("login");
  const [asVendor, setAsVendor] = useState(false);

  useEffect(() => {
    if (!loading && user) nav(role === "vendor" ? "/vendor" : "/", { replace: true });
  }, [user, role, loading, nav]);

  const handle = async (e: React.FormEvent<HTMLFormElement>, mode: "login" | "signup") => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const parsed = schema.safeParse(Object.fromEntries(fd));
    if (!parsed.success) { toast.error(parsed.error.errors[0].message); return; }
    setBusy(true);
    try {
      if (mode === "signup") {
        const { error } = await supabase.auth.signUp({
          email: parsed.data.email,
          password: parsed.data.password,
          options: {
            emailRedirectTo: `${window.location.origin}/`,
            data: {
              display_name: parsed.data.display_name,
              classroom: parsed.data.classroom,
              role: asVendor ? "vendor" : "student",
            },
          },
        });
        if (error) throw error;
        toast.success("Account created — signing you in…");
      } else {
        const { error } = await supabase.auth.signInWithPassword({
          email: parsed.data.email, password: parsed.data.password,
        });
        if (error) throw error;
      }
    } catch (err: any) {
      toast.error(err.message ?? "Something went wrong");
    } finally { setBusy(false); }
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-4 bg-gradient-to-br from-background via-secondary/20 to-primary/10">
      <Card className="w-full max-w-md p-6 shadow-pop">
        <div className="flex items-center gap-2 mb-6">
          <div className="w-10 h-10 rounded-xl gradient-warm flex items-center justify-center">
            <Utensils className="w-5 h-5 text-white" />
          </div>
          <div>
            <h1 className="font-bold text-xl">Campus Cafeteria</h1>
            <p className="text-xs text-muted-foreground">Pre-order. Pickup with QR. Skip the queue.</p>
          </div>
        </div>

        <Tabs value={tab} onValueChange={setTab}>
          <TabsList className="grid grid-cols-2 w-full">
            <TabsTrigger value="login">Login</TabsTrigger>
            <TabsTrigger value="signup">Sign up</TabsTrigger>
          </TabsList>

          <TabsContent value="login">
            <form onSubmit={(e) => handle(e, "login")} className="space-y-3 mt-4">
              <div><Label>Email</Label><Input name="email" type="email" required autoComplete="email" /></div>
              <div><Label>Password</Label><Input name="password" type="password" required autoComplete="current-password" /></div>
              <Button disabled={busy} className="w-full gradient-warm text-white border-0">{busy ? "…" : "Login"}</Button>
            </form>
          </TabsContent>

          <TabsContent value="signup">
            <form onSubmit={(e) => handle(e, "signup")} className="space-y-3 mt-4">
              <div><Label>Display name</Label><Input name="display_name" required maxLength={60} /></div>
              <div><Label>Email</Label><Input name="email" type="email" required /></div>
              <div><Label>Password</Label><Input name="password" type="password" required minLength={6} /></div>
              {!asVendor && <div><Label>Classroom (optional)</Label><Input name="classroom" placeholder="e.g. CS-302" /></div>}
              <label className="flex items-center gap-2 text-sm">
                <input type="checkbox" checked={asVendor} onChange={(e) => setAsVendor(e.target.checked)} />
                I am a vendor (cafeteria staff)
              </label>
              <Button disabled={busy} className="w-full gradient-warm text-white border-0">{busy ? "…" : "Create account"}</Button>
            </form>
          </TabsContent>
        </Tabs>
      </Card>
    </div>
  );
};

export default Auth;
