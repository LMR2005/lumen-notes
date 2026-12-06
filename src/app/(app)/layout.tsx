import { Suspense } from "react";
import { AppSidebar } from "@/components/app-sidebar";
import { getModules, requireUser } from "@/lib/supabase/queries";

function SidebarFallback() {
  return (
    <>
      <div className="hidden lg:fixed lg:inset-y-0 lg:left-0 lg:z-40 lg:block lg:w-[272px] lg:border-r lg:border-line lg:bg-surface/85 print:hidden" />
      <div className="sticky top-0 z-30 h-[61px] border-b border-line bg-paper/90 backdrop-blur lg:hidden print:hidden" />
    </>
  );
}

async function Sidebar() {
  const user = await requireUser();
  const modules = await getModules(user.id);
  return <AppSidebar user={user} modules={modules} />;
}

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-paper">
      <Suspense fallback={<SidebarFallback />}>
        <Sidebar />
      </Suspense>
      <div className="lg:pl-[272px] print:pl-0">
        <main className="mx-auto w-full max-w-[1240px] px-5 pb-16 pt-7 sm:px-7 lg:px-10 lg:pt-10 print:max-w-none print:p-0">
          {children}
        </main>
      </div>
    </div>
  );
}
