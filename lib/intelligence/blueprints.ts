import { HOTEL_FEATURES } from "@/lib/intelligence/catalog";

export type BlueprintField = {
  key: string;
  label: string;
  type: "text" | "number" | "date" | "select" | "textarea";
  placeholder?: string;
  options?: string[];
  unit?: string;
};
export type FeatureBlueprint = {
  objective: string;
  metric: string;
  fields: BlueprintField[];
  checklist: string[];
};

const rows: Record<string, [string, string, string, string, string]> = {
  "stay-dna": ["Consent & preference coverage", "Preference category", "Preference value", "Source / confirmed by", "Review date"],
  "occasion-orchestration": ["Upcoming occasions", "Occasion type", "Event date", "Preparation owner", "Guest-approved budget"],
  "quiet-hours-intelligence": ["Quiet-hour compliance", "Quiet hours start", "Quiet hours end", "Channel to suppress", "Exception reason"],
  "accessibility-stay-planner": ["Readiness checks passed", "Accessibility need", "Required room / route setup", "Verified by", "Verification date"],
  "family-stay-mode": ["Family permissions configured", "Family group", "Member / relationship", "Allowed access", "Guardian contact"],
  "guest-language-handoff": ["Language handoffs completed", "Preferred language", "Required department", "Assigned language-capable staff", "Handoff deadline"],
  "preference-confidence-meter": ["Verified preference ratio", "Preference", "Confidence level", "Evidence source", "Last confirmed"],
  "return-guest-briefing": ["Welcome brief readiness", "Previous stay reference", "Relevant preference", "Welcome owner", "Brief due date"],
  "lost-item-return-desk": ["Items awaiting return", "Item description", "Found location", "Claim verification status", "Return method"],
  "guest-promise-tracker": ["Promises on time", "Guest promise", "Accountable owner", "Due date", "Resolution evidence"],
  "room-readiness-prediction": ["Rooms predicted ready", "Room number", "Current housekeeping stage", "Estimated ready time", "Inspection status"],
  "arrival-wave-planner": ["Peak arrivals per hour", "Arrival date", "Expected arrival window", "Group size", "Desk staffing plan"],
  "smart-room-assignment": ["Assignment fit score", "Reservation / guest", "Room type required", "Candidate room", "Readiness verified"],
  "early-check-in-exchange": ["Early check-ins accommodated", "Requested arrival time", "Room readiness time", "Approved by", "Fee / waiver decision"],
  "late-checkout-capacity-map": ["Late checkout capacity", "Room number", "Requested checkout", "Next arrival time", "Housekeeping capacity"],
  "room-move-coordinator": ["Room moves awaiting closure", "Guest / reservation", "Current room", "Destination room", "Move coordinator"],
  "group-arrival-command-sheet": ["Group arrival completion", "Group name", "Arrival wave", "Rooming list status", "Group lead"],
  "digital-key-readiness-tracking": ["Keys ready before arrival", "Room number", "Key credential status", "Device / channel", "Tested at"],
  "express-checkout-correction-window": ["Checkout corrections resolved", "Folio / guest", "Correction category", "Disputed amount", "Review deadline"],
  "out-of-order-room-impact-calculator": ["Room nights unavailable", "Room number", "Block start", "Expected release", "Estimated lost revenue"],
  "promise-to-resolution-clock": ["Average resolution time", "Guest issue", "Promised response time", "Actual resolution time", "Escalation owner"],
  "shift-handover-difference-tracker": ["Unacknowledged handover items", "Outgoing shift", "Incoming shift", "Difference / omission", "Acknowledged by"],
  "service-recovery-playbooks": ["Recovery playbooks completed", "Service failure type", "Recovery action", "Approval required", "Guest follow-up date"],
  "repeat-complaint-detector": ["Repeat complaint clusters", "Complaint category", "Guest / room reference", "Previous occurrence count", "Root-cause owner"],
  "automatic-quality-audit-scheduler": ["Audits completed on schedule", "Audit standard", "Department / area", "Audit due date", "Auditor"],
  "vip-arrival-rehearsal": ["VIP readiness checklist", "Arrival date and time", "Guest / party", "Rehearsal owner", "Final sign-off"],
  "guest-impact-heatmap": ["High-impact open issues", "Affected area", "Guest impact level", "Rooms / guests affected", "Mitigation owner"],
  "department-dependency-board": ["Blocked cross-team tasks", "Dependent task", "Providing department", "Receiving department", "Dependency deadline"],
  "service-recovery-timeline": ["Recovery milestones on time", "Incident reference", "Milestone", "Responsible team", "Completion timestamp"],
  "shift-readiness-score": ["Shift readiness percentage", "Department / shift", "Required coverage", "Open critical tasks", "Supervisor sign-off"],
  "demand-pulse-calendar": ["Forecast demand index", "Stay date", "Expected occupancy", "Local demand driver", "Forecast confidence"],
  "rate-fence-simulator": ["Rate fence scenarios evaluated", "Room / rate plan", "Minimum stay", "Advance purchase window", "Restriction outcome"],
  "smart-room-upgrade-eligibility": ["Eligible upgrade opportunities", "Reservation", "Current room type", "Upgrade room type", "Incremental price"],
  "package-profit-calculator": ["Package contribution margin", "Package name", "Selling price", "Variable fulfilment cost", "Target margin"],
  "abandoned-direct-booking-recovery": ["Recoverable booking value", "Booking reference", "Abandonment stage", "Consent-based follow-up channel", "Recovery owner"],
  "no-show-risk-indicators": ["High-risk arrivals", "Reservation", "Risk indicator", "Deposit / guarantee status", "Review action"],
  "channel-price-parity-monitor": ["Parity exceptions", "Channel", "Public rate observed", "Direct rate", "Observation date"],
  "group-booking-release-alerts": ["Room blocks nearing release", "Group booking", "Release deadline", "Rooms at risk", "Sales owner"],
  "empty-night-opportunity-finder": ["Unsold room nights identified", "Stay date", "Room type", "Demand opportunity", "Approved offer"],
  "explainable-rate-recommendations": ["Recommendations reviewed", "Stay date / room type", "Suggested rate", "Evidence / drivers", "Manager decision"],
  "folio-anomaly-detector": ["Folio exceptions awaiting review", "Folio / room", "Anomaly category", "Expected amount", "Observed amount"],
  "deposit-ageing-radar": ["Overdue deposits", "Reservation", "Deposit due date", "Outstanding amount", "Collection owner"],
  "cashier-shift-reconciliation": ["Cashier variance", "Cashier / shift", "Expected cash", "Counted cash", "UPI / card settlement"],
  "approval-matrix-simulator": ["Approvals routed correctly", "Transaction type", "Amount threshold", "Required approver role", "Test outcome"],
  "night-audit-rehearsal": ["Night audit checks passed", "Business date", "Unposted charges", "Open folios", "Audit operator"],
  "tax-change-preview": ["Tax scenarios validated", "Tax category", "Current rate", "Proposed rate", "Effective date"],
  "profit-per-occupied-room": ["Profit per occupied room", "Business date / period", "Room revenue", "Departmental cost", "Occupied room count"],
  "vendor-invoice-matching": ["Invoices matched automatically", "Vendor", "Invoice reference", "Purchase order amount", "Invoice amount"],
  "guest-refund-tracker": ["Refunds within SLA", "Guest / folio", "Refund reason", "Refund amount", "Approval / settlement status"],
  "financial-close-evidence-pack": ["Close evidence completeness", "Business date", "Evidence category", "Responsible reviewer", "Evidence reference"],
  "cleaning-route-optimiser": ["Cleaning route completion", "Assigned attendant", "Start area / room", "Stop sequence", "Target completion time"],
  "linen-circulation-ledger": ["Linen loss / variance", "Linen type", "Issued quantity", "Returned quantity", "Laundry batch"],
  "amenity-consumption-forecast": ["Amenity forecast accuracy", "Amenity SKU", "Current stock", "Expected occupied rooms", "Reorder threshold"],
  "preventive-maintenance-calendar": ["Preventive jobs on schedule", "Asset / room", "Maintenance task", "Due date", "Technician"],
  "qr-asset-passport": ["Assets with verified passports", "Asset tag / QR", "Asset category", "Last service date", "Next inspection"],
  "electricity-and-water-anomaly-alerts": ["Utility anomalies detected", "Meter / zone", "Baseline consumption", "Observed consumption", "Observation period"],
  "room-comfort-monitoring": ["Rooms within comfort range", "Room number", "Comfort parameter", "Observed value", "Target range"],
  "cleaning-safety-records": ["Safety checks completed", "Area / room", "Safety checklist item", "Chemical / equipment reference", "Supervisor verification"],
  "contractor-arrival-workflow": ["Contractor visits cleared", "Contractor / company", "Work order", "Arrival window", "Site escort"],
  "maintenance-downtime-forecast": ["Downtime risk hours", "Asset / system", "Failure signal", "Predicted downtime window", "Mitigation action"],
  "staff-skill-coverage-matrix": ["Critical skills covered", "Department / shift", "Required skill", "Available qualified staff", "Coverage gap"],
  "micro-training-during-handovers": ["Training completions", "Training topic", "Shift / department", "Coach", "Competency check"],
  "fair-shift-preference-planner": ["Shift preferences accommodated", "Employee", "Preferred shift", "Assigned shift", "Constraint / reason"],
  "new-employee-guided-onboarding": ["Onboarding tasks completed", "New employee", "Onboarding milestone", "Buddy / manager", "Due date"],
  "employee-recognition-journal": ["Recognition entries this period", "Employee / team", "Contribution", "Recognition category", "Recognition date"],
  "workload-fairness-monitor": ["Workload balance score", "Employee / role", "Assigned task hours", "Team average hours", "Review period"],
  "cross-department-training-exchange": ["Cross-trained employees", "Home department", "Host department", "Training skill", "Sign-off status"],
  "staff-transport-coordination": ["Staff trips coordinated", "Employee / shift", "Pickup point", "Drop point", "Transport provider"],
  "fatigue-aware-scheduling-prompts": ["Fatigue prompts reviewed", "Employee / shift", "Consecutive work days", "Rest interval", "Supervisor action"],
  "anonymous-team-pulse-checks": ["Team pulse response rate", "Department", "Pulse topic", "Response window", "Action owner"],
  "room-service-delivery-prediction": ["Orders delivered within estimate", "Order reference", "Kitchen acceptance time", "Predicted delivery time", "Actual delivery time"],
  "dietary-cross-contact-approval": ["Dietary controls verified", "Order / guest", "Dietary requirement", "Cross-contact control", "Kitchen approver"],
  "menu-profitability-analytics": ["Menu contribution margin", "Menu item", "Selling price", "Ingredient cost", "Units sold"],
  "ingredient-substitution-approval": ["Substitutions approved before service", "Menu item", "Original ingredient", "Proposed substitute", "Guest approval status"],
  "banquet-production-planner": ["Banquet production readiness", "Event / function", "Guest count", "Production station", "Service deadline"],
  "minibar-scan-and-reconcile": ["Minibar variance", "Room / minibar", "Item SKU", "Opening quantity", "Closing quantity"],
  "in-room-retail-marketplace": ["In-room retail conversion", "Product / offer", "Display room / channel", "Selling price", "Available quantity"],
  "kitchen-food-waste-diary": ["Food waste per cover", "Ingredient / dish", "Waste weight", "Waste reason", "Covers served"],
  "multilingual-menu-studio": ["Menu translations approved", "Menu item", "Target language", "Translation reviewer", "Approval status"],
  "private-dining-occasion-planner": ["Private dining events confirmed", "Occasion / guest", "Event date", "Guest count", "Setup owner"],
  "complete-hotel-command-timeline": ["Critical events acknowledged", "Event / signal", "Source department", "Event timestamp", "Incident commander"],
  "operational-what-if-simulator": ["Scenarios evaluated", "Scenario name", "Input assumption", "Expected operational impact", "Decision owner"],
  "exception-first-dashboard": ["Critical exceptions open", "Exception category", "Affected department", "Severity", "Escalation deadline"],
  "property-digital-twin": ["Property assets mapped", "Building zone / asset", "Operational state", "Last verified", "Data source"],
  "drag-and-drop-automation-builder": ["Automations passing tests", "Automation name", "Trigger event", "Action sequence", "Test result"],
  "integration-health-centre": ["Integrations healthy", "Integration name", "Last successful sync", "Error count", "Support owner"],
  "duplicate-guest-data-detector": ["Duplicate profiles resolved", "Profile pair reference", "Match signals", "Confidence score", "Merge reviewer"],
  "ai-shift-briefing": ["Briefing actions acknowledged", "Department / shift", "Briefing period", "Critical highlights", "Briefing owner"],
  "natural-language-report-builder": ["Reports generated this period", "Report question", "Data scope", "Output format", "Requested by"],
  "explainable-anomaly-cards": ["Anomalies explained and closed", "Anomaly reference", "Observed deviation", "Likely contributing factor", "Reviewer decision"],
  "local-experience-marketplace": ["Local experiences verified", "Experience / supplier", "Guest interest category", "Commission / price", "Partner verification date"],
  "accessible-hotel-route-map": ["Accessible routes verified", "Origin / destination", "Accessibility requirement", "Route barrier", "Last verified"],
  "sustainability-stay-choices": ["Guest sustainability choices", "Stay / room", "Choice offered", "Guest selection", "Estimated resource saving"],
  "carbon-per-stay-estimator": ["Carbon per occupied room night", "Stay period", "Energy emissions", "Water / waste emissions", "Occupied room nights"],
  "local-supplier-tracking": ["Local procurement share", "Supplier", "Product category", "Local sourcing distance", "Purchase value"],
  "multi-property-sop-library": ["SOPs reviewed across properties", "SOP title / version", "Property scope", "Review owner", "Next review date"],
  "new-hotel-opening-planner": ["Opening milestones completed", "Opening workstream", "Milestone", "Responsible owner", "Target opening date"],
  "renovation-guest-impact-planner": ["Guest-impact mitigations ready", "Renovation zone", "Affected rooms / services", "Noise / access window", "Mitigation owner"],
  "owner-portfolio-benchmarking": ["Portfolio KPI coverage", "Property / period", "Occupancy", "Average daily rate", "Revenue per available room"],
  "guest-privacy-and-trust-centre": ["Privacy requests within SLA", "Request type", "Guest / profile reference", "Consent / legal basis", "Response deadline"]
};

