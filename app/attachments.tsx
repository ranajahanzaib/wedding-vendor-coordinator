"use client";
import { useEffect, useState } from "react";
type FileInfo = { id: string; name: string; mime: string };
export default function Attachments({
  eventId,
  recordId,
}: {
  eventId: string;
  recordId: string;
}) {
  const [files, setFiles] = useState<FileInfo[]>([]),
    [selected, setSelected] = useState<File | null>(null),
    [error, setError] = useState("");
  async function refresh() {
    const r = await fetch(
      "/api/attachments?" +
        new URLSearchParams({ event: eventId, record: recordId }),
    );
    if (r.ok) setFiles(await r.json());
    else setError("Unable to load attachments");
  }
  useEffect(() => {
    void refresh();
  }, [eventId, recordId]);
  async function upload() {
    if (!selected) return;
    const f = new FormData();
    f.set("event", eventId);
    f.set("record", recordId);
    f.set("file", selected);
    const r = await fetch("/api/attachments", { method: "POST", body: f });
    if (!r.ok) {
      setError(await r.text());
      return;
    }
    setSelected(null);
    setError("");
    await refresh();
  }
  return (
    <fieldset className="lineeditor">
      <legend>Private attachments</legend>
      {files.map((f) => (
        <div className="line" key={f.id}>
          <a
            className="vendorlink"
            href={
              "/api/attachments/" +
              f.id +
              "?event=" +
              encodeURIComponent(eventId)
            }
          >
            {f.name}
          </a>
          <button
            type="button"
            className="danger"
            onClick={async () => {
              if (confirm("Remove this attachment?")) {
                const r = await fetch(
                  "/api/attachments/" +
                    f.id +
                    "?event=" +
                    encodeURIComponent(eventId),
                  { method: "DELETE" },
                );
                if (r.ok) await refresh();
                else setError("Unable to remove attachment");
              }
            }}
          >
            Remove
          </button>
        </div>
      ))}
      <label>
        PDF, PNG or JPEG, up to 5 MB
        <input
          type="file"
          accept="application/pdf,image/png,image/jpeg"
          onChange={(e) => setSelected(e.target.files?.[0] ?? null)}
        />
      </label>
      <button
        type="button"
        className="outline"
        disabled={!selected}
        onClick={upload}
      >
        Upload
      </button>
      {error && <p role="alert">{error}</p>}
    </fieldset>
  );
}
