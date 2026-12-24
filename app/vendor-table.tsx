"use client";
import {
  createSortedRowModel,
  rowSortingFeature,
  sortFns,
  tableFeatures,
  useTable,
  type ColumnDef,
} from "@tanstack/react-table";
type Row = { id: string; data: Record<string, unknown> };
const features = tableFeatures({
  rowSortingFeature,
  sortedRowModel: createSortedRowModel(),
  sortFns,
});
const columns: ColumnDef<typeof features, Row>[] = [
  {
    id: "name",
    header: "Business name",
    accessorFn: (r) => String(r.data.name ?? ""),
  },
  {
    id: "category",
    header: "Category",
    accessorFn: (r) => String(r.data.category ?? ""),
  },
  {
    id: "status",
    header: "Status",
    accessorFn: (r) => String(r.data.status ?? ""),
  },
];
export default function VendorTable({
  rows,
  onEdit,
  eventId,
}: {
  rows: Row[];
  onEdit: (r: Row) => void;
  eventId: string;
}) {
  const table = useTable({
    features,
    columns,
    data: rows,
    getRowId: (r) => r.id,
  });
  return (
    <div className="tablewrap">
      <table>
        <caption className="sr-only">Vendor directory</caption>
        <thead>
          {table.getHeaderGroups().map((g) => (
            <tr key={g.id}>
              {g.headers.map((h) => (
                <th
                  key={h.id}
                  scope="col"
                  aria-sort={
                    h.column.getIsSorted() === "asc"
                      ? "ascending"
                      : h.column.getIsSorted() === "desc"
                        ? "descending"
                        : "none"
                  }
                >
                  <button onClick={h.column.getToggleSortingHandler()}>
                    <table.FlexRender header={h} />{" "}
                    {h.column.getIsSorted() === "asc"
                      ? "↑"
                      : h.column.getIsSorted() === "desc"
                        ? "↓"
                        : "↕"}
                  </button>
                </th>
              ))}
              <th scope="col">Action</th>
            </tr>
          ))}
        </thead>
        <tbody>
          {table.getRowModel().rows.map((r) => (
            <tr key={r.id}>
              {r.getAllCells().map((c) => (
                <td key={c.id}>
                  {c.column.id === "name" ? (
                    <a
                      className="vendorlink"
                      href={
                        "/vendors/" +
                        encodeURIComponent(r.original.id) +
                        "?event=" +
                        encodeURIComponent(eventId)
                      }
                    >
                      {String(r.original.data.name)}
                    </a>
                  ) : (
                    <table.FlexRender cell={c} />
                  )}
                </td>
              ))}
              <td>
                <button className="outline" onClick={() => onEdit(r.original)}>
                  Edit
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