const objectives: Record<string, string> = {
  "guest-intelligence": "Protect guest trust while making preferences, commitments and personalisation actionable.",
  "arrival-departure": "Coordinate room inventory, timing and guest movement using verified readiness signals.",
  "service-quality": "Make service commitments measurable, owned and closed with evidence.",
  "revenue-intelligence": "Support commercial decisions with transparent assumptions and manager review.",
  "financial-intelligence": "Reconcile money movement and financial controls without silently changing ledger facts.",
  "housekeeping-facilities": "Keep rooms, assets, utilities and safety checks ready for guest use.",
  "hr-team": "Plan a capable, fairly scheduled team and keep training and wellbeing visible.",
  "food-retail": "Connect safe food preparation, menu economics and guest-facing retail operations.",
  "ai-automation": "Make automation observable, explainable and subject to human approval.",
  "future-ecosystem": "Extend property operations responsibly across local partners and multiple properties."
};

export function getFeatureBlueprint(slug: string): FeatureBlueprint {
  const feature = HOTEL_FEATURES.find((item) => item.slug === slug);
  const values = rows[slug];
  if (!feature || !values) {
    return { objective: "Capture a traceable operational workflow.", metric: "Open work items", fields: [], checklist: ["Assign an accountable owner", "Record supporting evidence", "Review and close the workflow"] };
  }
  const [metric, a, b, c, d] = values;
  const field = (label: string, key: string): BlueprintField => ({
    key,
    label,
    type: /date|time|deadline|window|period|due|arrival|departure|opening|reviewed|verified|timestamp/i.test(label) ? "date" :
      /amount|price|cost|revenue|quantity|count|score|rate|occupancy|margin|weight|hours|rooms|confidence|distance|value|emissions|covers|days|interval|percentage|index|budget|deposit|cash|variance|forecast|stock|consumption|price|ADR|RevPAR/i.test(label) ? "number" : "text",
    placeholder: "Enter " + label.toLowerCase()
  });
  const fields = [field(a, "input_a"), field(b, "input_b"), field(c, "input_c"), field(d, "input_d")];
  return { objective: objectives[feature.suiteKey] ?? "Capture a traceable operational workflow.", metric, fields, checklist: ["Confirm the source data before acting", "Assign one accountable owner and a due date", "Record the decision and supporting evidence"] };
}

