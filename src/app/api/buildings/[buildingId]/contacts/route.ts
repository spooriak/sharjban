import { buildingRoute, parseBody } from "@/server/http/api";
import { listContacts, saveContact, contactSchema } from "@/server/services/community.service";

export const GET = buildingRoute({ permission: "contacts.manage" }, async (req, { ctx }) => ({ items: await listContacts(ctx, req.nextUrl.searchParams.get("q") ?? undefined) }));
export const POST = buildingRoute({ write: "contacts.manage" }, async (req, { ctx }) => ({ item: await saveContact(ctx, null, await parseBody(req, contactSchema)) }));
