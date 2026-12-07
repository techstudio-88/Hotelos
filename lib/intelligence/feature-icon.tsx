import {
  Accessibility, Activity, BedDouble, BrainCircuit, CalendarClock, ChartNoAxesCombined,
  ClipboardCheck, ConciergeBell, Globe2, HeartHandshake, KeyRound, Leaf, Package,
  QrCode, Receipt, ShieldCheck, Sparkles, UtensilsCrossed, Users, Wallet, Wrench,
  type LucideIcon
} from "lucide-react";

const rules: Array<[RegExp, LucideIcon]> = [
  [/room|bed|linen|clean|housekeep|amenit|comfort/i, BedDouble],
  [/arrival|departure|check.?in|check.?out|stay|booking|group|calendar/i, CalendarClock],
  [/guest|family|vip|occasion|return|language|preference|lost.item/i, Users],
  [/payment|cash|folio|deposit|revenue|refund|tax|profit|invoice|financial|audit/i, Wallet],
  [/service|promise|complaint|recovery|handover|quality|inspection/i, ConciergeBell],
  [/rate|demand|price|channel|night|forecast|occupancy|trend|benchmark/i, ChartNoAxesCombined],
  [/maintenance|asset|electricity|water|contractor|downtime|repair/i, Wrench],
  [/staff|team|employee|shift|training|workload|fatigue|onboard/i, HeartHandshake],
  [/food|menu|kitchen|ingredient|minibar|dining|banquet|retail/i, UtensilsCrossed],
  [/ai|automation|digital twin|anomaly|simulator|command|integration/i, BrainCircuit],
  [/privacy|trust|consent|security|permission|approval/i, ShieldCheck],
  [/qr|key|scan|passport|access/i, QrCode],
  [/local|ecosystem|supplier|sustainab|carbon|route|accessible/i, Globe2],
  [/inventory|stock|supply|purchase|vendor|linen/i, Package],
  [/receipt|invoice|billing|folio/i, Receipt],
  [/accessibility|accessible/i, Accessibility],
  [/sustainab|carbon|green/i, Leaf],
  [/task|workflow|planner|plan|checklist/i, ClipboardCheck],
  [/activity|pulse|monitor|signal/i, Activity],
  [/digital key|key readiness/i, KeyRound]
];

export function getFeatureIcon(name: string): LucideIcon {
  return rules.find(([pattern]) => pattern.test(name))?.[1] ?? Sparkles;
}
