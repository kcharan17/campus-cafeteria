import { Outlet } from "react-router-dom";
import { TopBar } from "@/components/TopBar";

const Layout = () => (
  <div className="min-h-screen bg-background">
    <TopBar />
    <Outlet />
  </div>
);
export default Layout;
