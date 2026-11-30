import type { Permission } from "@/server/permissions";
import type { Feature } from "@/lib/plans";
import type { Terms } from "@/lib/terms";

export interface NavItem {
  href: string; // relative to /b/[id]
  label: string;
  icon: string;
  permission?: Permission;
  staffOnly?: boolean;
  feature?: Feature;
  expensesVisibility?: boolean;
}

/** Sidebar navigation; labels follow the building kind (residential / commercial). */
export const navGroups = (t: Terms): { title: string; items: NavItem[] }[] => [
  {
    title: "فهرست",
    items: [
      { href: "dashboard", label: "داشبورد", icon: "layout-dashboard" },
      { href: "statement", label: "صورت وضعیت", icon: "book-open" },
      { href: "charges", label: `${t.charge} و بدهی`, icon: "file-spreadsheet" },
      { href: "receipts", label: "دریافتی‌ها", icon: "receipt" },
      { href: "expenses", label: "هزینه‌ها", icon: "wallet", expensesVisibility: true },
      { href: "funds", label: "صندوق‌ها و درآمدها", icon: "landmark", staffOnly: true },
      { href: "common-areas", label: `مدیریت ${t.commonAreas}`, icon: "key-round", feature: "commonAreas" },
      { href: "reminders", label: "یادآوری", icon: "calendar-clock", permission: "reminders.manage" },
      { href: "contacts", label: "دفترچه تماس", icon: "phone", permission: "contacts.manage" },
    ],
  },
  {
    title: "اطلاعات اولیه",
    items: [
      { href: "units", label: t.building === "ساختمان" ? "واحدهای ساختمان" : t.units, icon: "building-2", permission: "units.read" },
      { href: "documents", label: `اسناد ${t.building}`, icon: "folder-open", feature: "documents" },
      { href: "announcements", label: "اطلاع رسانی", icon: "megaphone" },
      { href: "settings", label: "تنظیمات", icon: "settings", permission: "building.manage" },
      { href: "reports", label: "گزارشات سیستم", icon: "chart-pie", permission: "reports.read" },
    ],
  },
  {
    title: "بیشتر",
    items: [
      { href: "tickets", label: "تیکت پشتیبانی", icon: "life-buoy", permission: "tickets.use" },
      { href: "subscription", label: "اشتراک", icon: "shopping-cart", permission: "building.manage" },
    ],
  },
];
