import { userRoute, parseBody } from "@/server/http/api";
import { adminReplyTicket, ticketReplySchema } from "@/server/services/misc.service";

export const POST = userRoute({ platformAdmin: true }, async (req, { user, params }) => {
  await adminReplyTicket(user, params.id, await parseBody(req, ticketReplySchema));
  return { ok: true };
});
