import { z } from "zod";
import { prisma } from "@/server/db";
import { buildingRoute, parseBody } from "@/server/http/api";
import { notifyUnitMembers } from "@/server/notify";
import { unitBalances } from "@/server/services/ledger.service";
import { smsProvider } from "@/server/sms";
import { formatMoney } from "@/lib/money";
import { zId } from "@/lib/validation";

/** Send a debt reminder to debtor units (in-app notification + SMS when a provider is configured). */
export const POST = buildingRoute({ write: "finance.write" }, async (req, { ctx }) => {
  const { unitIds } = await parseBody(req, z.object({ unitIds: z.array(zId).max(2000).optional() }));
  const balances = await unitBalances(prisma, ctx.building.id, unitIds ? { unitIds } : {});
  const debtors = [...balances.entries()].filter(([, v]) => v > 0n);
  const units = await prisma.unit.findMany({ where: { buildingId: ctx.building.id, id: { in: debtors.map(([id]) => id) } }, include: { contacts: true } });
  const sms = smsProvider();
  let smsCount = 0;
  await prisma.$transaction(async (tx) => {
    for (const u of units) {
      const amount = balances.get(u.id)!;
      const text = `یادآوری بدهی واحد ${u.number} ساختمان ${ctx.building.name}: ${formatMoney(amount, ctx.building.currencyUnit)}`;
      await notifyUnitMembers(tx, [u.id], { buildingId: ctx.building.id, type: "debt.reminder", title: "یادآوری بدهی", body: text, link: `/b/${ctx.building.id}/statement?unit=${u.id}` });
      for (const c of u.contacts.filter((c) => c.smsEnabled)) {
        const r = await sms.send(c.mobile, text);
        if (r.ok && sms.delivers) smsCount++;
      }
    }
  });
  return { units: units.length, smsSent: smsCount, smsDelivers: sms.delivers };
});
