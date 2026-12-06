"use client";
import Link from "next/link";
import {useRef,useState} from "react";
import {HOTEL_SUITES} from "@/lib/intelligence/catalog";
import {motion,useReducedMotion,useScroll,type Variants} from "framer-motion";
import * as LucideIcons from "lucide-react";
import type {LucideIcon} from "lucide-react";
import {ArrowRight,ArrowUpRight,BarChart3,BedDouble,CalendarCheck,Check,ChevronRight,ClipboardCheck,ClipboardList,ChartNoAxesCombined,Clock3,DoorOpen,House,KeyRound,LayoutDashboard,Menu,ShieldCheck,Sparkles,Users,WalletCards,Wrench,X,Building2,ConciergeBell} from "lucide-react";
const rise:Variants={hidden:{opacity:0,y:25},show:{opacity:1,y:0,transition:{duration:.65,ease:"easeOut"}}};
const stagger:Variants={hidden:{},show:{transition:{staggerChildren:.1}}};
const widgetIconNames = ["BedDouble","CalendarDays","DoorOpen","KeyRound","Users","UserRound","UserCheck","UserCog","House","Hotel","Building2","ConciergeBell","BellRing","MessageCircle","MessagesSquare","Mail","Phone","Contact","ClipboardList","ClipboardCheck","ListChecks","CalendarCheck","CalendarClock","Clock","Timer","AlarmClock","Wallet","WalletCards","CreditCard","Receipt","Banknote","ChartNoAxesCombined","ChartPie","ChartBar","TrendingUp","TrendingDown","Activity","Gauge","CircleDollarSign","PiggyBank","BadgeIndianRupee","FileText","Files","FolderOpen","Download","Upload","Database","Cloud","Globe","MapPin","Map","Navigation","Route","Car","Utensils","Coffee","CookingPot","ChefHat","Soup","Wine","ShoppingBasket","Package","Boxes","Warehouse","Truck","Tags","Barcode","ScanLine","Wrench","Hammer","Screwdriver","Plug","Zap","Lightbulb","Sparkles","WandSparkles","BrainCircuit","Bot","Workflow","GitBranch","Network","Shield","ShieldCheck","LockKeyhole","Fingerprint","Key","Settings","SlidersHorizontal","Filter","Search","Command","LayoutDashboard","PanelsTopLeft","Grid3X3","Monitor","Smartphone","Tablet","Laptop","Printer","QrCode","Ticket","BadgeCheck","Award","Star","HeartHandshake","ClipboardPen","BookOpen","GraduationCap","Megaphone","Radio","Rss","Send","Plane","Luggage","Bath","DoorClosed","Bed","CalendarHeart","ChartLine","FileSpreadsheet","CircleHelp","LifeBuoy","RefreshCw"];
const widgetIcons = widgetIconNames.map((name) => (LucideIcons as unknown as Record<string,LucideIcon>)[name]).filter(Boolean);
const featureRows=[
[
["Reservations & stays","Manage arrivals, departures, room changes, extensions and cancellations.",CalendarCheck],
["Front desk","Check-ins, check-outs, room assignment, guest folios and walk-ins.",DoorOpen],
["Housekeeping","Live room status, cleaning queues, inspections and staff assignments.",House],
["Guest experience","Guest profiles, preferences, requests and in-stay services.",ConciergeBell],
["Property insights","Occupancy, revenue, collections, outstanding balances and reports.",BarChart3],
["Team & permissions","Role-specific workspaces with clear access and accountability.",ShieldCheck],
["Inventory & maintenance","Track stock, vendors, purchase requests and maintenance jobs.",Wrench],
["Property customization","Customize modules, navigation, brand colors and team permissions.",Building2]
],
[
["Room & rate plans","Build room types, rate rules, seasonal pricing and availability.",BedDouble],
["Guest communication","Keep messages, special requests and service updates together.",Users],
["Booking channels","Coordinate direct bookings, walk-ins and channel reservations.",CalendarCheck],
["Billing & folios","Track guest charges, deposits, invoices and checkout balances.",WalletCards],
["Night audit","Review daily totals, close business dates and reconcile activity.",ClipboardCheck],
["Vendor management","Organize suppliers, purchase orders and delivery records.",Building2],
["Maintenance desk","Assign repair jobs, track priority and return rooms to service.",Wrench],
["Reports & exports","Create operational summaries and export property data.",LayoutDashboard]
]
] as const;
export default function LandingPage(){
 const [menuOpen,setMenuOpen]=useState(false);const reduceMotion=useReducedMotion();const workflowRef=useRef<HTMLElement>(null);const {scrollYProgress}=useScroll({target:workflowRef,offset:["start 72%","end 35%"]});
 return <main className="tm-landing">
 <div className="tm-noise" aria-hidden="true"/>
 <header className="tm-nav">
  <Link href="/" className="tm-logo"><span className="tm-logo-mark"><Building2 size={19}/></span><span>hotelOS<span className="tm-dot">.</span></span></Link>
  <nav className={menuOpen?"tm-nav-links is-open":"tm-nav-links"}><a href="#platform" onClick={()=>setMenuOpen(false)}>Platform</a><a href="#workflow" onClick={()=>setMenuOpen(false)}>How it works</a><a href="#teams" onClick={()=>setMenuOpen(false)}>For every team</a></nav>
  <div className="tm-nav-actions"><Link href="/login" className="tm-login">Sign in</Link><Link href="/signup" className="tm-nav-cta">Start 3-day trial <ArrowUpRight size={15}/></Link></div>
  <button className="tm-menu-toggle" aria-label="Toggle menu" onClick={()=>setMenuOpen(v=>!v)}>{menuOpen?<X/>:<Menu/>}</button>
 </header>
 <section className="tm-hero">
  <div className="tm-hero-glow tm-glow-one"/><div className="tm-hero-glow tm-glow-two"/>
  <div className="tm-hero-grid">
   <motion.div className="tm-hero-copy" initial="hidden" animate="show" variants={stagger}>
    <motion.div variants={rise} className="tm-kicker"><span className="tm-kicker-pulse"/> THE HOTEL OPERATING SYSTEM <span className="tm-kicker-line"/></motion.div>
    <motion.h1 variants={rise}>Every stay.<br/><em>Beautifully in sync.</em></motion.h1>
    <motion.p variants={rise} className="tm-hero-sub">One connected workspace for reservations, rooms, front desk, housekeeping, guest experience and the people who make every stay memorable.</motion.p>
    <motion.div variants={rise} className="tm-hero-buttons"><Link href="/signup" className="tm-primary-btn">Start your 3-day trial <ArrowRight size={17}/></Link><a href="#platform" className="tm-play-btn"><span className="tm-play-icon">↓</span> Explore the platform</a></motion.div>
    <motion.div variants={rise} className="tm-trust-row"><span><Check size={14}/> Built for real hotel operations</span><span><ShieldCheck size={14}/> Property-level data protection</span></motion.div>
   </motion.div>
   <motion.div className="tm-hero-visual" initial={reduceMotion?"show":"hidden"} animate="show" variants={rise}>
    <div className="tm-orbit tm-orbit-a"/><div className="tm-orbit tm-orbit-b"/>
    <motion.div className="tm-float-tag tm-tag-orders" animate={reduceMotion?{}:{y:[0,-8,0]}} transition={{duration:4.7,repeat:Infinity,ease:"easeInOut"}}><span className="tm-tag-icon rose"><KeyRound size={17}/></span><span><b>Arrivals ready</b><small>Guest welcome, prepared</small></span><i>↗</i></motion.div>
    <motion.div className="tm-float-tag tm-tag-kitchen" animate={reduceMotion?{}:{y:[0,8,0]}} transition={{duration:4.2,repeat:Infinity,ease:"easeInOut"}}><span className="tm-tag-icon gold"><House size={17}/></span><span><b>Rooms in sync</b><small>Live housekeeping status</small></span><span className="tm-live-dot"/></motion.div>
    <div className="tm-dashboard-card">
     <div className="tm-dash-top"><div><span className="tm-mini-brand">hotelOS<span>.</span></span><small>PROPERTY OVERVIEW</small></div><span className="tm-live-badge"><i/> LIVE WORKSPACE</span></div>
     <div className="tm-dash-greeting"><div><small>GOOD MORNING</small><h3>Your property,<br/>in perfect rhythm.</h3></div><div className="tm-dash-avatar">H</div></div>
     <div className="tm-metric-grid"><div className="tm-metric"><span>Occupancy</span><b>86%</b><small className="up">↑ 8.4% this week</small><i className="tm-spark"><u/><u/><u/><u/><u/><u/><u/></i></div><div className="tm-metric"><span>Arrivals today</span><b>24</b><small>6 check-ins pending</small><i className="tm-spark second"><u/><u/><u/><u/><u/><u/><u/></i></div></div>
     <div className="tm-dash-bottom"><div className="tm-order-head"><b>Today's activity</b><small>VIEW OPERATIONS ↗</small></div><div className="tm-order-line"><span>ROOM 204</span><b>Guest arrival</b><i className="green">READY</i></div><div className="tm-order-line"><span>FLOOR 3</span><b>Room inspection</b><i className="amber">IN REVIEW</i></div></div>
    </div>
    <div className="tm-float-mini"><span>✦</span> ONE PROPERTY. EVERY DETAIL CONNECTED.</div>
   </motion.div>
  </div>
  <div className="tm-hero-foot"><span>PROPERTY OPERATIONS</span><i/><span>GUEST EXPERIENCE</span><i/><span>TEAM CLARITY</span><i/><span>BUILT TO GROW</span></div>
 </section>
 <section className="tm-platform" id="platform"><div className="tm-section-heading"><span className="tm-eyebrow">THE COMPLETE PROPERTY WORKSPACE</span><h2>Less switching.<br/><em>More hospitality.</em></h2><p>Bring the moving parts of your hotel into one thoughtful system. Each team sees the work that matters, while owners and managers keep the full picture.</p></div>
  <div className="tm-feature-rails" aria-label="HotelOS platform features">
   {featureRows.map((row,rowIndex)=><div className={`tm-feature-rail tm-feature-rail-${rowIndex+1}`} key={rowIndex}>
    <div className="tm-feature-track">
     {[...row,...row].map(([title,desc,Icon],i)=><Link href="/intelligence" key={`${rowIndex}-${i}`} className="tm-feature-card-link" aria-label={`Explore ${title} in HotelOS intelligence`} tabIndex={i>=row.length?-1:0}><motion.article className="tm-feature-card" whileHover={{y:-8,scale:1.025}} transition={{type:"spring",stiffness:260,damping:18}} aria-hidden={i>=row.length}>
      <div className="tm-feature-top"><span className={"tm-feature-icon "+(["gold","blue","green","pink","wine","dark"][i%6])}><Icon size={20}/></span><small>0{(i%8)+1}</small></div><h3>{title}</h3><p>{desc}</p><ChevronRight className="tm-feature-arrow" size={17}/>
     </motion.article></Link>)}
    </div>
   </div>)}
  </div>
  <div className="tm-rail-note"><span className="tm-rail-live"/> 16 platform highlights <i/> 100 connected intelligence widgets <i/> Built around every stay</div>
  <div className="tm-intelligence-action"><Link href="/intelligence">Explore all 100 intelligence workflows <ArrowRight size={16}/></Link></div>
 </section>
 <section className="tm-widget-launchpad" id="all-widgets"><div className="tm-widget-heading"><span className="tm-eyebrow">YOUR HOTELOS CONTROL CENTRE</span><h2>100 connected<br/><em>hotel widgets.</em></h2><p>Har feature ka apna workspace hai. Kisi bhi widget ko open karke uska data, ownership, priority aur progress manage karein.</p><div className="tm-widget-count"><b>100</b><span>LIVE WORKSPACE SHORTCUTS</span><i/> <b>10</b><span>CONNECTED SUITES</span></div></div><div className="tm-widget-suite-grid">{HOTEL_SUITES.map((suite,si)=><section className="tm-widget-suite" key={suite.key}><div className="tm-widget-suite-head"><span>0{si+1}</span><div><b>{suite.title}</b><small>{suite.description}</small></div><i>{suite.features.length} widgets</i></div><div className="tm-widget-cards">{suite.features.map((feature,fi)=><Link href={"/intelligence/"+feature.slug} className="tm-widget-card" key={feature.slug}><span className="tm-widget-no">{String(feature.number).padStart(2,"0")}</span><motion.span className="tm-widget-spark tm-widget-icon-wrap" whileHover={reduceMotion?{}:{rotate:[0,-10,10,0],scale:1.12}}><>{(()=>{const Icon=widgetIcons[(feature.number-1)%widgetIcons.length]??Sparkles;return <Icon size={20} strokeWidth={2.2}/>})()}</></motion.span><b>{feature.name}</b><small>{feature.description}</small><span className="tm-widget-open">Open workspace <ArrowUpRight size={13}/></span></Link>)}</div></section>)}</div><div className="tm-widget-bottom"><Link href="/intelligence">Open full Intelligence Centre <ArrowRight size={16}/></Link><small>Widgets open real HotelOS workspaces; access is controlled by your property role and module settings.</small></div></section>
 <section className="tm-showcase" id="workflow" ref={workflowRef}><div className="tm-showcase-inner"><div className="tm-showcase-copy"><span className="tm-eyebrow">FROM ARRIVAL TO CHECK-OUT</span><h2>A smoother stay<br/><em>starts behind the scenes.</em></h2><p>HotelOS connects the guest journey with the daily work of your property. Teams stay aligned, handovers stay visible and nothing important gets buried in a chat.</p><div className="tm-flow-progress" aria-label="Five steps, progress fills as you scroll"><motion.span style={{scaleX:scrollYProgress,transformOrigin:"left"}}/></div><div className="tm-flow-list tm-flow-five"><motion.div whileHover={reduceMotion?{}:{x:6}}><span className="tm-flow-icon"><CalendarCheck size={18}/></span><i>01</i><b>Set up your property</b><small>Add rooms, rates, services and your team in one guided workspace.</small></motion.div><motion.div whileHover={reduceMotion?{}:{x:6}}><span className="tm-flow-icon"><ClipboardList size={18}/></span><i>02</i><b>Manage reservations</b><small>Keep bookings, guest details and arrival plans together.</small></motion.div><motion.div whileHover={reduceMotion?{}:{x:6}}><span className="tm-flow-icon"><KeyRound size={18}/></span><i>03</i><b>Welcome every guest</b><small>Coordinate check-in, room assignment and guest requests.</small></motion.div><motion.div whileHover={reduceMotion?{}:{x:6}}><span className="tm-flow-icon"><Sparkles size={18}/></span><i>04</i><b>Run daily operations</b><small>Connect housekeeping, front desk, kitchen and maintenance teams.</small></motion.div><motion.div whileHover={reduceMotion?{}:{x:6}}><span className="tm-flow-icon"><ChartNoAxesCombined size={18}/></span><i>05</i><b>Review and improve</b><small>Follow performance, reconcile activity and plan what comes next.</small></motion.div></div><Link href="/signup" className="tm-text-link">Start your trial <ArrowRight size={15}/></Link></div>
  <div className="tm-phone-stage"><div className="tm-phone-glow"/><div className="tm-phone"><div className="tm-phone-notch"/><div className="tm-phone-screen"><div className="tm-phone-cover"><span>WELCOME TO</span><b>The Grand<br/>Meridian</b><small>YOUR STAY, THOUGHTFULLY HOSTED</small></div><div className="tm-phone-body"><div className="tm-phone-welcome"><b>Good evening, Alex</b><small>Your room is ready. Enjoy every moment.</small></div><div className="tm-food-card"><div className="tm-food-art"><BedDouble size={24}/></div><span><b>Deluxe King Room</b><small>Room 204 · 2 nights</small><strong>READY</strong></span></div><div className="tm-food-card"><div className="tm-food-art art-two"><ConciergeBell size={24}/></div><span><b>Need anything?</b><small>Request service or assistance</small><strong>GUEST SERVICES</strong></span></div><div className="tm-phone-cart"><span>Guest assistance</span><b>Request help <ArrowUpRight size={12}/></b></div></div></div></div><div className="tm-scan-chip"><Clock3 size={17}/><span><b>Every handover, visible</b><small>One shared operational timeline</small></span></div><div className="tm-sync-chip"><i/> Guest request routed to the right team</div></div>
 </div></section>
 <section className="tm-demo-band" id="teams"><div><span className="tm-eyebrow">ONE SYSTEM. CLEAR RESPONSIBILITY.</span><h2>Made for every<br/><em>corner of the hotel.</em></h2><p>Front desk, housekeeping, finance, maintenance and leadership work from one connected source of truth—with permissions that keep each workspace focused.</p><Link href="/login" className="tm-light-btn">Open HotelOS <ArrowRight size={16}/></Link></div><div className="tm-demo-art"><div className="tm-demo-ring"/><div className="tm-demo-screen"><div className="tm-demo-screen-top"><span>HOTEL<span style={{color:"#a18456"}}>OS</span></span><span>TEAM WORKSPACE</span></div><div className="tm-demo-food"><Building2 size={54}/></div><h3>One property.<br/>Every team connected.</h3><div className="tm-demo-pills"><span>Front desk</span><span>Housekeeping</span><span>Finance</span></div><div className="tm-demo-dish"><span><ShieldCheck size={23}/></span><div><b>Role-based access</b><small>Clear permissions. Confident teams.</small></div><strong>✓</strong></div></div><div className="tm-demo-sticker"><Sparkles size={14}/> Your property, your way</div></div></section>
 <section className="tm-trial-cta"><div className="tm-trial-copy"><span className="tm-eyebrow">YOUR PROPERTY, YOUR PACE</span><h2>Three days to see<br/><em>everything in sync.</em></h2><p>Explore the full HotelOS workspace with a 3-day trial. No payment gateway is required to get started.</p><div className="tm-trial-points"><span>✓ Full hotel operations workspace</span><span>✓ Owner control room & team roles</span><span>✓ Trial access ends automatically after 3 days</span></div></div><div className="tm-trial-action"><strong>03</strong><small>DAYS · FREE TRIAL</small><Link href="/signup" className="tm-primary-btn">Create your hotel workspace <ArrowRight size={16}/></Link><Link href="/login" className="tm-login-alt">Already have an account? Sign in</Link></div></section><footer className="tm-footer"><Link href="/" className="tm-logo"><span className="tm-logo-mark"><Building2 size={17}/></span><span>hotelOS<span className="tm-dot">.</span></span></Link><span>Hospitality, in perfect rhythm.</span><div><Link href="/login">Sign in</Link><a href="#platform">Platform</a><a href="#workflow">How it works</a></div><span>© {new Date().getFullYear()} HotelOS</span></footer>
 </main>;
}
