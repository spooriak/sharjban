import { findInvitation } from "@/server/services/member.service";
import { getSessionUser } from "@/server/auth/session";
import { ROLE_LABEL } from "@/lib/labels";
import { AcceptForm } from "./accept-form";

export const metadata = { title: "پذیرش دعوت‌نامه" };

export default async function InvitePage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const inv = await findInvitation(token);
  const user = await getSessionUser();
  return (
    <main className="flex min-h-dvh items-center justify-center bg-background p-4">
      <div className="w-full max-w-md rounded-2xl border border-border bg-card p-6 shadow-card">
        {!inv ? (
          <p className="text-center text-danger">لینک دعوت نامعتبر یا منقضی شده است.</p>
        ) : (
          <>
            <h1 className="mb-1 text-lg font-bold">دعوت به ساختمان «{inv.building.name}»</h1>
            <p className="mb-5 text-sm text-muted-foreground">نقش شما: {ROLE_LABEL[inv.role]}</p>
            <AcceptForm token={token} defaultName={inv.name} loggedInAs={user?.name ?? null} />
          </>
        )}
      </div>
    </main>
  );
}
