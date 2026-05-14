import { useEffect } from "react";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

export type PrintMode = "windows" | "zebra-browserprint";

interface PrintModeSelectorProps {
  value: PrintMode;
  onChange: (mode: PrintMode) => void;
  printerList?: string[];
  selectedPrinter?: string;
  onPrinterChange?: (printer: string) => void;
}

  useEffect(() => {
    // Autofocus or side effects if needed
  }, []);
  return (
    <div className="flex flex-col gap-2">
      <Label>Print Mode</Label>
      <Select value={value} onValueChange={onChange}>
        <SelectTrigger className="mt-2"><SelectValue /></SelectTrigger>
        <SelectContent>
          <SelectItem value="windows">Windows/Driver</SelectItem>
          <SelectItem value="zebra-browserprint">Zebra Browser Print</SelectItem>
        </SelectContent>
      </Select>
      {value === "zebra-browserprint" && (
        <div className="mt-2">
          <Label>Zebra Printer</Label>
          <Select value={selectedPrinter || ""} onValueChange={onPrinterChange}>
            <SelectTrigger className="mt-2"><SelectValue placeholder="Select printer" /></SelectTrigger>
            <SelectContent>
              {printerList.length === 0 && <SelectItem value="__none__" disabled>No printers found</SelectItem>}
              {printerList.map((p) => (
                <SelectItem key={p} value={p}>{p}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      )}
    </div>
  );
}
