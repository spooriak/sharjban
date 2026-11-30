/* Demo data (the building from the reference screenshots). All financial data goes through the
 * services so the ledger is consistent. Used by `npm run db:seed` and, when DEMO_DATA=true, on the
 * first start of a Docker installation. Never enable DEMO_DATA on a real production database. */
import { prisma } from "@/server/db";
import { hashPassword } from "@/server/auth/password";
import { createBuilding } from "@/server/services/building.service";
import { loadBuildingContext } from "@/server/context";
import { createUnit, setUnitOpeningBalance, addOccupancy, addVehicle } from "@/server/services/unit.service";
import { createCharge, saveRule } from "@/server/services/charge.service";
import { createPayment, submitNotice } from "@/server/services/payment.service";
import { createExpense, createIncome } from "@/server/services/expense.service";
import { saveFund } from "@/server/services/fund.service";
import { saveAnnouncement, saveContact, saveReminder, createPoll } from "@/server/services/community.service";
import { jalaliToIso } from "@/lib/jalali";
import type { SessionUser } from "@/server/auth/session";

const J = (y: number, m: number, d: number) => jalaliToIso(y, m, d);
const PASSWORD = () => process.env.SEED_PASSWORD ?? "Demo@12345";

async function user(name: string, mobile: string, extra: { email?: string; wpUserId?: bigint; isPlatformAdmin?: boolean } = {}): Promise<SessionUser> {
  const u = await prisma.user.upsert({
    where: { mobile },
    update: {},
    create: { name, mobile, email: extra.email ?? null, wpUserId: extra.wpUserId ?? null, isPlatformAdmin: extra.isPlatformAdmin ?? false, passwordHash: await hashPassword(PASSWORD()) },
  });
  return { id: u.id, name: u.name, email: u.email, mobile: u.mobile, isPlatformAdmin: u.isPlatformAdmin };
}

