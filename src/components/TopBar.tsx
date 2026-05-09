import { Link, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { useCart } from "@/contexts/CartContext";
import { ShoppingCart, LogOut, Utensils, ClipboardList, LayoutDashboard } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";

export const TopBar = () => {
  const { user, role, signOut } = useAuth();
  const { totalQty } = useCart();
  const nav = useNavigate();
  const loc = useLocation();

  return (
    <header className="sticky top-0 z-40 bg-teal border-b border-teal/20 shadow-sm">
      <div className="max-w-6xl mx-auto px-4 h-14 flex items-center justify-between">
        <Link to={role === "vendor" ? "/vendor" : "/"} className="flex items-center gap-2 font-bold text-teal text-lg">
          <Utensils className="w-5 h-5" />
          <span className="hidden sm:inline">Campus Cafeteria</span>
          <span className="sm:hidden">Cafeteria</span>
        </Link>
        {user && (
          <nav className="flex items-center gap-1 sm:gap-2 text-teal">
            {role === "student" && (
              <>
                <Button asChild variant="ghost" size="sm" className="text-teal hover:bg-black/10">
                  <Link to="/orders"><ClipboardList className="w-4 h-4 sm:mr-1" /><span className="hidden sm:inline">Orders</span></Link>
                </Button>
                <Button asChild variant="ghost" size="sm" className="text-teal hover:bg-black/10 relative">
                  <Link to="/cart">
                    <ShoppingCart className="w-4 h-4 sm:mr-1" />
                    <span className="hidden sm:inline">Cart</span>
                    {totalQty > 0 && (
                      <Badge className="absolute -top-1 -right-1 h-5 min-w-5 px-1 bg-primary text-primary-foreground">{totalQty}</Badge>
                    )}
                  </Link>
                </Button>
              </>
            )}
            {role === "vendor" && (
              <Button asChild variant="ghost" size="sm" className="text-teal hover:bg-black/10">
                <Link to="/vendor"><LayoutDashboard className="w-4 h-4 sm:mr-1" /><span className="hidden sm:inline">Dashboard</span></Link>
              </Button>
            )}
            <Button variant="ghost" size="sm" className="text-teal hover:bg-black/10" onClick={async () => { await signOut(); nav("/auth"); }}>
              <LogOut className="w-4 h-4" />
            </Button>
          </nav>
        )}
      </div>
    </header>
  );
};
