"use client";

import { useRouter } from "next/navigation";

export default function DepartmentFilter({ departments, selected }: { departments: { id: number; name: string }[]; selected?: number }) {
  const router = useRouter();
  return (
    // Inline styles so it looks right even if the generated CSS is out of date.
    <label style={{ display: "flex", alignItems: "center", gap: 8, fontSize: "0.875rem", fontWeight: 600, color: "#064e3b" }}>
      Monitor department
      <select
        value={selected ?? ""}
        onChange={(e) => router.push(e.target.value ? `/home?dept=${e.target.value}` : "/home")}
        style={{ flex: 1, minWidth: 0, borderRadius: 8, border: "1px solid #cbd5e1", background: "#fff", color: "#0f172a", padding: "0.5rem" }}
      >
        <option value="">All departments</option>
        {departments.map((d) => (
          <option key={d.id} value={d.id}>{d.name}</option>
        ))}
      </select>
    </label>
  );
}
