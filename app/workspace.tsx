"use client";
import {
  calculate,
  conflicts,
  dependencyEdges,
  proposeSchedule,
  type Activity,
  type Line,
} from "@/lib/engine";
import { formatMinor, minorUnits } from "@/lib/money";
import { quoteTemplates } from "@/lib/templates";
import { localInstant } from "@/lib/time";
import {
  ArrowRight,
  ArrowUpRight,
  Bell,
  Calendar,
  CalendarDays,
  Check,
  ChevronDown,
  ClipboardList,
  Columns3,
  Download,
  FileText,
  FolderOpen,
  History,
  LayoutDashboard,
  LogOut,
  Menu,
  PanelLeft,
  Plus,
  Search,
  Settings,
  SlidersHorizontal,
  TriangleAlert,
  UserRound,
  Users,
  Wallet,
} from "lucide-react";
import React, { useState } from "react";
import Attachments from "./attachments";
import BudgetChart from "./budget-chart";
import AccessibleDialog from "./dialog";
import TimelineSortable from "./timeline-sortable";
import VendorTable from "./vendor-table";
type Row = {
  id: string;
  kind: string;
  data: Record<string, unknown>;
  createdAt: Date;
};
type Event = {
  id: string;
  name: string;
  date: string;
  timezone: string;
  venue: string;
  currency: string;
  guests: number;
  adults: number;
  children: number;
  budget: number;
  archived?: boolean;
};
type Initial = {
  event: Event;
  events: Event[];
  workspace: string;
  demo: boolean;
  user: string;
  role: string;
  records: Row[];
};
const groups = [
  [
    "WORKSPACE",
    ["Overview", LayoutDashboard],
    ["Vendors", Users],
    ["Quotes", FileText],
    ["Comparison", Columns3],
    ["Simulator", SlidersHorizontal],
  ],
  [
    "PLANNING",
    ["Budget", Wallet],
    ["Payments", Calendar],
    ["Timeline", CalendarDays],
    ["Conflicts", TriangleAlert],
    ["Coordination", ClipboardList],
  ],
  [
    "RESOURCES",
    ["Documents", FolderOpen],
    ["Activity", History],
    ["Settings", Settings],
    ["Account", UserRound],
  ],
] as const;
const href = (s: string) => (s === "Overview" ? "/" : "/" + s.toLowerCase());
const str = (v: unknown) => String(v ?? "");
export default function Workspace({
  initial,
  section,
  detailId,
  signedIn = false,
}: {
  initial: Initial | null;
  section: string;
  detailId?: string;
  signedIn?: boolean;
}) {
  const [collapsed, setCollapsed] = useState(false),
    [drawer, setDrawer] = useState(false),
    [search, setSearch] = useState(""),
    [searchOpen, setSearchOpen] = useState(false),
    [notice, setNotice] = useState(false),
    [modal, setModal] = useState<string | null>(null),
    [editing, setEditing] = useState<Row | null>(null),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false),
    [count, setCount] = useState(initial?.event.guests ?? 117),
    [view, setView] = useState("Agenda");
  const [fields, setFields] = useState<Record<string, string>>({});
  const [lines, setLines] = useState<Line[]>([]);
  const [quoteOptions, setQuoteOptions] = useState<Record<string, boolean>>({});
  const [compareCategory, setCompareCategory] = useState("");
  const [includeContacts, setIncludeContacts] = useState(false);
  const [briefVendor, setBriefVendor] = useState("");
  const [printReport, setPrintReport] = useState<string | null>(null);
  const [zoom, setZoom] = useState(100);
  const [preview, setPreview] = useState<ReturnType<
    typeof proposeSchedule
  > | null>(null);
  const [scenarioAdults, setScenarioAdults] = useState(
      initial?.event.adults ?? 105,
    ),
    [scenarioChildren, setScenarioChildren] = useState(
      initial?.event.children ?? 12,
    ),
    [scenarioHours, setScenarioHours] = useState(5);
  const [onboard, setOnboard] = useState(false);
  React.useEffect(() => {
    if (
      !initial &&
      (signedIn || new URLSearchParams(location.search).has("onboarding"))
    )
      setOnboard(true);
  }, [initial, signedIn]);
  async function createFirst(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const guests = Number(f.get("guests"));
    const res = await fetch("/api/workspace", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "createEvent",
        data: {
          name: f.get("name"),
          date: f.get("date"),
          timezone: f.get("timezone"),
          venue: f.get("venue"),
          currency: f.get("currency"),
          guests,
          adults: guests,
          children: 0,
          budget: minorUnits(String(f.get("budget"))),
        },
      }),
    });
    if (res.ok) {
      const j = await res.json();
      location.href = "/?event=" + j.id;
    } else setError(await res.text());
  }

  const open = (kind: string, row: Row | null = null) => {
    setEditing(row);
    setLines(
      kind === "quote"
        ? ((row?.data.lines as Line[]) ?? [
            {
              id: crypto.randomUUID(),
              name: "Base package",
              unit: "fixed",
              amount: 0,
            },
          ])
        : [],
    );
    setModal(kind);
    setError("");
    setFields(
      row
        ? {
            ...Object.fromEntries(
              Object.entries(row.data).map(([k, v]) => [
                k,
                typeof v === "object" ? JSON.stringify(v) : str(v),
              ]),
            ),
            ...(["payment", "expense", "allocation", "contract"].includes(kind)
              ? { amount: formatMinor(Number(row.data.amount)) }
              : {}),
          }
        : {},
    );
  };
  async function send(
    action: string,
    kind?: string,
    data: Record<string, unknown> = {},
    id?: string,
  ) {
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/api/workspace", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action,
          kind,
          data,
          id,
          eventId: initial?.event.id,
        }),
      });
      if (!res.ok) throw Error(await res.text());
      const result = await res.json();
      if (action === "deleteEvent") location.href = "/";
      else if (action === "createEvent" || action === "createWedding")
        location.href = "/?event=" + result.id;
      else location.reload();
    } catch (e) {
      setError(String(e));
    } finally {
      setBusy(false);
    }
  }
  async function login(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true);
    setError("");
    const f = new FormData(e.currentTarget);
    const register = f.get("mode") === "register";
    try {
      const r = await fetch(
        "/api/auth/" + (register ? "sign-up/email" : "sign-in/email"),
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            email: f.get("email"),
            password: f.get("password"),
            ...(register ? { name: f.get("name") } : {}),
          }),
        },
      );
      if (!r.ok) throw Error((await r.json()).message ?? "Login failed");
      location.href = register ? "/?onboarding=1" : "/";
    } catch (e) {
      setError(String(e));
    } finally {
      setBusy(false);
    }
  }
  if (!initial && onboard)
    return (
      <main className="auth">
        <div className="authbox">
          <div className="eyebrow">THIRTEEN VENDORS</div>
          <h1>Set up your wedding</h1>
          <form onSubmit={createFirst}>
            {[
              "name",
              "date",
              "timezone",
              "venue",
              "currency",
              "guests",
              "budget",
            ].map((k) => (
              <label key={k}>
                {k}
                <input
                  name={k}
                  required
                  type={
                    k === "date"
                      ? "date"
                      : ["guests", "budget"].includes(k)
                        ? "number"
                        : "text"
                  }
                  defaultValue={
                    k === "timezone"
                      ? "America/New_York"
                      : k === "currency"
                        ? "USD"
                        : undefined
                  }
                />
              </label>
            ))}
            <button className="primary">Create workspace</button>
          </form>
          {error && <p role="alert">{error}</p>}
        </div>
      </main>
    );
  if (!initial)
    return (
      <main className="auth">
        <div className="authbox">
          <div className="brandmark">✳</div>
          <div className="eyebrow">THIRTEEN VENDORS</div>
          <h1>Wedding operations</h1>
          <p>Sign in to your private planning workspace.</p>
          <form onSubmit={login}>
            <label>
              Action
              <select name="mode">
                <option value="login">Sign in</option>
                <option value="register">Create account</option>
              </select>
            </label>
            <label>
              Name (for registration)
              <input name="name" />
            </label>
            <label>
              Email
              <input name="email" type="email" required />
            </label>
            <label>
              Password
              <input name="password" type="password" minLength={8} required />
            </label>
            <button className="primary" disabled={busy}>
              Continue <ArrowRight size={16} />
            </button>
          </form>
          {error && <p role="alert">{error}</p>}
        </div>
      </main>
    );
  const { event, records } = initial;
  const rows = (kind: string) => records.filter((r) => r.kind === kind);
  const vendors = rows("vendor"),
    quotes = rows("quote"),
    activities = rows("activity"),
    payments = rows("payment");
  const counts = {
    guests: count,
    adults: Math.max(0, count - event.children),
    children: Math.min(count, event.children),
    hours: 5,
  };
  const totals = quotes.map((r) => {
    try {
      const snapshot =
        r.data.status === "Accepted"
          ? (r.data.acceptedSnapshot as
              | ReturnType<typeof calculate>
              | undefined)
          : undefined;
      return {
        r,
        ...(snapshot ??
          calculate(
            (r.data.lines as Line[]).map((l) => ({
              ...l,
              selected: quoteOptions[r.id + ":" + l.id] ?? l.selected,
            })),
            counts,
          )),
      };
    } catch {
      return {
        r,
        total: 0,
        trace: [],
        unknown: ["Invalid pricing"],
        deposit: 0,
      };
    }
  });
  const committed = totals
    .filter((t) => t.r.data.status === "Accepted")
    .reduce((s, t) => s + t.total, 0);
  const categories = new Set(totals.map((t) => str(t.r.data.category)));
  const manual = rows("expense").reduce(
    (sum, r) => sum + Number(r.data.amount || 0),
    0,
  );
  const estimate =
    manual +
    [...categories].reduce((sum, category) => {
      const group = totals.filter(
        (t) =>
          str(t.r.data.category) === category && t.r.data.status !== "Declined",
      );
      const chosen =
        group.find((t) => t.r.data.status === "Accepted") ??
        group
          .filter((t) => !t.unknown.length)
          .sort((a, b) => a.total - b.total)[0];
      return sum + (chosen?.total ?? 0);
    }, 0);
  const activityModels = activities.map(
    (r) => ({ id: r.id, ...r.data }) as Activity,
  );
  const findings = conflicts(activityModels);
  function previewSchedule() {
    try {
      setPreview(
        proposeSchedule(activityModels, dependencyEdges(activityModels)),
      );
      setError("");
    } catch (e) {
      setError(String(e));
    }
  }
  const money = (n: number) =>
    new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: event.currency,
      maximumFractionDigits: 0,
    }).format(n / 100);
  const paid = payments
    .filter((r) => r.data.status === "Paid")
    .reduce((sum, r) => sum + Number(r.data.amount || 0), 0);
  const scheduled = payments
    .filter((r) => r.data.status === "Scheduled" || r.data.status === "Overdue")
    .reduce((sum, r) => sum + Number(r.data.amount || 0), 0);
  const booked = vendors.filter((r) => r.data.status === "Booked").length;
  const days = Math.ceil(
    (Date.parse(event.date + "T23:59:59Z") - Date.now()) / 86400000,
  );
  const dateLabel = new Date(event.date + "T12:00:00Z").toLocaleDateString(
    "en-US",
    { month: "long", day: "numeric", year: "numeric" },
  );
  const kindMap: Record<string, string> = {
    Vendors: "vendor",
    Quotes: "quote",
    Timeline: "activity",
    Payments: "payment",
    Coordination: "task",
    Simulator: "scenario",
    Budget: "expense",
  };
  const kind = kindMap[section];
  const matches = search
    ? records
        .filter((r) =>
          str(r.data.name).toLowerCase().includes(search.toLowerCase()),
        )
        .slice(0, 8)
    : [];
  const urlEvent = "?event=" + event.id;
  const logExport = (type: string) => {
    void fetch("/api/workspace", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        eventId: event.id,
        action: "logExport",
        data: {
          document: type,
          format:
            type === "Calendar"
              ? "ICS"
              : type.endsWith(" report") ||
                  ["Vendor briefing", "Run of show"].includes(type)
                ? "PDF"
                : "CSV",
        },
      }),
    });
  };
  const exportCsv = (type: string) => {
    logExport(type);
    let data: unknown[][] = [];
    if (type === "Contacts") {
      data = [
        [
          "Vendor",
          "Category",
          "Arrival",
          "Setup",
          "Responsibilities",
          ...(includeContacts ? ["Contact", "Phone", "Email"] : []),
        ],
        ...vendors.map((r) => [
          r.data.name,
          r.data.category,
          r.data.arrival,
          r.data.setup,
          r.data.responsibilities,
          ...(includeContacts
            ? [r.data.contact, r.data.phone, r.data.email]
            : []),
        ]),
      ];
    } else if (type === "Calendar") {
      const esc = (s: string) =>
        s
          .replace(/\\/g, "\\\\")
          .replace(/\n/g, "\\n")
          .replace(/,/g, "\\,")
          .replace(/;/g, "\\;");
      const stamp = (s: string) =>
        new Date(s)
          .toISOString()
          .replace(/[-:]/g, "")
          .replace(/\.\d{3}/, "");
      const content = [
        "BEGIN:VCALENDAR",
        "VERSION:2.0",
        "PRODID:-//Thirteen Vendors//EN",
        ...activities.flatMap((r) => [
          "BEGIN:VEVENT",
          "UID:" + r.id + "@thirteen.local",
          "DTSTAMP:" + stamp(new Date().toISOString()),
          "DTSTART:" + stamp(str(r.data.start)),
          "DTEND:" +
            stamp(
              new Date(
                Date.parse(str(r.data.start)) + Number(r.data.minutes) * 60000,
              ).toISOString(),
            ),
          "SUMMARY:" + esc(str(r.data.name)),
          "END:VEVENT",
        ]),
        "END:VCALENDAR",
      ].join("\r\n");
      download(content, "timeline.ics", "text/calendar");
      return;
    } else {
      const list =
        type === "Budget"
          ? totals.map((t) => [t.r.data.name, t.total / 100, t.r.data.status])
          : type === "Payments"
            ? payments.map((r) => [
                r.data.name,
                Number(r.data.amount) / 100,
                r.data.date,
              ])
            : type === "Comparison"
              ? totals.map((t) => [
                  t.r.data.name,
                  t.total / 100,
                  t.unknown.join(", "),
                ])
              : type === "Conflicts"
                ? findings.map((f) => [f.activity, f.message])
                : activities.map((r) => [
                    r.data.name,
                    r.data.start,
                    r.data.location,
                  ]);
      data = [["Name", "Value", "Details"], ...list];
    }
    download(
      data
        .map((row) =>
          row
            .map(
              (v) =>
                '"' +
                str(v)
                  .replace(/^[=+@\-\t\r]/, "'$&")
                  .replace(/"/g, '""') +
                '"',
            )
            .join(","),
        )
        .join("\n"),
      type.toLowerCase() + ".csv",
      "text/csv",
    );
  };
  function download(content: string, name: string, type: string) {
    const u = URL.createObjectURL(new Blob([content], { type }));
    const a = document.createElement("a");
    a.href = u;
    a.download = name;
    a.click();
    URL.revokeObjectURL(u);
  }
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    let data: Record<string, unknown> = { ...fields };
    for (const key of [
      "amount",
      "minutes",
      "guests",
      "adults",
      "children",
      "hours",
      "budget",
    ])
      if (key in fields) data[key] = Number(fields[key]);
    for (const key of ["lines", "predecessors", "dependencies", "resources"])
      if (key in fields) {
        try {
          data[key] = JSON.parse(fields[key]);
        } catch {
          setError("Invalid JSON in " + key);
          return;
        }
      }
    if (modal === "createEvent" || modal === "createWedding") {
      data = {
        ...data,
        currency: event.currency,
        timezone: fields.timezone || event.timezone,
        guests: Number(fields.guests || 0),
        adults: Number(fields.guests || 0),
        children: 0,
        budget: minorUnits(fields.budget || "0"),
        venue: fields.venue || "",
      };
      await send(modal, undefined, data);
      return;
    }
    if (modal === "deleteEvent") {
      await send("deleteEvent", undefined, { confirm: fields.confirm });
      return;
    }
    if (modal === "invite") {
      await send("invite", undefined, data);
      return;
    }
    if (modal === "workspaceSettings") {
      await send("workspaceSettings", undefined, data);
      return;
    }
    if (modal === "settings") {
      data = {
        ...data,
        budget: minorUnits(fields.budget || "0"),
        adults: Number(fields.adults),
        children: Number(fields.children),
        guests: Number(fields.adults) + Number(fields.children),
      };
      await send("settings", undefined, data);
      return;
    }
    if (modal === "activity") {
      for (const k of [
        "earliest",
        "latest",
        "arrival",
        "departure",
        "venueOpen",
        "venueClose",
      ])
        if (!fields[k]) delete data[k];
      data.locked = fields.locked === "true";
      for (const k of ["setup", "teardown", "travelBefore", "coverageMinutes"])
        if (fields[k]) data[k] = Number(fields[k]);
        else delete data[k];
      if (!fields.dependencies) delete data.dependencies;
      if (!fields.resources) delete data.resources;
      if (!fields.predecessors) delete data.predecessors;
    }
    if (
      modal === "activity" &&
      fields.start &&
      !/[zZ]|[+-]\d\d:\d\d$/.test(fields.start)
    ) {
      try {
        data.start = localInstant(fields.start, event.timezone);
      } catch {
        setError(
          "Invalid or ambiguous local time. Enter an ISO timestamp with an explicit offset.",
        );
        return;
      }
    }
    if (modal === "quote") data.lines = lines;
    if (
      modal === "payment" ||
      modal === "expense" ||
      modal === "allocation" ||
      modal === "contract"
    )
      data.amount = minorUnits(fields.amount || "0");
    await send("save", modal ?? undefined, data, editing?.id);
  };
  return (
    <div className={"shell " + (collapsed ? "collapsed" : "")}>
      <aside className={"sidebar " + (drawer ? "show" : "")}>
        <div className="brand">
          <div className="brandmark">✳</div>
          <div className="brandtext">
            Thirteen<span>VENDORS</span>
          </div>
          <button className="mobileclose" onClick={() => setDrawer(false)}>
            ×
          </button>
        </div>
        <div className="sidebody">
          {groups.map(([group, ...items]) => (
            <div className="navgroup" key={group}>
              <div className="navlabel">{group}</div>
              {items.map(([label, Icon]) => (
                <a
                  title={label}
                  className={"navitem " + (section === label ? "active" : "")}
                  key={label}
                  href={href(label) + urlEvent}
                >
                  <Icon size={19} strokeWidth={1.7} />
                  <span>{label}</span>
                </a>
              ))}
            </div>
          ))}
        </div>
        <div className="sidefoot">
          <div className="avatar">
            {initial.user
              .split(" ")
              .map((s) => s[0])
              .slice(0, 2)
              .join("")}
          </div>
          <div className="profile">
            <b>{initial.user}</b>
            <small>{initial.role}</small>
          </div>
          <button
            aria-label="Collapse navigation"
            onClick={() => setCollapsed(!collapsed)}
          >
            <PanelLeft size={17} />
          </button>
        </div>
      </aside>
      {drawer && (
        <button
          className="scrim"
          aria-label="Close navigation"
          onClick={() => setDrawer(false)}
        />
      )}
      <div className="main">
        <header className="top">
          <button
            className="hamb"
            aria-label="Toggle navigation"
            onClick={() => {
              if (innerWidth < 900) setDrawer(!drawer);
              else setCollapsed(!collapsed);
            }}
          >
            <Menu size={20} />
          </button>
          <div className="switch">
            <span className="switchicon">
              <CalendarDays size={17} />
            </span>
            <select
              aria-label="Selected wedding"
              value={event.id}
              onChange={(e) => (location.href = "/?event=" + e.target.value)}
            >
              {initial.events.map((ev) => (
                <option key={ev.id} value={ev.id}>
                  {ev.name}
                </option>
              ))}
            </select>
            <ChevronDown size={14} />
          </div>
          <div className="topright">
            <div className="search">
              <Search size={17} />
              <input
                aria-label="Search workspace"
                placeholder="Search workspace"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setSearchOpen(true);
                }}
                onFocus={() => setSearchOpen(true)}
              />
              {searchOpen && search && (
                <div className="popover">
                  {matches.length
                    ? matches.map((r) => (
                        <a
                          key={r.id}
                          href={
                            href(
                              (
                                {
                                  vendor: "Vendors",
                                  quote: "Quotes",
                                  activity: "Timeline",
                                  task: "Coordination",
                                  payment: "Payments",
                                } as Record<string, string>
                              )[r.kind] ?? "Activity",
                            ) + urlEvent
                          }
                        >
                          {str(r.data.name)}
                        </a>
                      ))
                    : "No results"}
                  <button onClick={() => setSearchOpen(false)}>Close</button>
                </div>
              )}
            </div>
            <div className="bellwrap">
              <button
                aria-label="Notifications"
                onClick={() => setNotice(!notice)}
              >
                <Bell size={20} />
              </button>
              {notice && (
                <div className="popover">
                  {findings.length} scheduling findings{" "}
                  <a href={"/conflicts" + urlEvent}>Review conflicts</a>
                </div>
              )}
            </div>
          </div>
        </header>
        <main className="content">
          {section === "Overview" ? (
            <>
              <div className={"hero " + (initial.demo ? "photocover" : "")}>
                <div>
                  <div className="eyebrow">
                    <span className="dashline" /> WEDDING WORKSPACE{" "}
                    {initial.demo && <span className="demo">DEMO</span>}
                  </div>
                  <h1>{event.name}</h1>
                  <div className="meta">
                    <span>
                      <Calendar size={16} />
                      {dateLabel}
                    </span>
                    <i />
                    <span>{event.venue}</span>
                  </div>
                </div>
                <div className="countdown">
                  <div className="ring">
                    <CalendarDays size={24} />
                  </div>
                  <div>
                    <strong>{Math.max(0, days)}</strong>
                    <small>days to go</small>
                  </div>
                </div>
              </div>
              <div className="sectionheading">
                <div>
                  <div className="eyebrow">AT A GLANCE</div>
                  <h2>Planning overview</h2>
                </div>
                <a className="outline" href={"/budget" + urlEvent}>
                  View budget <ArrowUpRight size={15} />
                </a>
              </div>
              <div className="metrics">
                {[
                  [
                    Wallet,
                    "Estimated cost",
                    money(estimate),
                    "Across current quotes",
                    "gold",
                  ],
                  [
                    Check,
                    "Committed",
                    money(committed),
                    "Accepted quotes",
                    "sage",
                  ],
                  [
                    SlidersHorizontal,
                    "Budget remaining",
                    money(event.budget - estimate),
                    "Of " + money(event.budget) + " target",
                    "rose",
                  ],
                  [
                    TriangleAlert,
                    "Timeline findings",
                    String(findings.length),
                    "Review schedule",
                    "amber",
                  ],
                ].map(([Icon, label, value, sub, tone]) => {
                  const I = Icon as typeof Wallet;
                  return (
                    <div className={"metric " + tone} key={str(label)}>
                      <div className="metricicon">
                        <I size={19} />
                      </div>
                      <div className="metriclabel">{str(label)}</div>
                      <strong>{str(value)}</strong>
                      <small>{str(sub)}</small>
                    </div>
                  );
                })}
              </div>
              <div className="panels">
                <section className="panel">
                  <div className="panelhead">
                    <div>
                      <div className="eyebrow">FINANCIAL SNAPSHOT</div>
                      <h2>Budget allocation</h2>
                    </div>
                    <a href={"/budget" + urlEvent} aria-label="Open budget">
                      <ArrowUpRight size={19} />
                    </a>
                  </div>
                  <div className="allocation">
                    <BudgetChart
                      committed={committed}
                      estimated={estimate}
                      budget={event.budget}
                    />
                    <div className="legend">
                      <div>
                        <i className="dot goldbg" />
                        Committed <b>{money(committed)}</b>
                      </div>
                      <div>
                        <i className="dot sagebg" />
                        Estimated{" "}
                        <b>{money(Math.max(0, estimate - committed))}</b>
                      </div>
                      <div>
                        <i className="dot darkbg" />
                        Unallocated{" "}
                        <b>{money(Math.max(0, event.budget - estimate))}</b>
                      </div>
                    </div>
                  </div>
                </section>
                <section className="panel">
                  <div className="panelhead">
                    <div>
                      <div className="eyebrow">VENDOR PIPELINE</div>
                      <h2>Booking progress</h2>
                    </div>
                    <a href={"/vendors" + urlEvent} aria-label="Open vendors">
                      <ArrowUpRight size={19} />
                    </a>
                  </div>
                  <div className="booking">
                    <strong>
                      {booked}
                      <small> / {vendors.length}</small>
                    </strong>
                    <span>vendors booked</span>
                  </div>
                  <div className="progress">
                    <div
                      style={{
                        width:
                          (vendors.length
                            ? (booked / vendors.length) * 100
                            : 0) + "%",
                      }}
                    />
                  </div>
                  <div className="pipeline">
                    {[
                      "Booked",
                      "Shortlisted",
                      "Quote received",
                      "Contacted",
                    ].map((s, i) => (
                      <div key={s}>
                        <i className={"dot tone" + i} />
                        {s}
                        <b>
                          {vendors.filter((r) => r.data.status === s).length}
                        </b>
                      </div>
                    ))}
                  </div>
                </section>
              </div>
              <div className="panels">
                <section className="panel">
                  <div className="panelhead">
                    <h2>Payment schedule</h2>
                    <a href={"/payments" + urlEvent} aria-label="Open payments">
                      <ArrowUpRight size={18} />
                    </a>
                  </div>
                  <div className="line">
                    Paid<b>{money(paid)}</b>
                  </div>
                  <div className="line">
                    Scheduled<b>{money(scheduled)}</b>
                  </div>
                  {payments
                    .filter((r) => r.data.status !== "Paid")
                    .sort((a, b) =>
                      str(a.data.date).localeCompare(str(b.data.date)),
                    )
                    .slice(0, 3)
                    .map((r) => (
                      <div className="line" key={r.id}>
                        {str(r.data.name)}
                        <small>{str(r.data.date)}</small>
                      </div>
                    ))}
                </section>
                <section className="panel">
                  <h2>Planning progress</h2>
                  <div className="line">
                    Quotes awaiting review
                    <b>
                      {quotes.filter((r) => r.data.status === "Pending").length}
                    </b>
                  </div>
                  <div className="line">
                    Tasks completed
                    <b>
                      {
                        rows("task").filter((r) => r.data.status === "Done")
                          .length
                      }{" "}
                      / {rows("task").length}
                    </b>
                  </div>
                  {rows("audit")
                    .slice(-3)
                    .reverse()
                    .map((r) => (
                      <div className="line" key={r.id}>
                        {str(r.data.name)}
                      </div>
                    ))}
                </section>
              </div>
              <section className="panel timelinepanel">
                <div className="panelhead">
                  <div>
                    <div className="eyebrow">RUN OF SHOW</div>
                    <h2>Wedding-day timeline</h2>
                  </div>
                  <a className="outline" href={"/timeline" + urlEvent}>
                    Open timeline <ArrowRight size={15} />
                  </a>
                </div>
                <div className="agenda">
                  {activities
                    .slice()
                    .sort(
                      (a, b) =>
                        Date.parse(str(a.data.start)) -
                        Date.parse(str(b.data.start)),
                    )
                    .slice(0, 4)
                    .map((r) => (
                      <div key={r.id}>
                        <span className="time">
                          {new Intl.DateTimeFormat("en-US", {
                            hour: "numeric",
                            minute: "2-digit",
                            timeZone: event.timezone,
                          }).format(new Date(str(r.data.start)))}
                        </span>
                        <i />
                        <b>{str(r.data.name)}</b>
                        <small>{str(r.data.location)}</small>
                      </div>
                    ))}
                </div>
              </section>
            </>
          ) : (
            <>
              <div className="sectionheading subhead">
                <div>
                  <div className="eyebrow">WEDDING WORKSPACE</div>
                  <h1>{section}</h1>
                </div>
                {kind && (
                  <button className="primary" onClick={() => open(kind)}>
                    <Plus size={17} /> Add {kind}
                  </button>
                )}
              </div>
              {section === "Comparison" && (
                <>
                  <p>Compare quotes using the current guest assumptions.</p>
                  <label>
                    Vendor category
                    <select
                      value={compareCategory || str(totals[0]?.r.data.category)}
                      onChange={(e) => setCompareCategory(e.target.value)}
                    >
                      {[
                        ...new Set(totals.map((t) => str(t.r.data.category))),
                      ].map((c) => (
                        <option key={c}>{c}</option>
                      ))}
                    </select>
                  </label>
                  <div className="cards">
                    {totals
                      .filter(
                        (t) =>
                          str(t.r.data.category) ===
                          (compareCategory || str(totals[0]?.r.data.category)),
                      )
                      .map((t) => (
                        <article className="panel" key={t.r.id}>
                          <div className="eyebrow">
                            {str(t.r.data.category)}
                          </div>
                          <h2>{str(t.r.data.name)}</h2>
                          <h3>{money(t.total)}</h3>
                          {(t.r.data.lines as Line[])
                            .filter((l) => l.optional)
                            .map((l) => (
                              <label className="checklabel" key={l.id}>
                                <input
                                  type="checkbox"
                                  checked={
                                    quoteOptions[t.r.id + ":" + l.id] ??
                                    !!l.selected
                                  }
                                  onChange={(e) =>
                                    setQuoteOptions({
                                      ...quoteOptions,
                                      [t.r.id + ":" + l.id]: e.target.checked,
                                    })
                                  }
                                />
                                {l.name}
                              </label>
                            ))}
                          {(() => {
                            const comparable = totals.filter(
                              (x) =>
                                str(x.r.data.category) ===
                                  str(t.r.data.category) &&
                                !x.unknown.length &&
                                JSON.stringify(
                                  (x.r.data.lines as Line[])
                                    .map((l) => l.name)
                                    .sort(),
                                ) ===
                                  JSON.stringify(
                                    (t.r.data.lines as Line[])
                                      .map((l) => l.name)
                                      .sort(),
                                  ),
                            );
                            return comparable.length > 1 &&
                              !t.unknown.length &&
                              t.total ===
                                Math.min(...comparable.map((x) => x.total)) ? (
                              <p className="demo">Lowest comparable total</p>
                            ) : null;
                          })()}
                          <p>
                            {event.guests
                              ? new Intl.NumberFormat("en-US", {
                                  style: "currency",
                                  currency: event.currency,
                                }).format(t.total / event.guests / 100)
                              : "—"}{" "}
                            per guest
                          </p>
                          <p>
                            {t.unknown.length
                              ? "Unknown charges: " + t.unknown.join(", ")
                              : "Complete calculation"}
                          </p>
                          {t.trace.map((l) => (
                            <div className="line" key={l.id}>
                              <span>
                                {l.name}
                                <span
                                  className="costbar"
                                  style={{
                                    width:
                                      Math.min(
                                        100,
                                        (Math.abs(l.amount) /
                                          Math.max(1, t.total)) *
                                          100,
                                      ) + "%",
                                  }}
                                />
                              </span>
                              <b>{money(l.amount)}</b>
                            </div>
                          ))}
                          {t.r.data.status !== "Accepted" && (
                            <button
                              className="outline"
                              disabled={!!t.unknown.length}
                              onClick={() =>
                                send(
                                  "save",
                                  "quote",
                                  {
                                    ...t.r.data,
                                    status: "Accepted",
                                    lines: (t.r.data.lines as Line[]).map(
                                      (l) => ({
                                        ...l,
                                        selected:
                                          quoteOptions[t.r.id + ":" + l.id] ??
                                          l.selected,
                                      }),
                                    ),
                                  },
                                  t.r.id,
                                )
                              }
                            >
                              Accept quote
                            </button>
                          )}
                        </article>
                      ))}
                  </div>
                </>
              )}
              {section === "Simulator" && (
                <section className="panel">
                  <h2>Guest scenario</h2>
                  <p>Scenario estimates leave accepted contracts unchanged.</p>
                  {[
                    ["Adults", scenarioAdults, setScenarioAdults],
                    ["Children", scenarioChildren, setScenarioChildren],
                    ["Reception hours", scenarioHours, setScenarioHours],
                  ].map(([label, value, update]) => (
                    <label key={str(label)}>
                      {str(label)}
                      <input
                        type="number"
                        min="0"
                        value={Number(value)}
                        onChange={(e) =>
                          (update as (n: number) => void)(
                            Math.max(0, Math.floor(+e.target.value)),
                          )
                        }
                      />
                    </label>
                  ))}
                  {totals.map((t) => {
                    let revised = t.total;
                    try {
                      revised = calculate(t.r.data.lines as Line[], {
                        guests: scenarioAdults + scenarioChildren,
                        adults: scenarioAdults,
                        children: scenarioChildren,
                        hours: scenarioHours,
                      }).total;
                    } catch {}
                    return (
                      <div className="line" key={t.r.id}>
                        <span>
                          {str(t.r.data.name)}
                          <small>
                            Baseline {money(t.total)} · Change{" "}
                            {money(revised - t.total)}
                          </small>
                          <small>
                            {scenarioAdults + scenarioChildren > 0
                              ? new Intl.NumberFormat("en-US", {
                                  style: "currency",
                                  currency: event.currency,
                                }).format(
                                  revised /
                                    (scenarioAdults + scenarioChildren) /
                                    100,
                                )
                              : "—"}{" "}
                            per guest ·{" "}
                            {(() => {
                              try {
                                const next = calculate(
                                  t.r.data.lines as Line[],
                                  {
                                    guests:
                                      scenarioAdults + scenarioChildren + 1,
                                    adults: scenarioAdults + 1,
                                    children: scenarioChildren,
                                    hours: scenarioHours,
                                  },
                                ).total;
                                return money(next - revised);
                              } catch {
                                return "—";
                              }
                            })()}{" "}
                            next adult
                          </small>
                        </span>
                        <b>{money(revised)}</b>
                      </div>
                    );
                  })}
                  <button
                    className="outline"
                    onClick={() => {
                      open("scenario");
                      setFields({
                        guests: String(scenarioAdults + scenarioChildren),
                        adults: String(scenarioAdults),
                        children: String(scenarioChildren),
                        hours: String(scenarioHours),
                      });
                    }}
                  >
                    Save scenario
                  </button>
                  {rows("scenario").map((r) => (
                    <div className="line" key={r.id}>
                      {str(r.data.name)}
                      <button
                        className="outline"
                        onClick={() => {
                          setScenarioAdults(Number(r.data.adults));
                          setScenarioChildren(Number(r.data.children));
                          setScenarioHours(Number(r.data.hours));
                        }}
                      >
                        Load
                      </button>
                    </div>
                  ))}
                </section>
              )}
              {section === "Budget" && (
                <section className="panel">
                  <h2>Category allocations</h2>
                  {rows("allocation").map((r) => (
                    <div className="line" key={r.id}>
                      {str(r.data.name)}
                      <b>{money(Number(r.data.amount))}</b>
                      <button
                        className="outline"
                        onClick={() => open("allocation", r)}
                      >
                        Edit
                      </button>
                    </div>
                  ))}
                  <button
                    className="outline"
                    onClick={() => open("allocation")}
                  >
                    Add allocation
                  </button>
                </section>
              )}
              {section === "Budget" && (
                <section className="panel">
                  <h2>Budget summary</h2>
                  <div className="line">
                    Manual expenses<b>{money(manual)}</b>
                  </div>
                  <div className="line">
                    Paid<b>{money(paid)}</b>
                  </div>
                  <div className="line">
                    Scheduled payments<b>{money(scheduled)}</b>
                  </div>
                  <div className="line">
                    Target budget<b>{money(event.budget)}</b>
                  </div>
                  <div className="line">
                    Accepted quotes<b>{money(committed)}</b>
                  </div>
                  <div className="line">
                    All quote estimates<b>{money(estimate)}</b>
                  </div>
                  {totals.map((t) => (
                    <div className="line" key={t.r.id}>
                      {str(t.r.data.name)}
                      <b>{money(t.total)}</b>
                    </div>
                  ))}
                </section>
              )}
              {section === "Conflicts" && (
                <section className="panel">
                  <h2>Scheduling findings</h2>
                  {findings.length ? (
                    findings.map((f, i) => (
                      <div className="line" key={i}>
                        <b>{f.activity}</b>
                        <span>
                          {f.severity} · {f.message}
                          <small>{f.suggestion}</small>
                        </span>
                      </div>
                    ))
                  ) : (
                    <p>No conflicts detected from available constraints.</p>
                  )}
                  {rows("audit")
                    .filter((r) => Array.isArray(r.data.changes))
                    .map((r) => (
                      <div className="line" key={r.id}>
                        Schedule change ·{" "}
                        {new Date(r.createdAt).toLocaleString()}{" "}
                        <button
                          className="outline"
                          onClick={() =>
                            send("restoreSchedule", undefined, {}, r.id)
                          }
                        >
                          {r.data.undone ? "Redo" : "Undo"}
                        </button>
                      </div>
                    ))}
                  <a className="outline" href={"/timeline" + urlEvent}>
                    Edit timeline
                  </a>{" "}
                  <button className="primary" onClick={previewSchedule}>
                    Preview dependency corrections
                  </button>
                  {error && <p role="alert">{error}</p>}
                  {preview && (
                    <div className="component">
                      <h3>Rescheduling preview</h3>
                      {preview.blocked.length > 0 && (
                        <p role="alert">
                          Locked activities: {preview.blocked.join(", ")}
                        </p>
                      )}
                      {preview.changes.length ? (
                        preview.changes.map((c) => (
                          <div className="line" key={c.id}>
                            {str(
                              activities.find((r) => r.id === c.id)?.data.name,
                            )}
                            <span>
                              {c.from} → {c.to}
                            </span>
                          </div>
                        ))
                      ) : (
                        <p>No dependency changes required.</p>
                      )}
                      <button
                        className="primary"
                        disabled={
                          !preview.changes.length ||
                          !!preview.blocked.length ||
                          busy
                        }
                        onClick={() =>
                          send("applySchedule", undefined, {
                            fingerprint: JSON.stringify(preview.changes),
                          })
                        }
                      >
                        Confirm changes
                      </button>
                      <button
                        className="outline"
                        onClick={() => setPreview(null)}
                      >
                        Cancel
                      </button>
                    </div>
                  )}
                </section>
              )}
              {section === "Timeline" && (
                <div className="tabs">
                  {["Agenda", "Schedule"].map((v) => (
                    <button
                      key={v}
                      className={view === v ? "selected" : ""}
                      onClick={() => setView(v)}
                    >
                      {v}
                    </button>
                  ))}
                </div>
              )}
              {section === "Timeline" && view === "Schedule" && (
                <section className="panel schedule">
                  <h2>Schedule view</h2>
                  <label>
                    Zoom
                    <select
                      value={zoom}
                      onChange={(e) => setZoom(+e.target.value)}
                    >
                      {[100, 150, 200, 300].map((z) => (
                        <option key={z} value={z}>
                          {z}%
                        </option>
                      ))}
                    </select>
                  </label>
                  <div className="scheduleScroll">
                    <div style={{ minWidth: Math.round((540 * zoom) / 100) }}>
                      {(() => {
                        const times = activities
                          .map((r) => Date.parse(str(r.data.start)))
                          .filter(Number.isFinite);
                        const first = Math.min(...times),
                          last = Math.max(
                            ...activities.map(
                              (r) =>
                                Date.parse(str(r.data.start)) +
                                Number(r.data.minutes) * 60000,
                            ),
                          );
                        const span = Math.max(3600000, last - first);
                        return activities
                          .slice()
                          .sort(
                            (a, b) =>
                              str(a.data.vendor).localeCompare(
                                str(b.data.vendor),
                              ) ||
                              Date.parse(str(a.data.start)) -
                                Date.parse(str(b.data.start)),
                          )
                          .map((r) => (
                            <div className="scheduleRow" key={r.id}>
                              <span>
                                {str(r.data.vendor) || "Venue"}
                                <small>{str(r.data.name)}</small>
                              </span>
                              <div className="track">
                                <div
                                  style={{
                                    marginLeft:
                                      Math.max(
                                        0,
                                        ((Date.parse(str(r.data.start)) -
                                          first) /
                                          span) *
                                          94,
                                      ) + "%",
                                    width:
                                      Math.max(
                                        1,
                                        ((Number(r.data.minutes) * 60000) /
                                          span) *
                                          94,
                                      ) + "%",
                                  }}
                                  title={str(r.data.start)}
                                />
                              </div>
                              <button
                                className="outline"
                                onClick={() => open("activity", r)}
                              >
                                Edit
                              </button>
                            </div>
                          ));
                      })()}
                    </div>
                  </div>
                </section>
              )}
              {section === "Timeline" && view !== "Schedule" && (
                <section className="panel listpanel">
                  <h2>Chronological agenda</h2>
                  <p>
                    Drag a handle or use the keyboard to propose a new start
                    time. Review and save the change in the editor.
                  </p>
                  <TimelineSortable
                    rows={activities
                      .slice()
                      .sort(
                        (a, b) =>
                          Date.parse(str(a.data.start)) -
                          Date.parse(str(b.data.start)),
                      )}
                    zone={event.timezone}
                    onEdit={(r) => open("activity", r as Row)}
                    onMove={(r, start) => {
                      open("activity", r as Row);
                      setFields({
                        ...Object.fromEntries(
                          Object.entries(r.data).map(([k, v]) => [
                            k,
                            typeof v === "object" ? JSON.stringify(v) : str(v),
                          ]),
                        ),
                        start,
                      });
                    }}
                  />
                </section>
              )}
              {section === "Vendors" && (
                <>
                  <div className="tabs">
                    {["Table", "Kanban"].map((v) => (
                      <button
                        key={v}
                        className={view === v ? "selected" : ""}
                        onClick={() => setView(v)}
                      >
                        {v}
                      </button>
                    ))}
                  </div>
                  {view === "Kanban" ? (
                    <div className="cards">
                      {[
                        "Researching",
                        "Contacted",
                        "Quote received",
                        "Shortlisted",
                        "Booked",
                        "Declined",
                        "Completed",
                        "Cancelled",
                      ].map((status) => (
                        <section className="panel" key={status}>
                          <h2>{status}</h2>
                          {vendors
                            .filter((r) => r.data.status === status)
                            .map((r) => (
                              <div className="recordrow" key={r.id}>
                                <b>{str(r.data.name)}</b>
                                <button
                                  className="outline"
                                  onClick={() => open("vendor", r)}
                                >
                                  Edit
                                </button>
                              </div>
                            ))}
                        </section>
                      ))}
                    </div>
                  ) : (
                    <section className="panel listpanel">
                      <h2>Vendor directory</h2>
                      <VendorTable
                        eventId={event.id}
                        rows={vendors}
                        onEdit={(r) => open("vendor", r as Row)}
                      />
                    </section>
                  )}
                </>
              )}
              {section === "Vendor detail" &&
                (() => {
                  const v = vendors.find((r) => r.id === detailId);
                  return v ? (
                    <section className="panel">
                      <h2>{str(v.data.name)}</h2>
                      <p>
                        {str(v.data.category)} · {str(v.data.status)}
                      </p>
                      {Object.entries(v.data)
                        .filter(
                          ([k, val]) =>
                            !["name", "category", "status"].includes(k) && val,
                        )
                        .map(([k, val]) => (
                          <div className="line" key={k}>
                            {k}
                            <b>{str(val)}</b>
                          </div>
                        ))}
                      <button
                        className="primary"
                        onClick={() => open("vendor", v)}
                      >
                        Edit vendor
                      </button>
                      <h2>Contracts</h2>
                      {rows("contract")
                        .filter((r) => r.data.vendor === v.data.name)
                        .map((r) => (
                          <div className="line" key={r.id}>
                            {str(r.data.name)}
                            <button
                              className="outline"
                              onClick={() => open("contract", r)}
                            >
                              Edit
                            </button>
                          </div>
                        ))}
                      <button
                        className="outline"
                        onClick={() => {
                          open("contract");
                          setFields({
                            vendor: str(v.data.name),
                            status: "Draft",
                          });
                        }}
                      >
                        Add contract
                      </button>
                      <h2>Related quotes</h2>
                      {totals
                        .filter((t) => t.r.data.vendor === v.data.name)
                        .map((t) => (
                          <div className="line" key={t.r.id}>
                            {str(t.r.data.name)}
                            <b>{money(t.total)}</b>
                          </div>
                        ))}
                      <button
                        className="outline"
                        onClick={() => {
                          open("quote");
                          setFields({
                            vendor: str(v.data.name),
                            category: str(v.data.category),
                            status: "Pending",
                          });
                        }}
                      >
                        Add quote
                      </button>
                    </section>
                  ) : (
                    <p>Vendor not found.</p>
                  );
                })()}
              {section === "Settings" && (
                <section className="panel">
                  <h2>Workspace settings</h2>
                  <p>{initial.workspace}</p>
                  {initial.role === "owner" && (
                    <button
                      className="outline"
                      onClick={() => {
                        open("workspaceSettings");
                        setFields({ name: initial.workspace });
                      }}
                    >
                      Rename workspace
                    </button>
                  )}
                  <h2>Event settings</h2>
                  <p>
                    {event.name} · {event.venue}
                  </p>
                  <button
                    className="outline"
                    onClick={() => {
                      open("settings");
                      setFields({
                        name: event.name,
                        date: event.date,
                        venue: event.venue,
                        timezone: event.timezone,
                        budget: formatMinor(event.budget),
                        currency: event.currency,
                        adults: String(event.adults),
                        children: String(event.children),
                      });
                    }}
                  >
                    Edit event
                  </button>{" "}
                  <button
                    className="outline"
                    onClick={() => open("createEvent")}
                  >
                    Create workspace and wedding
                  </button>{" "}
                  {initial.role === "owner" && (
                    <>
                      <button
                        className="outline"
                        onClick={() => open("createWedding")}
                      >
                        Add wedding to workspace
                      </button>{" "}
                      <button
                        className="outline"
                        onClick={() =>
                          send("archive", undefined, {
                            archived: !event.archived,
                          })
                        }
                      >
                        {event.archived ? "Restore wedding" : "Archive wedding"}
                      </button>{" "}
                      <button
                        className="danger"
                        onClick={() => open("deleteEvent")}
                      >
                        Delete wedding
                      </button>{" "}
                      <button
                        className="outline"
                        onClick={() => open("invite")}
                      >
                        Invite collaborator
                      </button>
                    </>
                  )}
                </section>
              )}
              {section === "Account" && (
                <section className="panel">
                  <h2>{initial.user}</h2>
                  <p>
                    {initial.workspace} · {initial.role}
                  </p>
                  <form
                    onSubmit={async (e) => {
                      e.preventDefault();
                      const f = new FormData(e.currentTarget);
                      const res = await fetch("/api/auth/update-user", {
                        method: "POST",
                        headers: { "Content-Type": "application/json" },
                        body: JSON.stringify({ name: f.get("name") }),
                      });
                      if (res.ok) location.reload();
                      else setError("Account update failed");
                    }}
                  >
                    <label>
                      Display name
                      <input name="name" required defaultValue={initial.user} />
                    </label>
                    <button className="outline">Save account</button>
                  </form>
                  {error && <p role="alert">{error}</p>}
                  <button
                    className="outline"
                    onClick={async () => {
                      await fetch("/api/auth/sign-out", {
                        method: "POST",
                        headers: { "Content-Type": "application/json" },
                        body: "{}",
                      });
                      location.href = "/";
                    }}
                  >
                    <LogOut size={16} /> Sign out
                  </button>
                </section>
              )}
              {section === "Documents" && (
                <section className="panel">
                  <h2>Export documents</h2>
                  <label className="checklabel">
                    <input
                      type="checkbox"
                      checked={includeContacts}
                      onChange={(e) => setIncludeContacts(e.target.checked)}
                    />{" "}
                    Include personal contact details
                  </label>
                  {[
                    "Contacts",
                    "Run of show",
                    "Budget",
                    "Comparison",
                    "Payments",
                    "Conflicts",
                    "Calendar",
                  ].map((t) => (
                    <div className="line" key={t}>
                      {t}
                      <button className="outline" onClick={() => exportCsv(t)}>
                        <Download size={15} /> Export
                      </button>
                    </div>
                  ))}
                  <label>
                    Individual vendor briefing
                    <select
                      value={briefVendor}
                      onChange={(e) => setBriefVendor(e.target.value)}
                    >
                      <option value="">Select vendor</option>
                      {vendors.map((v) => (
                        <option key={v.id} value={v.id}>
                          {str(v.data.name)}
                        </option>
                      ))}
                    </select>
                  </label>
                  <button
                    className="outline"
                    disabled={!briefVendor}
                    onClick={() => {
                      logExport("Vendor briefing");
                      setPrintReport("brief");
                      setTimeout(() => window.print(), 0);
                    }}
                  >
                    Print vendor briefing
                  </button>
                  <button
                    className="outline"
                    onClick={() => {
                      logExport("Run of show");
                      setPrintReport("run");
                      setTimeout(() => window.print(), 0);
                    }}
                  >
                    Print run of show / PDF
                  </button>
                  <div className="line">
                    {[
                      "Contacts",
                      "Budget",
                      "Comparison",
                      "Payments",
                      "Conflicts",
                    ].map((t) => (
                      <button
                        className="outline"
                        key={t}
                        onClick={() => {
                          logExport(t + " report");
                          setPrintReport(t);
                          setTimeout(() => window.print(), 0);
                        }}
                      >
                        Print {t}
                      </button>
                    ))}
                  </div>
                </section>
              )}
              {kind && section !== "Vendors" && section !== "Timeline" && (
                <div className="panel listpanel">
                  <h2>
                    {section === "Timeline" && view === "Schedule"
                      ? "Schedule"
                      : section + " records"}
                  </h2>
                  {rows(kind)
                    .slice()
                    .sort((a, b) =>
                      section === "Timeline"
                        ? Date.parse(str(a.data.start)) -
                          Date.parse(str(b.data.start))
                        : 0,
                    )
                    .map((r) => (
                      <div className="recordrow" key={r.id}>
                        <div>
                          <b>{str(r.data.name)}</b>
                          <small>
                            {[
                              r.data.category,
                              r.data.status,
                              r.data.start,
                              r.data.contact,
                            ]
                              .filter(Boolean)
                              .map(str)
                              .join(" · ")}
                          </small>
                          {kind === "quote" && (
                            <small>
                              {money(
                                totals.find((t) => t.r.id === r.id)?.total ?? 0,
                              )}
                            </small>
                          )}
                        </div>
                        {kind === "task" && (
                          <button
                            className="outline"
                            onClick={() =>
                              send(
                                "save",
                                "task",
                                {
                                  ...r.data,
                                  status:
                                    r.data.status === "Done" ? "Open" : "Done",
                                },
                                r.id,
                              )
                            }
                          >
                            {r.data.status === "Done" ? "Reopen" : "Mark done"}
                          </button>
                        )}
                        <button
                          className="outline"
                          onClick={() => open(kind, r)}
                        >
                          Edit
                        </button>
                      </div>
                    ))}
                  {!rows(kind).length && (
                    <p>No records yet. Add one to get started.</p>
                  )}
                </div>
              )}
              {section === "Activity" && (
                <section className="panel">
                  <h2>Workspace history</h2>
                  {rows("audit").map((r) => (
                    <div className="line" key={r.id}>
                      {str(r.data.name)}
                      <small>{new Date(r.createdAt).toLocaleString()}</small>
                    </div>
                  ))}
                </section>
              )}
            </>
          )}
        </main>
        <footer>
          Thirteen Vendors{" "}
          <span>
            Private workspace ·{" "}
            {initial.demo ? "Demonstration data" : initial.workspace}
          </span>
        </footer>
      </div>
      {printReport && (
        <div className="printreport">
          <h1>{event.name}</h1>
          <p>
            {dateLabel} · {event.venue}
          </p>
          <h2>
            {printReport === "brief"
              ? "Vendor briefing"
              : printReport === "run"
                ? "Wedding-day run of show"
                : printReport}
          </h2>
          {printReport === "brief" && (
            <p>
              {str(vendors.find((v) => v.id === briefVendor)?.data.name)}{" "}
              {includeContacts
                ? str(vendors.find((v) => v.id === briefVendor)?.data.phone)
                : ""}
            </p>
          )}
          {printReport === "Contacts" &&
            vendors.map((r) => (
              <div className="line" key={r.id}>
                {str(r.data.name)} · {str(r.data.category)}{" "}
                {includeContacts &&
                  " · " + str(r.data.phone) + " · " + str(r.data.email)}
              </div>
            ))}
          {(printReport === "Budget" || printReport === "Comparison") &&
            totals.map((t) => (
              <div className="line" key={t.r.id}>
                {str(t.r.data.name)} · {money(t.total)}{" "}
                {t.unknown.length
                  ? " · Unknown charges: " + t.unknown.join(", ")
                  : ""}
              </div>
            ))}
          {printReport === "Payments" &&
            payments.map((r) => (
              <div className="line" key={r.id}>
                {str(r.data.name)} · {money(Number(r.data.amount))} ·{" "}
                {str(r.data.date)}
              </div>
            ))}
          {printReport === "Conflicts" &&
            findings.map((f, i) => (
              <div className="line" key={i}>
                {f.activity} · {f.message}
              </div>
            ))}
          {["brief", "run"].includes(printReport) &&
            activities
              .filter(
                (r) =>
                  printReport !== "brief" ||
                  r.data.vendor ===
                    vendors.find((v) => v.id === briefVendor)?.data.name,
              )
              .sort(
                (a, b) =>
                  Date.parse(str(a.data.start)) - Date.parse(str(b.data.start)),
              )
              .map((r) => (
                <div className="line" key={r.id}>
                  {new Intl.DateTimeFormat("en-US", {
                    timeZone: event.timezone,
                    dateStyle: "medium",
                    timeStyle: "short",
                  }).format(new Date(str(r.data.start)))}{" "}
                  · {str(r.data.name)} · {str(r.data.location)}
                </div>
              ))}
        </div>
      )}
      {modal && (
        <AccessibleDialog
          title={"Edit " + modal}
          onClose={() => setModal(null)}
        >
          <div className="panelhead">
            <h2>
              {editing ? "Edit" : "Add"} {modal}
            </h2>
            <button aria-label="Close" onClick={() => setModal(null)}>
              ×
            </button>
          </div>
          <form onSubmit={submit}>
            {modal === "deleteEvent" && (
              <p>
                Type {event.name} to permanently delete this wedding and its
                records.
              </p>
            )}
            {(modal === "workspaceSettings"
              ? ["name"]
              : modal === "deleteEvent"
                ? ["confirm"]
                : modal === "invite"
                  ? ["email", "role"]
                  : modal === "vendor"
                    ? [
                        "name",
                        "category",
                        "status",
                        "contact",
                        "email",
                        "phone",
                        "website",
                        "address",
                        "arrival",
                        "departure",
                        "setup",
                        "teardown",
                        "equipment",
                        "responsibilities",
                        "notes",
                      ]
                    : modal === "quote"
                      ? ["name", "vendor", "category", "status"]
                      : modal === "activity"
                        ? [
                            "name",
                            "start",
                            "minutes",
                            "vendor",
                            "location",
                            "responsible",
                            "earliest",
                            "latest",
                            "arrival",
                            "departure",
                            "setup",
                            "teardown",
                            "travelBefore",
                            "coverageMinutes",
                            "venueOpen",
                            "venueClose",
                            "resources",
                          ]
                        : modal === "payment"
                          ? ["name", "amount", "status", "date", "vendor"]
                          : modal === "scenario"
                            ? ["name", "guests", "adults", "children", "hours"]
                            : modal === "settings" ||
                                modal === "createEvent" ||
                                modal === "createWedding"
                              ? [
                                  "name",
                                  "date",
                                  "timezone",
                                  "venue",
                                  "budget",
                                  ...(modal === "settings"
                                    ? ["currency", "adults", "children"]
                                    : []),
                                  ...(modal === "createEvent" ||
                                  modal === "createWedding"
                                    ? ["guests"]
                                    : []),
                                ]
                              : modal === "expense"
                                ? ["name", "amount", "category"]
                                : modal === "allocation"
                                  ? ["name", "amount"]
                                  : modal === "contract"
                                    ? [
                                        "name",
                                        "amount",
                                        "status",
                                        "vendor",
                                        "date",
                                        "quoteId",
                                      ]
                                    : [
                                        "name",
                                        "status",
                                        "responsible",
                                        "vendor",
                                        "date",
                                        "notes",
                                      ]
            ).map((k) => (
              <label key={k}>
                {k}
                {[
                  "lines",
                  "predecessors",
                  "dependencies",
                  "resources",
                  "notes",
                ].includes(k) ? (
                  <textarea
                    required={k === "lines"}
                    value={
                      fields[k] ??
                      (k === "lines"
                        ? '[{"id":"base","name":"Base price","unit":"fixed","amount":0}]'
                        : k === "predecessors"
                          ? "[]"
                          : "")
                    }
                    onChange={(e) =>
                      setFields({ ...fields, [k]: e.target.value })
                    }
                  />
                ) : (
                  <input
                    required={k === "name" || k === "email" || k === "role"}
                    type={
                      [
                        "minutes",
                        "amount",
                        "guests",
                        "adults",
                        "children",
                        "hours",
                        "budget",
                      ].includes(k)
                        ? "number"
                        : k === "date"
                          ? "date"
                          : "text"
                    }
                    value={fields[k] ?? ""}
                    onChange={(e) =>
                      setFields({ ...fields, [k]: e.target.value })
                    }
                  />
                )}
              </label>
            ))}
            {editing && modal === "quote" && (
              <div className="component">
                <button
                  type="button"
                  className="outline"
                  onClick={() => {
                    setEditing(null);
                    setFields({
                      ...fields,
                      name: fields.name + " copy",
                      status: "Pending",
                    });
                  }}
                >
                  Duplicate quote
                </button>
                {rows("quoteRevision")
                  .filter((r) => r.data.quoteId === editing.id)
                  .map((r) => (
                    <details key={r.id}>
                      <summary>
                        Previous revision ·{" "}
                        {new Date(r.createdAt).toLocaleString()}
                      </summary>
                      <pre>{JSON.stringify(r.data.lines, null, 2)}</pre>
                    </details>
                  ))}
              </div>
            )}
            {editing && (modal === "vendor" || modal === "quote") && (
              <Attachments eventId={event.id} recordId={editing.id} />
            )}
            {modal === "activity" && (
              <fieldset className="lineeditor">
                <legend>Dependencies</legend>
                {activities
                  .filter((r) => r.id !== editing?.id)
                  .map((r) => {
                    let deps: {
                      from: string;
                      type: "FS" | "SS" | "FF";
                      lag: number;
                    }[] = [];
                    try {
                      deps = fields.dependencies
                        ? JSON.parse(fields.dependencies)
                        : (
                            JSON.parse(fields.predecessors || "[]") as string[]
                          ).map((from) => ({ from, type: "FS", lag: 0 }));
                    } catch {}
                    const dep = deps.find((d) => d.from === r.id);
                    const update = (next: typeof deps) =>
                      setFields({
                        ...fields,
                        dependencies: JSON.stringify(next),
                        predecessors: "[]",
                      });
                    return (
                      <div className="component" key={r.id}>
                        <label className="checklabel">
                          <input
                            type="checkbox"
                            checked={!!dep}
                            onChange={(e) =>
                              update(
                                e.target.checked
                                  ? [
                                      ...deps,
                                      { from: r.id, type: "FS", lag: 0 },
                                    ]
                                  : deps.filter((d) => d.from !== r.id),
                              )
                            }
                          />
                          {str(r.data.name)}
                        </label>
                        {dep && (
                          <>
                            <label>
                              Dependency type
                              <select
                                value={dep.type}
                                onChange={(e) =>
                                  update(
                                    deps.map((d) =>
                                      d.from === r.id
                                        ? {
                                            ...d,
                                            type: e.target
                                              .value as typeof dep.type,
                                          }
                                        : d,
                                    ),
                                  )
                                }
                              >
                                <option value="FS">Finish to start</option>
                                <option value="SS">Start to start</option>
                                <option value="FF">Finish to finish</option>
                              </select>
                            </label>
                            <label>
                              Lead or lag in minutes
                              <input
                                type="number"
                                value={dep.lag}
                                onChange={(e) =>
                                  update(
                                    deps.map((d) =>
                                      d.from === r.id
                                        ? {
                                            ...d,
                                            lag: Math.trunc(+e.target.value),
                                          }
                                        : d,
                                    ),
                                  )
                                }
                              />
                            </label>
                          </>
                        )}
                      </div>
                    );
                  })}
                <label className="checklabel">
                  <input
                    type="checkbox"
                    checked={fields.locked === "true"}
                    onChange={(e) =>
                      setFields({ ...fields, locked: String(e.target.checked) })
                    }
                  />{" "}
                  Lock activity
                </label>
              </fieldset>
            )}
            {modal === "quote" && (
              <fieldset className="lineeditor">
                <legend>Pricing components</legend>
                <label>
                  Category template
                  <select
                    defaultValue=""
                    onChange={(e) => {
                      const items = quoteTemplates[e.target.value];
                      if (
                        items &&
                        (!lines.length ||
                          confirm(
                            "Replace current pricing components with this template?",
                          ))
                      )
                        setLines(
                          items.map((name) => ({
                            id: crypto.randomUUID(),
                            name,
                            unit: "fixed",
                            amount: 0,
                            unknown: true,
                          })),
                        );
                    }}
                  >
                    <option value="">Choose template</option>
                    {Object.keys(quoteTemplates).map((k) => (
                      <option key={k}>{k}</option>
                    ))}
                  </select>
                </label>
                {lines.map((l, i) => (
                  <div className="component" key={l.id}>
                    <label>
                      Component name
                      <input
                        required
                        value={l.name}
                        onChange={(e) =>
                          setLines(
                            lines.map((x, j) =>
                              j === i ? { ...x, name: e.target.value } : x,
                            ),
                          )
                        }
                      />
                    </label>
                    <label>
                      Pricing model
                      <select
                        value={l.unit}
                        onChange={(e) =>
                          setLines(
                            lines.map((x, j) =>
                              j === i
                                ? { ...x, unit: e.target.value as Line["unit"] }
                                : x,
                            ),
                          )
                        }
                      >
                        {[
                          "fixed",
                          "guest",
                          "adult",
                          "child",
                          "hour",
                          "item",
                          "table",
                          "percent",
                          "minimum",
                          "tier",
                          "discount",
                        ].map((u) => (
                          <option key={u}>{u}</option>
                        ))}
                      </select>
                    </label>
                    <label>
                      {l.unit === "percent" ? "Percentage" : "Amount"}
                      <input
                        type="number"
                        min="0"
                        step=".01"
                        value={formatMinor(l.amount)}
                        onChange={(e) =>
                          setLines(
                            lines.map((x, j) =>
                              j === i
                                ? {
                                    ...x,
                                    amount: minorUnits(e.target.value || "0"),
                                  }
                                : x,
                            ),
                          )
                        }
                      />
                    </label>
                    {["percent", "minimum", "discount"].includes(l.unit) && (
                      <fieldset>
                        <legend>Apply to earlier components</legend>
                        {lines.slice(0, i).map((b) => (
                          <label className="checklabel" key={b.id}>
                            <input
                              type="checkbox"
                              checked={l.bases?.includes(b.id) ?? false}
                              onChange={(e) =>
                                setLines(
                                  lines.map((x, j) =>
                                    j === i
                                      ? {
                                          ...x,
                                          bases: e.target.checked
                                            ? [...(x.bases ?? []), b.id]
                                            : (x.bases ?? []).filter(
                                                (id) => id !== b.id,
                                              ),
                                        }
                                      : x,
                                  ),
                                )
                              }
                            />
                            {b.name}
                          </label>
                        ))}
                      </fieldset>
                    )}
                    {l.unit === "percent" && (
                      <label>
                        Rounding
                        <select
                          value={l.rounding ?? "half-up"}
                          onChange={(e) =>
                            setLines(
                              lines.map((x, j) =>
                                j === i
                                  ? {
                                      ...x,
                                      rounding: e.target
                                        .value as Line["rounding"],
                                    }
                                  : x,
                              ),
                            )
                          }
                        >
                          <option>half-up</option>
                          <option>up</option>
                          <option>down</option>
                        </select>
                      </label>
                    )}
                    {l.unit === "tier" && (
                      <fieldset>
                        <legend>Guest pricing tiers</legend>
                        {(l.tiers ?? []).map((t, k) => (
                          <div className="component" key={k}>
                            <label>
                              Maximum guests
                              <input
                                type="number"
                                min="0"
                                value={t.upTo}
                                onChange={(e) =>
                                  setLines(
                                    lines.map((x, j) =>
                                      j === i
                                        ? {
                                            ...x,
                                            tiers: x.tiers?.map((v, n) =>
                                              n === k
                                                ? {
                                                    ...v,
                                                    upTo: Math.max(
                                                      0,
                                                      Math.floor(
                                                        +e.target.value,
                                                      ),
                                                    ),
                                                  }
                                                : v,
                                            ),
                                          }
                                        : x,
                                    ),
                                  )
                                }
                              />
                            </label>
                            <label>
                              Package amount
                              <input
                                type="number"
                                min="0"
                                step=".01"
                                value={formatMinor(t.amount)}
                                onChange={(e) =>
                                  setLines(
                                    lines.map((x, j) =>
                                      j === i
                                        ? {
                                            ...x,
                                            tiers: x.tiers?.map((v, n) =>
                                              n === k
                                                ? {
                                                    ...v,
                                                    amount: minorUnits(
                                                      e.target.value || "0",
                                                    ),
                                                  }
                                                : v,
                                            ),
                                          }
                                        : x,
                                    ),
                                  )
                                }
                              />
                            </label>
                          </div>
                        ))}
                        <button
                          type="button"
                          className="outline"
                          onClick={() =>
                            setLines(
                              lines.map((x, j) =>
                                j === i
                                  ? {
                                      ...x,
                                      tiers: [
                                        ...(x.tiers ?? []),
                                        { upTo: 100, amount: 0 },
                                      ],
                                    }
                                  : x,
                              ),
                            )
                          }
                        >
                          Add tier
                        </button>
                      </fieldset>
                    )}
                    {["fixed", "item", "table", "hour"].includes(l.unit) && (
                      <label>
                        Quantity
                        <input
                          type="number"
                          min="0"
                          value={l.quantity ?? 1}
                          onChange={(e) =>
                            setLines(
                              lines.map((x, j) =>
                                j === i
                                  ? {
                                      ...x,
                                      quantity: Math.max(
                                        0,
                                        Math.floor(+e.target.value),
                                      ),
                                    }
                                  : x,
                              ),
                            )
                          }
                        />
                      </label>
                    )}
                    {(["optional", "selected", "refundable"] as const).map(
                      (flag) => (
                        <label className="checklabel" key={flag}>
                          <input
                            type="checkbox"
                            checked={!!l[flag]}
                            onChange={(e) =>
                              setLines(
                                lines.map((x, j) =>
                                  j === i
                                    ? { ...x, [flag]: e.target.checked }
                                    : x,
                                ),
                              )
                            }
                          />
                          {flag}
                        </label>
                      ),
                    )}
                    <label className="checklabel">
                      <input
                        type="checkbox"
                        checked={!!l.unknown}
                        onChange={(e) =>
                          setLines(
                            lines.map((x, j) =>
                              j === i ? { ...x, unknown: e.target.checked } : x,
                            ),
                          )
                        }
                      />{" "}
                      Unknown charge
                    </label>
                    <button
                      type="button"
                      className="danger"
                      onClick={() =>
                        setLines(
                          lines
                            .filter((_, j) => i !== j)
                            .map((x) => ({
                              ...x,
                              bases: x.bases?.filter((id) => id !== l.id),
                            })),
                        )
                      }
                    >
                      Remove component
                    </button>
                  </div>
                ))}
                <button
                  type="button"
                  className="outline"
                  onClick={() =>
                    setLines([
                      ...lines,
                      {
                        id: crypto.randomUUID(),
                        name: "",
                        unit: "fixed",
                        amount: 0,
                      },
                    ])
                  }
                >
                  Add component
                </button>
              </fieldset>
            )}
            {error && <p role="alert">{error}</p>}
            <button className="primary" disabled={busy}>
              Save
            </button>
            {editing && (
              <button
                type="button"
                className="danger"
                onClick={() => {
                  if (confirm("Delete this record?"))
                    send("delete", undefined, {}, editing.id);
                }}
              >
                Delete
              </button>
            )}
          </form>
        </AccessibleDialog>
      )}
    </div>
  );
}
