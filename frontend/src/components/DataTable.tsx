import {
  flexRender,
  getCoreRowModel,
  getFilteredRowModel,
  getSortedRowModel,
  useReactTable,
  type ColumnDef,
  type SortingState,
} from "@tanstack/react-table";
import { ArrowDown, ArrowUp, ChevronsUpDown, Pencil, Plus, Search, Trash2, type LucideIcon } from "lucide-react";
import { useMemo, useState, type ReactNode } from "react";
import { EmptyState } from "./EmptyState";

export interface Column<T> {
  id: string;
  header: string;
  cell: (row: T) => ReactNode;
  /** Text that search looks at. Leave out for columns search should skip. */
  text?: (row: T) => string;
  /** What sorting compares. Defaults to `text`. */
  sort?: (row: T) => string | number | null;
  align?: "right";
  width?: string;
}

interface Props<T extends { id: number; name: string }> {
  rows: T[];
  columns: Column<T>[];
  noun: [string, string];
  onOpen: (row: T) => void;
  onEdit: (row: T) => void;
  onDelete: (row: T) => void;
  onAdd: () => void;
  addLabel: string;
  filters?: ReactNode;
  emptyIcon: LucideIcon;
  emptyText: string;
  initialSort?: SortingState;
}

/** The shared table: search, sortable headings, Add, and Edit and Delete on each row (spec 4.6). */
export function DataTable<T extends { id: number; name: string }>(props: Props<T>) {
  const { rows, columns, noun, onOpen, onEdit, onDelete, onAdd, addLabel, filters, emptyIcon, emptyText } = props;
  const [sorting, setSorting] = useState<SortingState>(props.initialSort ?? []);
  const [search, setSearch] = useState("");

  const defs = useMemo<ColumnDef<T>[]>(
    () =>
      columns.map((c) => ({
        id: c.id,
        header: c.header,
        accessorFn: (row: T) => (c.sort ?? c.text ?? (() => null))(row),
        cell: (info) => c.cell(info.row.original),
        sortUndefined: "last",
        sortingFn: (a, b, id) => {
          const x = a.getValue(id) as string | number | null;
          const y = b.getValue(id) as string | number | null;
          if (x === y) return 0;
          if (x === null || x === "") return 1;
          if (y === null || y === "") return -1;
          if (typeof x === "number" && typeof y === "number") return x - y;
          return String(x).localeCompare(String(y), undefined, { sensitivity: "base", numeric: true });
        },
      })),
    [columns],
  );

  const table = useReactTable({
    data: rows,
    columns: defs,
    state: { sorting, globalFilter: search },
    onSortingChange: setSorting,
    sortDescFirst: false,
    onGlobalFilterChange: setSearch,
    globalFilterFn: (row, _id, value: string) => {
      const needle = value.trim().toLowerCase();
      if (!needle) return true;
      return columns.some((c) => c.text?.(row.original).toLowerCase().includes(needle));
    },
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getFilteredRowModel: getFilteredRowModel(),
  });

  const shown = table.getRowModel().rows;
  const nounFor = (n: number) => (n === 1 ? noun[0] : noun[1]);

  return (
    <div className="table-wrap">
      <div className="toolbar">
        <label className="search">
          <Search size={16} aria-hidden className="ic" />
          <span className="sr-only">Search {noun[1]}</span>
          <input
            type="search"
            placeholder={`Search ${noun[1]}`}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </label>
        {filters}
        <span className="row-count muted" aria-live="polite">
          {shown.length === rows.length
            ? `${rows.length} ${nounFor(rows.length)}`
            : `${shown.length} of ${rows.length} ${noun[1]}`}
        </span>
        <button className="btn btn-primary" onClick={onAdd}>
          <Plus size={16} aria-hidden />
          {addLabel}
        </button>
      </div>
      <div className="panel table-panel">
        {rows.length === 0 ? (
          <EmptyState icon={emptyIcon} text={emptyText} action={<button className="btn btn-primary" onClick={onAdd}><Plus size={16} aria-hidden />{addLabel}</button>} />
        ) : shown.length === 0 ? (
          <EmptyState icon={Search} text={`No ${noun[1]} match "${search.trim()}".`} action={<button className="btn btn-secondary" onClick={() => setSearch("")}>Clear search</button>} />
        ) : (
          <table className="table">
            <thead>
              {table.getHeaderGroups().map((group) => (
                <tr key={group.id}>
                  {group.headers.map((header) => {
                    const col = columns.find((c) => c.id === header.id)!;
                    const sorted = header.column.getIsSorted();
                    const Icon = sorted === "asc" ? ArrowUp : sorted === "desc" ? ArrowDown : ChevronsUpDown;
                    return (
                      <th
                        key={header.id}
                        style={{ width: col.width }}
                        className={col.align === "right" ? "right" : undefined}
                        aria-sort={sorted === "asc" ? "ascending" : sorted === "desc" ? "descending" : "none"}
                      >
                        <button className={`sort ${sorted ? "on" : ""}`} onClick={header.column.getToggleSortingHandler()}>
                          {flexRender(header.column.columnDef.header, header.getContext())}
                          <Icon size={13} aria-hidden className="ic" />
                        </button>
                      </th>
                    );
                  })}
                  <th className="actions-col">
                    <span className="sr-only">Actions</span>
                  </th>
                </tr>
              ))}
            </thead>
            <tbody>
              {shown.map((row) => (
                <tr
                  key={row.id}
                  tabIndex={0}
                  onClick={() => onOpen(row.original)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && e.target === e.currentTarget) onOpen(row.original);
                  }}
                >
                  {row.getVisibleCells().map((cell) => {
                    const col = columns.find((c) => c.id === cell.column.id)!;
                    return (
                      <td key={cell.id} className={col.align === "right" ? "right" : undefined}>
                        {flexRender(cell.column.columnDef.cell, cell.getContext())}
                      </td>
                    );
                  })}
                  <td className="row-actions" onClick={(e) => e.stopPropagation()}>
                    <button className="icon-btn" onClick={() => onEdit(row.original)} aria-label={`Edit ${row.original.name}`}>
                      <Pencil size={15} aria-hidden />
                    </button>
                    <button className="icon-btn danger" onClick={() => onDelete(row.original)} aria-label={`Delete ${row.original.name}`}>
                      <Trash2 size={15} aria-hidden />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
