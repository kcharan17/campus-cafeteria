import { createContext, useContext, useState, ReactNode, useEffect } from "react";
import { toast } from "sonner";

export type CartItem = {
  id: string;
  name: string;
  price: number;
  image_url: string | null;
  qty: number;
};

type Ctx = {
  items: CartItem[];
  add: (item: Omit<CartItem, "qty">, max?: number) => void;
  remove: (id: string) => void;
  setQty: (id: string, qty: number) => void;
  clear: () => void;
  totalQty: number;
  subtotal: number;
  discount: number;
  total: number;
  ecoMode: boolean;
  setEcoMode: (b: boolean) => void;
};
const CartCtx = createContext<Ctx>({} as Ctx);

export const CartProvider = ({ children }: { children: ReactNode }) => {
  const [items, setItems] = useState<CartItem[]>(() => {
    try { return JSON.parse(localStorage.getItem("cart") || "[]"); } catch { return []; }
  });
  const [ecoMode, setEcoMode] = useState(false);

  useEffect(() => {
    localStorage.setItem("cart", JSON.stringify(items));
  }, [items]);

  const totalQty = items.reduce((s, i) => s + i.qty, 0);
  const subtotal = items.reduce((s, i) => s + i.qty * i.price, 0);
  const discount = totalQty > 10 ? Math.round(subtotal * 0.1 * 100) / 100 : 0;
  const total = Math.max(0, subtotal - discount);

  const add: Ctx["add"] = (item, max) => {
    setItems(prev => {
      const newQty = (prev.find(p => p.id === item.id)?.qty ?? 0) + 1;
      const newTotal = prev.reduce((s, i) => s + (i.id === item.id ? 0 : i.qty), 0) + newQty;
      if (max && newTotal > max) {
        toast.error(`Crowd is medium — max ${max} items per order`);
        return prev;
      }
      const exists = prev.find(p => p.id === item.id);
      if (exists) return prev.map(p => p.id === item.id ? { ...p, qty: p.qty + 1 } : p);
      return [...prev, { ...item, qty: 1 }];
    });
  };
  const remove = (id: string) => setItems(prev => prev.filter(p => p.id !== id));
  const setQty = (id: string, qty: number) => setItems(prev =>
    qty <= 0 ? prev.filter(p => p.id !== id) : prev.map(p => p.id === id ? { ...p, qty } : p)
  );
  const clear = () => setItems([]);

  return (
    <CartCtx.Provider value={{ items, add, remove, setQty, clear, totalQty, subtotal, discount, total, ecoMode, setEcoMode }}>
      {children}
    </CartCtx.Provider>
  );
};

export const useCart = () => useContext(CartCtx);