export async function seedDemo(opts: { log?: (m: string) => void } = {}) {
  const console = { log: opts.log ?? ((m: string) => globalThis.console.log(m)) };
  if (await prisma.building.count()) {
    console.log("Database already has data; skipping seed. Run `npm run db:reset` to start over.");
    return false;
  }
  await user("مدیر سامانه", "09120000000", { email: "admin@example.com", isPlatformAdmin: true });
  const manager = await user("جواد فاضلی", "09153031310", { email: "manager@example.com", wpUserId: 1001n });
  const accountant = await user("حسابدار ساختمان", "09150000002");
  const resident = await user("آقای کاظمی", "09150000005");

  const ws = await prisma.workspace.create({ data: { name: "حساب جواد فاضلی", ownerId: manager.id, members: { create: { userId: manager.id, role: "OWNER" } } } });
  await prisma.subscription.create({
    data: {
      workspaceId: ws.id, wpSubscriptionId: "wcs-5001", wpUserId: 1001n, planId: "basic-yearly", planCode: "advanced",
      status: "ACTIVE", paymentStatus: "PAID", startsAt: new Date(J(1405, 1, 1)), expiresAt: new Date(J(1406, 1, 1)), lastSyncedAt: new Date(),
    },
  });

  const building = await createBuilding(manager, { name: "ساختمان مسکونی ولی عصر (عج)", address: "مشهد، بلوار ولی عصر", currencyUnit: "RIAL", startDate: J(1405, 6, 31) });
  await prisma.building.update({ where: { id: building.id }, data: { penaltyEnabled: true } });
  const ctx = await loadBuildingContext(manager, building.id);
  const cats = await prisma.category.findMany({ where: { buildingId: building.id } });
  const cat = (n: string) => cats.find((c) => c.name === n)!.id;
  const fund = await prisma.fund.findFirstOrThrow({ where: { buildingId: building.id, isDefault: true } });
  const bank = await saveFund(ctx, null, { name: "حساب بانک تجارت", type: "BANK", bankName: "تجارت", accountNumber: "0123456789", isDefault: false, openingBalance: 0n });

  const unitsDef: [string, string, number, string, string, "OWNER" | "TENANT" | "OWNER_RESIDENT"][] = [
    ["آقای فاضلی", "300", 3, "جواد فاضلی", "09153031310", "OWNER"],
    ["خانم موسوی (هنری)", "110", 2, "Ms Mousavi (Honari)", "09151179275", "OWNER_RESIDENT"],
    ["حسینی مقدم (خوشدل)", "110", 5, "حسینی مقدم", "09157944430", "OWNER_RESIDENT"],
    ["آقای کوهستانی", "110", 5, "خانم کوهستانی", "09159967707", "TENANT"],
    ["آقای کاظمی", "110", 3, "آقای کاظمی", "09150000005", "OWNER_RESIDENT"],
    ["سعید عاقلی", "110", 3, "سعید عاقلی", "09150000006", "OWNER_RESIDENT"],
    ["خانم اشرفی", "110", 2, "خانم اشرفی", "09150000007", "TENANT"],
    ["قاسمی", "110", 5, "قاسمی", "09150000008", "OWNER_RESIDENT"],
    ["احمد تجلی", "110", 4, "احمد تجلی", "09150000009", "OWNER_RESIDENT"],
    ["مریم زارع", "110", 1, "مریم زارع", "09150000010", "TENANT"],
    ["وحید عاقلی", "110", 3, "وحید عاقلی", "09150000011", "OWNER_RESIDENT"],
  ];
  const units: { id: string }[] = [];
  for (let i = 0; i < unitsDef.length; i++) {
    const [title, area, persons, cname, mobile, rel] = unitsDef[i];
    units.push(await createUnit(ctx, {
      number: String(i + 1), title, area, residentsCount: persons, fixedCharge: i === 0 ? 500_000n : 1_000_000n,
      description: null, parkingInfo: `پارکینگ ${i + 1}`, blockId: null, floor: Math.floor(i / 2) + 1,
      contacts: [{ name: cname, mobile, relation: rel, smsEnabled: true }],
    }));
  }
  const U = (n: number) => units[n - 1].id;
  const all = units.map((u) => u.id);

  // Members: accountant, resident of unit 5, and the manager is also resident of unit 1 (as in screenshot 04)
  await prisma.buildingMember.createMany({
    data: [
      { buildingId: building.id, userId: accountant.id, role: "ACCOUNTANT" },
      { buildingId: building.id, userId: resident.id, role: "RESIDENT", unitId: U(5) },
      { buildingId: building.id, userId: manager.id, role: "OWNER", unitId: U(1) },
    ],
  });

  // Opening balances (مانده از قبل) as of 1405/06/31
  await setUnitOpeningBalance(ctx, U(2), { amount: 11_000_000n, direction: "CREDIT", payer: "RESIDENT" });
  await setUnitOpeningBalance(ctx, U(8), { amount: 9_000_000n, direction: "DEBIT", payer: "RESIDENT" });
  await setUnitOpeningBalance(ctx, U(4), { amount: 4_500_000n, direction: "DEBIT", payer: "RESIDENT" });
  await saveFund(ctx, fund.id, { name: fund.name, type: "CASH", bankName: null, accountNumber: null, isDefault: true, openingBalance: 150_000_000n });

  // Charges (screen 07)
  const periodic = cat("شارژ دوره‌ای ساختمان");
  await createCharge(ctx, { unitIds: all, method: "UNIT_DEFAULT", amount: 0n, categoryId: periodic, payer: "RESIDENT", date: J(1405, 7, 1), description: null });
  await createCharge(ctx, { unitIds: all, method: "BY_AREA", amount: 67_500_000n, categoryId: cat("تعمیرات ساختمان"), payer: "OWNER", date: J(1405, 7, 3), description: "ایزوگام", sourceExpenseId: null });
  await createCharge(ctx, { unitIds: all, method: "EQUAL", amount: 7_500_000n, categoryId: cat("تعمیرات ساختمان"), payer: "OWNER", date: J(1405, 7, 3), description: "ایزوگام مشترک" });
  await createCharge(ctx, { unitIds: all, method: "UNIT_DEFAULT", amount: 0n, categoryId: periodic, payer: "RESIDENT", date: J(1405, 8, 2), description: null });

  // Recurring rule from Dey onward (future periods are generated by the job)
  await saveRule(ctx, null, { name: "شارژ ماهانه", categoryId: periodic, method: "UNIT_DEFAULT", amount: 0n, payer: "RESIDENT", unitIds: [], dayOfMonth: 1, startPeriod: "1405-09", endPeriod: null, isActive: true });

  // Receipts (screen 12)
  const receipts: [number, bigint, [number, number, number], string | null][] = [
    [7, 1_500_000n, [1405, 7, 3], "بابت ایزوگام"], [9, 20_000_000n, [1405, 7, 3], null], [10, 3_500_000n, [1405, 7, 3], "ایزوگام"],
    [5, 1_500_000n, [1405, 7, 3], null], [2, 3_500_000n, [1405, 7, 4], "ایزوگام"], [6, 13_500_000n, [1405, 7, 5], "ایزوگام"],
    [11, 10_000_000n, [1405, 7, 5], null], [4, 10_000_000n, [1405, 7, 18], null], [6, 1_000_000n, [1405, 8, 2], null],
    [7, 1_000_000n, [1405, 8, 2], null],
  ];
  for (const [n, amount, d, desc] of receipts) {
    await createPayment(ctx, { unitId: U(n), fundId: n % 2 ? fund.id : bank.id, amount, date: J(...d), method: "TRANSFER", payer: "RESIDENT", referenceCode: null, description: desc, targetChargeItemId: null });
  }
  // A pending payment notice from unit 1 (screen 15)
  const residentCtxUser = { ...manager };
  const mgrResCtx = await loadBuildingContext(residentCtxUser, building.id);
  await submitNotice(mgrResCtx, { unitId: U(1), amount: 500_000n, date: J(1405, 8, 2), method: "CARD", payer: "RESIDENT", referenceCode: "382740", description: "همراه بانک تجارت - کارت مبدأ ۵۸۵۹****۹۸۳۵ - شارژ آبان ۱۴۰۵", targetChargeItemId: null });

  // Expenses (screen 16)
  await createExpense(ctx, { categoryId: cat("تعمیرات ساختمان"), fundId: fund.id, amount: 75_000_000n, date: J(1405, 7, 3), description: "ایزوگام واحدهای فرد ۸۰ درصد کل ساختمان ۲۰ درصد" });
  await createExpense(ctx, { categoryId: cat("قبض برق عمومی ساختمان"), fundId: bank.id, amount: 6_876_000n, date: J(1405, 7, 7), description: "قبض برق عمومی ساختمان مهر" });
  await createExpense(ctx, { categoryId: cat("نظافت ساختمان"), fundId: fund.id, amount: 12_000_000n, date: J(1405, 7, 19), description: null });
  const incCat = cats.find((c) => c.kind === "INCOME")!.id;
  await createIncome(ctx, { categoryId: incCat, fundId: bank.id, amount: 3_000_000n, date: J(1405, 7, 20), description: "اجاره پشت‌بام برای آنتن" });

  // Unit details
  await addOccupancy(ctx, U(4), { entryDate: J(1403, 8, 1), exitDate: null, description: "خانواده آقای هاشمی", addReminder: false });
  await addVehicle(ctx, U(1), { type: "CAR", plate: "12ب345-36", ownerName: "جواد فاضلی", description: null });

  // Communication
  await saveAnnouncement(ctx, null, { title: "بدهی پمپ آب و تسویه شارژ", body: "سلام خدمت همسایه‌های عزیز\nلطفاً بدهی پمپ آب و شارژ ماهانه را تا پایان ماه تسویه بفرمایید.", notify: false });
  await saveAnnouncement(ctx, null, { title: "تسویه بدهی", body: "همسایه‌های عزیز سلام\nچند واحد بدهی زیادی دارند. لطفاً نهایتاً تا ۱۵ شهریور بدهی واحد خود را تسویه بفرمایید.\nبا تشکر", notify: false });
  await saveAnnouncement(ctx, null, { title: "وسایل زیر پله‌ها", body: "با سلام\nلطفاً اگر وسایل زیرپله‌های ساختمان مربوط به واحد شماست، به انباری خودتان منتقل کنید.\nتا آخر هفته وسایل زیر پله‌ها تحویل بازیافت می‌شود.", notify: false });
  await createPoll(ctx, { question: "زمان مناسب برای جلسه سالانه ساکنین؟", options: ["پنجشنبه عصر", "جمعه صبح", "جمعه عصر"], closesAt: null });
  await saveContact(ctx, null, { name: "سرویس آسانسور پارس", phone: "05138000000", category: "آسانسور", description: "قرارداد سالانه" });
  await saveContact(ctx, null, { name: "لوله‌کشی رضایی", phone: "09150001122", category: "تاسیسات", description: null });
  await saveReminder(ctx, null, { title: "سرویس دوره‌ای آسانسور", date: J(1405, 8, 15), description: null, isDone: false });
  await prisma.commonArea.create({ data: { buildingId: building.id, name: "سالن اجتماعات" } });

  console.log("Seed completed.");
  console.log(`  Manager (WordPress-linked): 09153031310 / ${PASSWORD()}`);
  console.log(`  Accountant: 09150000002 / ${PASSWORD()}`);
  console.log(`  Resident (unit 5): 09150000005 / ${PASSWORD()}`);
  console.log(`  Platform admin: 09120000000 / ${PASSWORD()}`);
  return true;
}

