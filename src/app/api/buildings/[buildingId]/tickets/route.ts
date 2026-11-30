import { buildingRoute, parseBody } from "@/server/http/api";
import { createTicket, listTickets, ticketSchema } from "@/server/services/misc.service";

export const GET = buildingRoute({ permission: "tickets.use" }, async (_req, { ctx }) => ({ items: await listTickets(ctx) }));
export const POST = buildingRoute({ permission: "tickets.use" }, async (req, { ctx }) => ({ item: await createTicket(ctx, await parseBody(req, ticketSchema)) }));
