import {
  Droplets,
  Hammer,
  HelpCircle,
  Sparkles,
  Wifi,
  Zap,
  type LucideIcon,
} from "lucide-react";
import type { ComplaintCategory } from "@/types/hostelloop";

export const CATEGORY_ICONS: Record<ComplaintCategory, LucideIcon> = {
  Plumbing: Droplets,
  Electrical: Zap,
  Carpentry: Hammer,
  Cleaning: Sparkles,
  Internet: Wifi,
  Other: HelpCircle,
};