export const COMMERCIAL_DEMO_NAME = "مجتمع تجاری ستاره";

/**
 * Demo commercial complex (بخش تجاری) with its own users, independent of the residential demo.
 * Idempotent: skipped when the demo complex already exists.
 */
export async function seedCommercialDemo(opts: { log?: (m: string) => void } = {}) {
  const log = opts.log ?? ((m: string) => globalThis.console.log(m));
  if (await prisma.building.findFirst({ where: { kind: "COMMERCIAL", name: COMMERCIAL_DEMO_NAME } })) {
    log("Commercial demo already exists; skipping.");
    return false;
  }
  const manager = await user("رضا نیک‌پور", "09150000020");
  const accountant = await user("حسابدار مجتمع", "09150000022");
  const tenant = await user("سارا امینی", "09150000021");
  const owner = await user("محمد رستمی", "09150000023");

  const ws = await prisma.workspace.create({ data: { name: COMMERCIAL_DEMO_NAME, ownerId: manager.id, members: { create: { userId: manager.id, role: "OWNER" } } } });
  await prisma.subscription.create({
    data: {
      workspaceId: ws.id, planId: "commercial-advanced", planCode: "advanced", buildingKind: "COMMERCIAL", buildingName: COMMERCIAL_DEMO_NAME,
      status: "ACTIVE", paymentStatus: "NONE", startsAt: new Date(J(1405, 1, 1)), expiresAt: new Date(J(1406, 1, 1)), lastSyncedAt: new Date(),
    },
  });
  const building = await createBuilding(manager, { name: COMMERCIAL_DEMO_NAME, kind: "COMMERCIAL", address: "مشهد، بلوار سجاد، نبش سجاد ۱۲", currencyUnit: "TOMAN", startDate: J(1405, 6, 31) });
  await prisma.building.update({ where: { id: building.id }, data: { penaltyEnabled: true, residentsCanViewExpenses: false } });
  await prisma.block.updateMany({ where: { buildingId: building.id, number: 1 }, data: { title: "همکف" } });
  await prisma.block.create({ data: { buildingId: building.id, number: 2, title: "طبقه اول (اداری)" } });
  const ctx = await loadBuildingContext(manager, building.id);
  const blocks = await prisma.block.findMany({ where: { buildingId: building.id }, orderBy: { number: "asc" } });
  const cats = await prisma.category.findMany({ where: { buildingId: building.id } });
  const cat = (n: string) => cats.find((c) => c.name === n)!.id;
  const fund = await prisma.fund.findFirstOrThrow({ where: { buildingId: building.id, isDefault: true } });
  const bank = await saveFund(ctx, null, { name: "حساب بانک ملت مجتمع", type: "BANK", bankName: "ملت", accountNumber: "9876543210", isDefault: false, openingBalance: 0n });

  // [number, business name, operator (title), activity, area m², staff, monthly charge (Rial), contact, mobile, relation, floor block]
  const shops: [string, string, string, string, string, number, bigint, string, string, "OWNER" | "TENANT" | "OWNER_RESIDENT", number][] = [
    ["G1", "طلا و جواهر الماس", "آقای صدری", "طلا و جواهر", "28", 2, 4_500_000n, "علی صدری", "09150000031", "OWNER_RESIDENT", 0],
    ["G2", "موبایل نوین", "آقای کریمی", "موبایل و لوازم دیجیتال", "22", 2, 3_600_000n, "حسن کریمی", "09150000032", "TENANT", 0],
    ["G3", "پوشاک آریا", "سارا امینی", "پوشاک", "35", 3, 5_500_000n, "سارا امینی", "09150000021", "TENANT", 0],
    ["G4", "کیف و کفش پارسه", "آقای مرادی", "کیف و کفش", "30", 2, 4_800_000n, "رضا مرادی", "09150000033", "TENANT", 0],
    ["G5", "عطر و ادکلن رز", "محمد رستمی", "آرایشی و بهداشتی", "18", 1, 3_000_000n, "محمد رستمی", "09150000023", "OWNER_RESIDENT", 0],
    ["G6", "کافه لیمو", "خانم توکلی", "کافه", "42", 5, 6_500_000n, "نگار توکلی", "09150000034", "TENANT", 0],
    ["G7", "", "", "", "25", 0, 4_000_000n, "مهدی فروتن (مالک)", "09150000035", "OWNER", 0],
    ["G8", "داروخانه دکتر شفا", "دکتر شفیعی", "داروخانه", "55", 4, 8_500_000n, "دکتر شفیعی", "09150000036", "TENANT", 0],
    ["F1", "دفتر بیمه ایران", "آقای جعفری", "دفتر اداری", "60", 4, 7_000_000n, "مجید جعفری", "09150000037", "TENANT", 1],
    ["F2", "کلینیک دندانپزشکی لبخند", "دکتر نوری", "مطب و کلینیک", "85", 6, 9_500_000n, "دکتر نوری", "09150000038", "OWNER_RESIDENT", 1],
    ["F3", "دفتر وکالت عدالت", "خانم حیدری", "خدمات", "40", 2, 5_000_000n, "فاطمه حیدری", "09150000039", "TENANT", 1],
  ];
  const units: { id: string }[] = [];
  for (const [num, biz, title, activity, area, staff, fixed, cname, mobile, rel, b] of shops) {
    units.push(await createUnit(ctx, {
      number: num, title: title || "خالی", businessName: biz || null, activity: activity || null, area, residentsCount: staff, fixedCharge: fixed,
      description: biz ? null : "آماده اجاره", parkingInfo: b ? "پارکینگ طبقه منفی یک" : null, blockId: blocks[b].id, floor: b,
      contacts: [{ name: cname, mobile, relation: rel, smsEnabled: true }],
    }));
  }
  const U = (num: string) => units[shops.findIndex((s) => s[0] === num)].id;
  const occupied = shops.filter((s) => s[5] > 0).map((s) => U(s[0]));
  const all = units.map((u) => u.id);

  await prisma.buildingMember.createMany({
    data: [
      { buildingId: building.id, userId: accountant.id, role: "ACCOUNTANT" },
      { buildingId: building.id, userId: tenant.id, role: "TENANT", unitId: U("G3") },
      { buildingId: building.id, userId: owner.id, role: "OWNER", unitId: U("G5") },
    ],
  });

  await saveFund(ctx, fund.id, { name: fund.name, type: "CASH", bankName: null, accountNumber: null, isDefault: true, openingBalance: 80_000_000n });
  await setUnitOpeningBalance(ctx, U("G2"), { amount: 7_200_000n, direction: "DEBIT", payer: "RESIDENT" });
  await setUnitOpeningBalance(ctx, U("F2"), { amount: 5_000_000n, direction: "CREDIT", payer: "RESIDENT" });

  const periodic = cat("شارژ دوره‌ای مجتمع");
  await createCharge(ctx, { unitIds: all, method: "UNIT_DEFAULT", amount: 0n, categoryId: periodic, payer: "RESIDENT", date: J(1405, 7, 1), description: "شارژ مهر ۱۴۰۵" });
  await createCharge(ctx, { unitIds: all, method: "UNIT_DEFAULT", amount: 0n, categoryId: periodic, payer: "RESIDENT", date: J(1405, 8, 1), description: "شارژ آبان ۱۴۰۵" });
  await createCharge(ctx, { unitIds: occupied, method: "BY_AREA", amount: 48_000_000n, categoryId: cat("سرمایش و گرمایش مرکزی"), payer: "RESIDENT", date: J(1405, 7, 10), description: "سرویس چیلر و هواساز" });
  await createCharge(ctx, { unitIds: shops.filter((s) => s[10] === 0 && s[5] > 0).map((s) => U(s[0])), method: "EQUAL", amount: 21_000_000n, categoryId: cat("تبلیغات و تبلیغات محیطی مجتمع"), payer: "RESIDENT", date: J(1405, 7, 20), description: "کمپین تبلیغاتی حراج پاییزه (فقط واحدهای همکف)" });
  await createCharge(ctx, { unitIds: all, method: "BY_AREA", amount: 30_000_000n, categoryId: cat("بیمه مجتمع"), payer: "OWNER", date: J(1405, 7, 5), description: "بیمه آتش‌سوزی سالانه (سهم مالکین)" });
  await saveRule(ctx, null, { name: "شارژ ماهانه مجتمع", categoryId: periodic, method: "UNIT_DEFAULT", amount: 0n, payer: "RESIDENT", unitIds: [], dayOfMonth: 1, startPeriod: "1405-09", endPeriod: null, isActive: true });

  const receipts: [string, bigint, [number, number, number], string | null][] = [
    ["G1", 4_500_000n, [1405, 7, 3], "شارژ مهر"], ["G3", 5_500_000n, [1405, 7, 4], "شارژ مهر"], ["G4", 4_800_000n, [1405, 7, 6], null],
    ["G6", 10_000_000n, [1405, 7, 9], "شارژ مهر و سرمایش"], ["G8", 8_500_000n, [1405, 7, 2], null], ["F1", 7_000_000n, [1405, 7, 5], null],
    ["F3", 5_000_000n, [1405, 7, 12], null], ["G1", 4_500_000n, [1405, 8, 2], "شارژ آبان"], ["G8", 15_000_000n, [1405, 8, 3], null],
  ];
  for (const [n, amount, d, desc] of receipts) {
    await createPayment(ctx, { unitId: U(n), fundId: bank.id, amount, date: J(...d), method: "TRANSFER", payer: "RESIDENT", referenceCode: null, description: desc, targetChargeItemId: null });
  }
  const tenantCtx = await loadBuildingContext(tenant, building.id);
  await submitNotice(tenantCtx, { unitId: U("G3"), amount: 5_500_000n, date: J(1405, 8, 5), method: "CARD", payer: "RESIDENT", referenceCode: "771203", description: "کارت به کارت - شارژ آبان پوشاک آریا", targetChargeItemId: null });

  await createExpense(ctx, { categoryId: cat("نگهبانی و حراست"), fundId: bank.id, amount: 36_000_000n, date: J(1405, 7, 30), description: "حقوق دو نگهبان شیفت شب - مهر" });
  await createExpense(ctx, { categoryId: cat("نظافت مشاعات"), fundId: fund.id, amount: 14_000_000n, date: J(1405, 7, 30), description: "شرکت خدماتی پاکان - مهر" });
  await createExpense(ctx, { categoryId: cat("قبض برق مشاعات"), fundId: bank.id, amount: 9_850_000n, date: J(1405, 7, 15), description: "برق مشاعات و تابلوهای روشنایی" });
  await createExpense(ctx, { categoryId: cat("آسانسور و پله برقی"), fundId: bank.id, amount: 6_500_000n, date: J(1405, 7, 18), description: "سرویس ماهانه پله برقی" });
  await createExpense(ctx, { categoryId: cat("سرمایش و گرمایش مرکزی"), fundId: bank.id, amount: 48_000_000n, date: J(1405, 7, 10), description: "سرویس چیلر و هواساز" });
  await createExpense(ctx, { categoryId: cat("تبلیغات و تبلیغات محیطی مجتمع"), fundId: bank.id, amount: 21_000_000n, date: J(1405, 7, 20), description: "بیلبورد و تبلیغات اینستاگرام" });
  const incCats = cats.filter((c) => c.kind === "INCOME");
  await createIncome(ctx, { categoryId: incCats.find((c) => c.name === "اجاره فضای تبلیغاتی")!.id, fundId: bank.id, amount: 12_000_000n, date: J(1405, 7, 25), description: "اجاره تابلوی ورودی به برند همکار" });
  await createIncome(ctx, { categoryId: incCats.find((c) => c.name === "درآمد پارکینگ")!.id, fundId: fund.id, amount: 4_200_000n, date: J(1405, 7, 30), description: "پارکینگ عمومی مهر" });

  await saveAnnouncement(ctx, null, { title: "ساعت کاری مجتمع در ایام پاییز", body: "به اطلاع واحدهای محترم می‌رساند ساعت کاری مجتمع از ۱۰ صبح تا ۱۰ شب است.\nلطفاً بار و کالا فقط تا ساعت ۱۱ صبح از درب پشتی تخلیه شود.", notify: false });
  await saveAnnouncement(ctx, null, { title: "حراج پاییزه", body: "کمپین حراج پاییزه از ۱ تا ۱۵ آبان برگزار می‌شود. واحدهای مایل به مشارکت به مدیریت اطلاع دهند.", notify: false });
  await saveContact(ctx, null, { name: "شرکت خدماتی پاکان", phone: "05137000000", category: "نظافت", description: "قرارداد سالانه" });
  await saveContact(ctx, null, { name: "تأسیسات سرما گستر", phone: "09150002233", category: "سرمایش و گرمایش", description: null });
  await saveReminder(ctx, null, { title: "تمدید بیمه آتش‌سوزی مجتمع", date: J(1405, 9, 1), description: null, isDone: false });
  await prisma.commonArea.create({ data: { buildingId: building.id, name: "فضای نمایشگاهی لابی" } });

  log("Commercial demo created.");
  log(`  Complex manager: 09150000020 / ${PASSWORD()}`);
  log(`  Accountant: 09150000022 / ${PASSWORD()}`);
  log(`  Shop tenant (G3): 09150000021 / ${PASSWORD()}`);
  log(`  Shop owner (G5): 09150000023 / ${PASSWORD()}`);
  return building.id;
}