export type FeatureSignal = { label: string; value: number; unit: string; interpretation: string } | null;
export function getFeatureSignal(slug: string, values: Record<string, unknown>): FeatureSignal {
  const n = (key: string) => {
    const value = Number(values[key]);
    return Number.isFinite(value) ? value : null;
  };
  const ratio = (top: number, bottom: number) => bottom > 0 ? top / bottom : null;
  const round = (value: number, digits = 2) => Number(value.toFixed(digits));
  const rules: Record<string, () => FeatureSignal> = {
    "package-profit-calculator": () => { const p=n("input_a"), c=n("input_b"); if(p===null||c===null||p<=0)return null; const profit=p-c;return {label:"Estimated contribution",value:round(profit),unit:"₹",interpretation:profit>=0?"Positive contribution before fixed overheads":"Package is priced below its variable fulfilment cost"}; },
    "profit-per-occupied-room": () => { const r=n("input_a"),c=n("input_b"),o=n("input_c");const v=r!==null&&c!==null&&o!==null?ratio(r-c,o):null;return v===null?null:{label:"Profit per occupied room",value:round(v),unit:"₹ / occupied room",interpretation:v>=0?"Positive operating contribution on entered inputs":"Entered departmental cost exceeds room revenue"}; },
    "menu-profitability-analytics": () => { const p=n("input_a"),c=n("input_b");if(p===null||c===null||p<=0)return null;const margin=(p-c)/p*100;return {label:"Item contribution margin",value:round(margin),unit:"%",interpretation:margin>=0?"Positive item contribution before overheads":"Ingredient cost exceeds selling price"}; },
    "carbon-per-stay-estimator": () => { const e=n("input_a"),w=n("input_b"),rooms=n("input_c");const v=e!==null&&w!==null&&rooms!==null?ratio(e+w,rooms):null;return v===null?null:{label:"Carbon per occupied room night",value:round(v,3),unit:"kg CO₂e / room night",interpretation:"Calculated from the emissions and room-night values entered"}; },
    "cashier-shift-reconciliation": () => { const expected=n("input_a"),counted=n("input_b");if(expected===null||counted===null)return null;const v=counted-expected;return {label:"Cash variance",value:round(v),unit:"₹",interpretation:v===0?"Cash count matches expected cash":v>0?"Cash overage needs review":"Cash shortage needs review"}; },
    "vendor-invoice-matching": () => { const po=n("input_c"),invoice=n("input_d");if(po===null||invoice===null)return null;const v=invoice-po;return {label:"Invoice vs PO variance",value:round(v),unit:"₹",interpretation:v===0?"Invoice matches the purchase order amount":"Amount differs from the purchase order; review before approval"}; },
    "linen-circulation-ledger": () => { const issued=n("input_b"),returned=n("input_c");if(issued===null||returned===null)return null;const v=issued-returned;return {label:"Unreturned linen",value:round(v),unit:"items",interpretation:v>0?"Linen remains outstanding for reconciliation":v<0?"Returned quantity exceeds issue quantity; verify counts":"Issue and return quantities match"}; },
    "kitchen-food-waste-diary": () => { const waste=n("input_b"),covers=n("input_d");const v=waste!==null&&covers!==null?ratio(waste,covers):null;return v===null?null:{label:"Food waste per cover",value:round(v,3),unit:"entered weight unit / cover",interpretation:"Use a consistent weight unit for every diary entry"}; },
    "workload-fairness-monitor": () => { const hours=n("input_c"),average=n("input_d");if(hours===null||average===null)return null;const v=hours-average;return {label:"Workload vs team average",value:round(v),unit:"hours",interpretation:Math.abs(v)<1?"Close to the entered team average":v>0?"Above the entered team average; review distribution":"Below the entered team average"}; },
    "electricity-and-water-anomaly-alerts": () => { const base=n("input_b"),observed=n("input_c");const v=base!==null&&observed!==null?ratio(observed-base,base):null;return v===null?null:{label:"Consumption variance",value:round(v*100),unit:"%",interpretation:v>0.1?"Consumption is over 10% above baseline; investigate":v<-.1?"Consumption is over 10% below baseline; verify meter and occupancy":"Consumption is within 10% of baseline"}; },
    "tax-change-preview": () => { const current=n("input_b"),proposed=n("input_c");if(current===null||proposed===null)return null;const v=proposed-current;return {label:"Tax rate change",value:round(v),unit:"percentage points",interpretation:v>0?"Proposed rate is higher":v<0?"Proposed rate is lower":"No rate change"}; },
    "owner-portfolio-benchmarking": () => { const occ=n("input_c"),adr=n("input_d");const v=occ!==null&&adr!==null?ratio(occ*adr,100):null;return v===null?null:{label:"Calculated RevPAR",value:round(v),unit:"₹",interpretation:"Derived from the entered occupancy percentage and ADR"}; }
  };
  return rules[slug]?.() ?? null;
}
