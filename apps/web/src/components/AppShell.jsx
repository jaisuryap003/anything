import {
  BarChart3,
  CheckSquare,
  FileText,
  LayoutDashboard,
  Settings,
  Users,
} from "lucide-react";

const navItems = [
  { href: "/", label: "Approval Queue", icon: CheckSquare, disabled: true },
  { href: "/clients", label: "Clients", icon: Users },
  { href: "#content", label: "Content", icon: FileText, disabled: true },
  { href: "#reports", label: "Reports", icon: BarChart3, disabled: true },
  { href: "#settings", label: "Settings", icon: Settings, disabled: true },
];

export default function AppShell({ children, me, active = "clients" }) {
  const userInitial = me?.user?.email
    ? me.user.email.charAt(0).toUpperCase()
    : "S";
  const agencyName = me?.agency?.name || "ScaleMore Agency";
  const userEmail = me?.user?.email || "Signed in";

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-gray-950">
      <div className="flex min-h-screen">
        <aside className="hidden w-72 border-r border-gray-200 bg-white px-5 py-6 lg:block">
          <a href="/clients" className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-blue-600 text-white">
              <LayoutDashboard size={20} />
            </div>
            <div>
              <div className="text-sm font-semibold tracking-tight text-gray-950">
                ScaleMore
              </div>
              <div className="text-xs text-gray-500">Autonomous SEO</div>
            </div>
          </a>

          <nav className="mt-8 space-y-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive =
                active === item.label.toLowerCase().replace(" ", "-") ||
                (active === "clients" && item.label === "Clients");
              const className = isActive
                ? "flex items-center gap-3 rounded-2xl border border-gray-200 bg-gray-50 px-4 py-3 text-sm font-semibold text-gray-950"
                : "flex items-center gap-3 rounded-2xl px-4 py-3 text-sm font-medium text-gray-500 transition hover:bg-gray-50 hover:text-gray-900";
              const href = item.disabled ? item.href : item.href;
              return (
                <a
                  key={item.label}
                  href={href}
                  className={className}
                  aria-disabled={item.disabled ? "true" : "false"}
                >
                  <Icon size={18} />
                  <span>{item.label}</span>
                  {item.disabled && (
                    <span className="ml-auto rounded-full bg-gray-100 px-2 py-0.5 text-[10px] font-semibold text-gray-500">
                      Soon
                    </span>
                  )}
                </a>
              );
            })}
          </nav>
        </aside>

        <main className="flex min-w-0 flex-1 flex-col">
          <header className="sticky top-0 z-10 border-b border-gray-200 bg-white/90 px-4 py-4 backdrop-blur md:px-8">
            <div className="flex items-center justify-between gap-4">
              <div>
                <div className="text-sm font-semibold text-gray-950">
                  {agencyName}
                </div>
                <div className="text-xs text-gray-500">
                  Phase 1A client portfolio
                </div>
              </div>
              <div className="flex items-center gap-3">
                <div className="hidden text-right sm:block">
                  <div className="text-xs font-medium text-gray-700">
                    {userEmail}
                  </div>
                  <a
                    href="/account/logout"
                    className="text-xs text-gray-500 hover:text-gray-900"
                  >
                    Sign out
                  </a>
                </div>
                <div className="flex h-10 w-10 items-center justify-center rounded-full border border-gray-200 bg-gray-50 text-sm font-semibold text-gray-700">
                  {userInitial}
                </div>
              </div>
            </div>
          </header>

          <div className="px-4 py-6 md:px-8">{children}</div>
        </main>
      </div>
    </div>
  );
}
