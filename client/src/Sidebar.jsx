import {
  ArrowUpRight,
  BarChart2,
  LayoutDashboard,
  PieChart,
  ReceiptText,
  Shapes,
  LogOut,
  Users,
  Bell,
  Settings,
  LifeBuoy,
  Shield,
} from "lucide-react";
import { useNavigate } from "react-router-dom";
import { logout } from "./api";
import { appNotify } from "./appDialogBus";
import "./Dashboard.css";
import "./Sidebar.css";

const navigationItems = [
  { label: "Dashboard", icon: LayoutDashboard, path: "/dashboard", page: "dashboard" },
  { label: "Transactions", icon: ReceiptText, path: "/transactions", page: "transactions" },
  { label: "Budgets", icon: PieChart, path: "/budget", page: "budgets" },
  { label: "UPI Pay", icon: ArrowUpRight, path: "/upi-pay", page: "pay" },
  { label: "Saved payees", icon: Users, path: "/payees", page: "payees" },
  { label: "Notifications", icon: Bell, path: "/notifications", page: "notifications" },
  { label: "Insights", icon: BarChart2, path: "/insights", page: "insights" },
  { label: "Categories", icon: Shapes, path: "/category", page: "categories" },
  { label: "Account settings", icon: Settings, path: "/settings", page: "settings" },
  { label: "Support", icon: LifeBuoy, path: "/support", page: "support" },
  { label: "Privacy & data", icon: Shield, path: "/privacy-center", page: "privacy" },
];

function Sidebar({ activePage }) {
  const navigate = useNavigate();

  async function handleLogout() {
    const result = await logout();
    if (result.error) {
      appNotify("You were signed out on this device, but the server could not confirm session revocation.", {
        title: "Signed out locally",
        tone: "warning",
      });
    }
    navigate("/", { replace: true });
  }

  return (
    <aside className="sidebar">
      <div>
        <div className="sidebar-logo">
          <div className="logo-circle">K</div>
          <div>
            <h1>Kharcha</h1>
            <p>Student finance</p>
          </div>
        </div>

        <nav className="sidebar-nav" aria-label="Main navigation">
          {navigationItems.map(({ label, icon: Icon, path, page }) => {
            const isActive = activePage === page;

            return (
              <button
                key={page}
                type="button"
                className={`nav-item ${isActive ? "active" : ""}`}
                onClick={() => navigate(path)}
                aria-current={isActive ? "page" : undefined}
              >
                <Icon size={20} />
                <span>{label}</span>
              </button>
            );
          })}
        </nav>
      </div>

      <button className="sidebar-signout" type="button" onClick={handleLogout}>
        <LogOut size={18} />
        <span>Sign out</span>
      </button>
    </aside>
  );
}

export default Sidebar;
