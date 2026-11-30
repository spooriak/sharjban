import { buildingRoute, parseBody } from "@/server/http/api";
import { deleteContact, saveContact, contactSchema } from "@/server/services/community.service";

export const PUT = buildingRoute({ write: "contacts.manage" }, async (req, { ctx, params }) => ({ item: await saveContact(ctx, params.id, await parseBody(req, contactSchema)) }));
export const DELETE = buildingRoute({ write: "contacts.manage" }, async (_req, { ctx, params }) => deleteContact(ctx, params.id));
