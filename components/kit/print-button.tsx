"use client";
// "Download PDF": the browser's own Save as PDF on the print layout (globals.css @media print).
// No PDF library and no file stored by us: the PDF is made on the recruiter's device.
import { Download } from "lucide-react";
import { Button } from "@/components/ui/button";

export function PrintButton({ label }: { label: string }) {
  return (
    <Button type="button" onClick={() => window.print()} className="min-h-11 gap-2">
      <Download className="size-4" aria-hidden />{label}
    </Button>
  );
}
