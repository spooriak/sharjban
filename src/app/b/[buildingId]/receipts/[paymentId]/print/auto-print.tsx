"use client";
import * as React from "react";
import { Printer } from "lucide-react";
import { Button } from "@/components/ui/button";

export function AutoPrint() {
  React.useEffect(() => { const t = setTimeout(() => window.print(), 600); return () => clearTimeout(t); }, []);
  return <Button variant="outline" size="sm" className="mb-4 no-print" onClick={() => window.print()}><Printer />چاپ / ذخیره PDF</Button>;
}
