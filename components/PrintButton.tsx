"use client";

import { Printer } from "lucide-react";

export const PrintButton = () => (
  <button type="button" onClick={() => window.print()} className="btn-primary"><Printer className="w-4 h-4" />In</button>
);
