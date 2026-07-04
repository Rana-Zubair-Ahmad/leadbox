import { DashboardSidebar } from "@/components/layout/dashboard-sidebar";
import { AuthGuard } from "@/components/auth/auth-guard";

/** Dashboard route group layout — sidebar shell for protected CRM pages. */
export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  return (
    <AuthGuard>
      <div className="flex min-h-screen">
        <DashboardSidebar />
        <div className="flex flex-1 flex-col">
          <header className="flex h-16 items-center border-b border-border px-6">
            <h1 className="text-lg font-semibold">Dashboard</h1>
          </header>
          <main className="flex-1 p-6">{children}</main>
        </div>
      </div>
    </AuthGuard>
  );
}
