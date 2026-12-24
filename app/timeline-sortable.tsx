"use client";
import {
  closestCenter,
  DndContext,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import {
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { GripVertical } from "lucide-react";
type Row = { id: string; data: Record<string, unknown> };
function Item({
  row,
  zone,
  onEdit,
}: {
  row: Row;
  zone: string;
  onEdit: (r: Row) => void;
}) {
  const { attributes, listeners, setNodeRef, transform, transition } =
    useSortable({ id: row.id, disabled: !!row.data.locked });
  return (
    <div
      className="recordrow"
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition }}
    >
      <button
        aria-label={"Move " + String(row.data.name)}
        disabled={!!row.data.locked}
        {...attributes}
        {...listeners}
      >
        <GripVertical size={18} />
      </button>
      <div>
        <b>{String(row.data.name)}</b>
        <small>
          {new Intl.DateTimeFormat("en-US", {
            timeZone: zone,
            dateStyle: "medium",
            timeStyle: "short",
          }).format(new Date(String(row.data.start)))}{" "}
          · {String(row.data.minutes)} min
        </small>
      </div>
      <button className="outline" onClick={() => onEdit(row)}>
        Edit
      </button>
    </div>
  );
}
export default function TimelineSortable({
  rows,
  zone,
  onEdit,
  onMove,
}: {
  rows: Row[];
  zone: string;
  onEdit: (r: Row) => void;
  onMove: (r: Row, start: string) => void;
}) {
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    }),
  );
  function end({ active, over }: DragEndEvent) {
    if (!over || active.id === over.id) return;
    const from = rows.find((r) => r.id === active.id),
      to = rows.find((r) => r.id === over.id);
    if (from && to && !from.data.locked) onMove(from, String(to.data.start));
  }
  return (
    <DndContext
      sensors={sensors}
      collisionDetection={closestCenter}
      onDragEnd={end}
    >
      <SortableContext
        items={rows.map((r) => r.id)}
        strategy={verticalListSortingStrategy}
      >
        {rows.map((r) => (
          <Item key={r.id} row={r} zone={zone} onEdit={onEdit} />
        ))}
      </SortableContext>
    </DndContext>
  );
}
