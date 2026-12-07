"use client";

import {useState} from "react";
import Link from "next/link";
import {usePathname} from "next/navigation";
import {BookOpen,ChevronRight,HelpCircle,X} from "lucide-react";

const guides=[
 {match:"/admin/backup",title:"Backup & restore",body:"Create a property JSON backup before major changes. Restore is owner-only, validates the same property and merges records by ID; it does not delete newer records.",steps:["Download and securely store the backup JSON.","Choose a backup belonging to this exact property.","Review the record count and type RESTORE to confirm."]},
 {match:"/admin/guest-access",title:"Room NFC access",body:"Each room URL opens the guest concierge and pre-fills its room number. The link itself does not authenticate the guest.",steps:["Copy the link for the matching room.","Write that URL to the room's NFC tag with an NFC-writing app.","Guest must still verify booking code and registered name before Wi-Fi or room orders."]},
 {match:"/admin",title:"Property control",body:"Manage enabled modules, role permissions, brand appearance, property preferences and guest Wi-Fi settings.",steps:["Only change modules your hotel actually uses.","Keep owner-level credentials private.","Save settings after editing."]},
 {match:"/floor-map",title:"Floor map & calendar",body:"The room map derives occupancy from checked-in reservations and room status from the room record. The calendar shows the next 14 days.",steps:["Filter by floor to narrow the room map.","Tap a room to inspect its current stay.","Switch to Reservation calendar to review room/date overlaps."]},
 {match:"/assistant",title:"Operations Copilot",body:"This page summarizes live property records with transparent rules. It is not yet connected to a generative AI model.",steps:["Ask about arrivals, departures, occupancy, housekeeping or orders.","Review booking overlaps before changing a reservation.","Treat staffing suggestions and unusual-activity signals as prompts for human review."]},
 {match:"/notifications",title:"Notifications",body:"View in-app notification history and unread state. Browser push requires device permission and the server-side push secrets to be configured.",steps:["Allow notifications on this device.","Install HotelOS as a PWA for a more app-like experience.","Use the notification centre to review past events."]},
 {match:"/guest/",title:"Guest concierge",body:"Guests can browse the published menu, add available items and use voice input. Orders are sent only after the stay is verified.",steps:["Use the quick actions for menu, water or juice when available.","Enter room, booking confirmation code and guest name for room service.","Verify the active stay before revealing guest Wi-Fi details."]},
 {match:"/dashboard",title:"Hotel workspace",body:"Your dashboard is filtered by the active property role and permissions. Use the microphone for voice navigation and the top shortcuts for Copilot and the floor map.",steps:["Switch only to roles assigned to your account.","Use room and task actions to update live records.","Offline housekeeping and room-status updates queue locally and sync when you reconnect."]},
];
export default function ContextualHelp(){
 const pathname=usePathname();const [open,setOpen]=useState(false);
 const guide=guides.find(x=>pathname.startsWith(x.match))??{title:"HotelOS help",body:"Use the page controls to manage your current hotel workflow. Access to records depends on your assigned property role.",steps:["Check the active property and role.","Use the page's primary action for its workflow.","Contact the property owner if a permission is missing."]};
 return <div className="context-help-root"><button className="context-help-trigger" onClick={()=>setOpen(v=>!v)} aria-label="Open contextual help" title="Page help">{open?<X size={18}/>:<HelpCircle size={18}/>}<span>Help</span></button>{open&&<aside className="context-help-panel"><header><div><small>HOTELos QUICK GUIDE</small><h3>{guide.title}</h3></div><button onClick={()=>setOpen(false)} aria-label="Close help"><X size={16}/></button></header><p>{guide.body}</p><ol>{guide.steps.map((step,i)=><li key={i}>{step}</li>)}</ol><Link href="/onboarding"><BookOpen size={14}/> Open setup checklist <ChevronRight size={14}/></Link></aside>}</div>;
}
