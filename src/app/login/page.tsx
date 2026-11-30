import { redirect } from "next/navigation";
import { getSessionUser } from "@/server/auth/session";
import { LoginForm } from "./login-form";
import { LogoMark } from "@/components/layout/logo";
import { VersionLink } from "@/components/layout/version-link";

export const metadata = { title: "ورود" };

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string; error?: string }> }) {
  const sp = await searchParams;
  if (await getSessionUser()) redirect("/buildings");
  const wpUrl = process.env.WORDPRESS_URL;
  const ssoPath = process.env.WORDPRESS_SSO_PATH ?? "/?wp-bridge-sso=1";
  return (
    <main className="flex min-h-dvh items-center justify-center bg-gradient-to-b from-primary-soft/70 to-background p-4">
      <div className="w-full max-w-md rounded-2xl border border-border bg-card p-6 shadow-card sm:p-8">
        <div className="mb-6 flex flex-col items-center gap-2 text-center">
          <LogoMark className="size-14" />
          <h1 className="text-xl font-extrabold">ورود به پنل ساختمان شارژبان</h1>
          <p className="text-sm text-muted-foreground">مدیران ساختمان با همان شماره موبایلِ حساب وب‌سایت وارد می‌شوند.</p>
        </div>
        {sp.error === "sso" && <p className="mb-4 rounded-lg bg-danger-soft p-3 text-sm text-danger">لینک ورود نامعتبر یا منقضی شده است. لطفاً دوباره از وب‌سایت وارد شوید.</p>}
        {wpUrl && (
          <>
            <a href={new URL(ssoPath, wpUrl).toString()} className="flex h-12 w-full items-center justify-center rounded-full bg-accent font-bold text-accent-foreground hover:brightness-95">
              ورود با حساب کاربری شارژبان
            </a>
            <div className="my-5 flex items-center gap-3 text-xs text-muted-foreground"><span className="h-px flex-1 bg-border" />یا ورود اعضای دعوت‌شده<span className="h-px flex-1 bg-border" /></div>
          </>
        )}
        <LoginForm next={sp.next} />
        <VersionLink className="mt-6 justify-center" />
      </div>
    </main>
  );
}
