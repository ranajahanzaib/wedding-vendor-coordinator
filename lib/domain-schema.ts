import {
  boolean,
  customType,
  index,
  integer,
  jsonb,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uniqueIndex,
} from "drizzle-orm/pg-core";
import { event, record, user } from "./schema";
export const category = pgTable(
  "vendor_category",
  {
    id: text("id").primaryKey(),
    eventId: text("event_id")
      .notNull()
      .references(() => event.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
  },
  (t) => [uniqueIndex("category_event_name").on(t.eventId, t.name)],
);
export const vendorDetail = pgTable("vendor_detail", {
  recordId: text("record_id")
    .primaryKey()
    .references(() => record.id, { onDelete: "cascade" }),
  categoryId: text("category_id").references(() => category.id),
  name: text("name").notNull(),
  status: text("status"),
  website: text("website"),
  address: text("address"),
});
export const vendorContact = pgTable("vendor_contact", {
  recordId: text("record_id")
    .primaryKey()
    .references(() => vendorDetail.recordId, { onDelete: "cascade" }),
  person: text("person"),
  email: text("email"),
  phone: text("phone"),
});
export const quoteDetail = pgTable("quote_detail", {
  recordId: text("record_id")
    .primaryKey()
    .references(() => record.id, { onDelete: "cascade" }),
  vendorId: text("vendor_id").references(() => vendorDetail.recordId, {
    onDelete: "set null",
  }),
  category: text("category"),
  status: text("status"),
});
export const quoteVersion = pgTable(
  "quote_version",
  {
    id: text("id").primaryKey(),
    quoteId: text("quote_id")
      .notNull()
      .references(() => quoteDetail.recordId, { onDelete: "cascade" }),
    version: integer("version").notNull(),
    createdAt: timestamp("created_at").notNull().defaultNow(),
  },
  (t) => [uniqueIndex("quote_version_number").on(t.quoteId, t.version)],
);
export const quoteLine = pgTable(
  "quote_line",
  {
    versionId: text("version_id")
      .notNull()
      .references(() => quoteVersion.id, { onDelete: "cascade" }),
    lineId: text("line_id").notNull(),
    position: integer("position").notNull(),
    name: text("name").notNull(),
    unit: text("unit").notNull(),
    amount: integer("amount").notNull(),
    quantity: integer("quantity"),
    optional: boolean("optional"),
    selected: boolean("selected"),
    unknown: boolean("unknown"),
    refundable: boolean("refundable"),
    rounding: text("rounding"),
    tiers: jsonb("tiers"),
  },
  (t) => [primaryKey({ columns: [t.versionId, t.lineId] })],
);
export const lineBase = pgTable(
  "quote_line_base",
  {
    versionId: text("version_id")
      .notNull()
      .references(() => quoteVersion.id, { onDelete: "cascade" }),
    lineId: text("line_id").notNull(),
    baseId: text("base_id").notNull(),
  },
  (t) => [primaryKey({ columns: [t.versionId, t.lineId, t.baseId] })],
);
export const activityDetail = pgTable("activity_detail", {
  recordId: text("record_id")
    .primaryKey()
    .references(() => record.id, { onDelete: "cascade" }),
  start: text("start").notNull(),
  minutes: integer("minutes").notNull(),
  vendor: text("vendor"),
  location: text("location"),
  locked: boolean("locked").notNull().default(false),
});
export const activityDependency = pgTable(
  "activity_dependency",
  {
    activityId: text("activity_id")
      .notNull()
      .references(() => activityDetail.recordId, { onDelete: "cascade" }),
    predecessorId: text("predecessor_id")
      .notNull()
      .references(() => activityDetail.recordId, { onDelete: "cascade" }),
    type: text("type").notNull(),
    lag: integer("lag").notNull(),
  },
  (t) => [primaryKey({ columns: [t.activityId, t.predecessorId] })],
);
export const financialEntry = pgTable("financial_entry", {
  recordId: text("record_id")
    .primaryKey()
    .references(() => record.id, { onDelete: "cascade" }),
  amount: integer("amount").notNull(),
  status: text("status"),
  dueDate: text("due_date"),
  category: text("category"),
});
export const scenarioDetail = pgTable("scenario_detail", {
  recordId: text("record_id")
    .primaryKey()
    .references(() => record.id, { onDelete: "cascade" }),
  adults: integer("adults").notNull(),
  children: integer("children").notNull(),
  hours: integer("hours").notNull(),
});
const bytes = customType<{ data: Buffer; driverData: Buffer }>({
  dataType: () => "bytea",
});
export const attachment = pgTable(
  "attachment",
  {
    id: text("id").primaryKey(),
    recordId: text("record_id")
      .notNull()
      .references(() => record.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    mime: text("mime").notNull(),
    content: bytes("content").notNull(),
    createdAt: timestamp("created_at").notNull().defaultNow(),
  },
  (t) => [index("attachment_record").on(t.recordId)],
);
export const eventLocation = pgTable(
  "event_location",
  {
    id: text("id").primaryKey(),
    eventId: text("event_id")
      .notNull()
      .references(() => event.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
  },
  (t) => [uniqueIndex("location_event_name").on(t.eventId, t.name)],
);
export const resource = pgTable(
  "resource",
  {
    id: text("id").primaryKey(),
    eventId: text("event_id")
      .notNull()
      .references(() => event.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
  },
  (t) => [uniqueIndex("resource_event_name").on(t.eventId, t.name)],
);
export const resourceAssignment = pgTable(
  "resource_assignment",
  {
    activityId: text("activity_id")
      .notNull()
      .references(() => activityDetail.recordId, { onDelete: "cascade" }),
    resourceId: text("resource_id")
      .notNull()
      .references(() => resource.id, { onDelete: "cascade" }),
  },
  (t) => [primaryKey({ columns: [t.activityId, t.resourceId] })],
);
export const contractDetail = pgTable("contract_detail", {
  recordId: text("record_id")
    .primaryKey()
    .references(() => record.id, { onDelete: "cascade" }),
  vendorId: text("vendor_id").references(() => vendorDetail.recordId, {
    onDelete: "set null",
  }),
  quoteId: text("quote_id").references(() => quoteDetail.recordId, {
    onDelete: "set null",
  }),
  amount: integer("amount"),
  status: text("status"),
  signedDate: text("signed_date"),
});
export const taskDetail = pgTable("task_detail", {
  recordId: text("record_id")
    .primaryKey()
    .references(() => record.id, { onDelete: "cascade" }),
  status: text("status"),
  responsible: text("responsible"),
  dueDate: text("due_date"),
  vendorId: text("vendor_id").references(() => vendorDetail.recordId, {
    onDelete: "set null",
  }),
});
export const auditDetail = pgTable("audit_detail", {
  recordId: text("record_id")
    .primaryKey()
    .references(() => record.id, { onDelete: "cascade" }),
  action: text("action").notNull(),
  actorId: text("actor_id").references(() => user.id, { onDelete: "set null" }),
});
export const exportDetail = pgTable("export_detail", {
  id: text("id").primaryKey(),
  eventId: text("event_id")
    .notNull()
    .references(() => event.id, { onDelete: "cascade" }),
  format: text("format").notNull(),
  document: text("document").notNull(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});
export const budgetCategory = pgTable("budget_category", {
  recordId: text("record_id")
    .primaryKey()
    .references(() => record.id, { onDelete: "cascade" }),
  allocation: integer("allocation").notNull(),
  contingency: boolean("contingency").notNull().default(false),
});
