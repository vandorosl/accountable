import {
  closestCenter,
  DndContext,
  getFirstCollision,
  pointerWithin,
  rectIntersection,
  type CollisionDetection,
  DragOverlay,
  KeyboardSensor,
  PointerSensor,
  useDroppable,
  useSensor,
  useSensors,
  type Announcements,
  type DragEndEvent,
  type DragOverEvent,
  type DragStartEvent,
  type UniqueIdentifier,
} from "@dnd-kit/core";
import { arrayMove, SortableContext, useSortable, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import * as Menu from "@radix-ui/react-dropdown-menu";
import { Columns3, Ellipsis, Plus } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState, type KeyboardEvent, type SyntheticEvent } from "react";
import { useNavigate } from "react-router";
import { useMeta, useMoveDeal, usePipeline } from "../api/hooks";
import type { Deal, Pipeline, PipelineColumn } from "../api/types";
import { LateBadge, StageDot } from "../components/Badges";
import { EmptyState } from "../components/EmptyState";
import { DealDialog } from "../components/forms";
import { LoadError, Loading } from "../components/Status";
import { useToast } from "../components/Toasts";
import { compactMoney, date, initials, localToday, money, percent } from "../lib/format";
import { boardCoordinates } from "../lib/keyboard";
import { boardFromOrder, orderOf } from "../lib/pipeline";
import { isOpen, STAGES, STAGE_COLOR, STAGE_LABEL, type Stage } from "../lib/stages";

type Order = Record<Stage, number[]>;
const COLUMN = "column:";

function CardBody({ deal }: { deal: Deal }) {
  return (
    <>
      <div className="card-name">{deal.name}</div>
      <div className="card-org">{deal.organization?.name ?? "No organization"}</div>
      <div className="card-meta">
        <span className="mono card-val">{money(deal.value_cents)}</span>
        <span className="mono muted" aria-label={`Probability ${percent(deal.probability)}`}>
          {percent(deal.probability)}
        </span>
      </div>
      <div className="card-foot">
        <span className="avatar" title={deal.main_contact ? `Main contact: ${deal.main_contact.name}` : "No main contact"}>
          {initials(deal.main_contact?.name)}
        </span>
        <span className={`mono ${deal.late ? "alert-text" : "muted"}`}>{date(deal.close_date)}</span>
      </div>
      {deal.late && (
        <div className="card-late">
          <LateBadge />
        </div>
      )}
    </>
  );
}

function MoveMenu({ deal, onMove }: { deal: Deal; onMove: (stage: Stage) => void }) {
  const navigate = useNavigate();
  const stop = (e: { stopPropagation: () => void }) => e.stopPropagation();
  return (
    <Menu.Root>
      <Menu.Trigger asChild>
        <button className="icon-btn card-menu" aria-label={`Actions for ${deal.name}`} onKeyDown={stop} onPointerDown={stop} onClick={stop}>
          <Ellipsis size={16} aria-hidden />
        </button>
      </Menu.Trigger>
      <Menu.Portal>
        <Menu.Content className="menu" align="end" sideOffset={4}>
          <Menu.Item className="menu-item" onSelect={() => navigate(`/deals/${deal.id}`)}>
            Open deal
          </Menu.Item>
          <Menu.Separator className="menu-sep" />
          <Menu.Label className="menu-label">Move to…</Menu.Label>
          {STAGES.filter((s) => s !== deal.stage).map((s) => (
            <Menu.Item key={s} className="menu-item" onSelect={() => onMove(s)}>
              <StageDot stage={s} />
              {STAGE_LABEL[s]}
            </Menu.Item>
          ))}
        </Menu.Content>
      </Menu.Portal>
    </Menu.Root>
  );
}

/** True when an event really started on this card, not in its menu (which React bubbles through the portal). */
function fromCard(e: SyntheticEvent<HTMLElement>) {
  const target = e.target as HTMLElement;
  return e.currentTarget.contains(target) && !target.closest(".card-menu");
}

function SortableCard({ deal, onMove }: { deal: Deal; onMove: (stage: Stage) => void }) {
  const navigate = useNavigate();
  const { attributes, listeners, setNodeRef, transform, transition, isDragging, active } = useSortable({ id: deal.id, data: { type: "card" } });
  const style = { transform: CSS.Transform.toString(transform), transition };
  const guarded = Object.fromEntries(
    Object.entries(listeners ?? {}).map(([name, handler]) => [
      name,
      (e: SyntheticEvent<HTMLElement>) => {
        if (fromCard(e)) (handler as (e: SyntheticEvent<HTMLElement>) => void)(e);
      },
    ]),
  );
  const onKeyDown = (e: KeyboardEvent<HTMLElement>) => {
    if (e.target !== e.currentTarget) return;
    listeners?.onKeyDown?.(e);
    // Enter opens the deal, but not while a card is being moved with the keyboard.
    if (e.key === "Enter" && !e.defaultPrevented && !active) navigate(`/deals/${deal.id}`);
  };
  return (
    <article
      ref={setNodeRef}
      style={style}
      className={`card ${isDragging ? "placeholder" : ""}`}
      data-testid={`card-${deal.id}`}
      {...attributes}
      {...guarded}
      onKeyDown={onKeyDown}
      onClick={(e) => fromCard(e) && navigate(`/deals/${deal.id}`)}
      aria-roledescription="deal card"
      aria-label={`${deal.name}, ${deal.organization?.name ?? "no organization"}, ${money(deal.value_cents)}, ${STAGE_LABEL[deal.stage]}${deal.late ? ", late" : ""}`}
    >
      <MoveMenu deal={deal} onMove={onMove} />
      <CardBody deal={deal} />
    </article>
  );
}

function Column({
  column,
  onAdd,
  onMove,
}: {
  column: PipelineColumn;
  onAdd: (stage: Stage) => void;
  onMove: (deal: Deal, stage: Stage) => void;
}) {
  const { setNodeRef, isOver } = useDroppable({
    id: `${COLUMN}${column.stage}`,
    data: { type: "column", children: column.deals.map((d) => d.id) },
  });
  const open = isOpen(column.stage);
  return (
    <section className={`col col-${column.stage} ${isOver ? "over" : ""}`} aria-label={`${STAGE_LABEL[column.stage]} column`} data-testid={`column-${column.stage}`}>
      <div className="col-head">
        <div className="col-title">
          <StageDot stage={column.stage} />
          {STAGE_LABEL[column.stage]}
          <span className="count" data-testid={`count-${column.stage}`}>
            {column.count}
          </span>
        </div>
        <div className="col-sums">
          <span className="mono" data-testid={`value-${column.stage}`} title="Total value (USD)">
            {money(column.value_cents)}
          </span>
          {open && (
            <span className="mono muted" data-testid={`expected-${column.stage}`} title="Expected revenue (USD)">
              {money(column.expected_revenue_cents)} exp.
            </span>
          )}
        </div>
      </div>
      <SortableContext id={column.stage} items={column.deals.map((d) => d.id)} strategy={verticalListSortingStrategy}>
        <div ref={setNodeRef} className="col-cards">
          {column.deals.map((d) => (
            <SortableCard key={d.id} deal={d} onMove={(s) => onMove(d, s)} />
          ))}
          {column.deals.length === 0 && <p className="col-empty serif">{open ? `No deals in ${STAGE_LABEL[column.stage]} yet.` : "Drop a deal here to close it."}</p>}
        </div>
      </SortableContext>
      {open && (
        <button className="add" onClick={() => onAdd(column.stage)}>
          <Plus size={14} aria-hidden />
          Add deal<span className="sr-only"> in {STAGE_LABEL[column.stage]}</span>
        </button>
      )}
    </section>
  );
}

function Summary({ board }: { board: Pipeline }) {
  const open = board.columns.filter((c) => isOpen(c.stage));
  const total = board.open.value_cents;
  return (
    <div className="pipe-sum" aria-label="Open pipeline summary">
      <div className="stack" aria-hidden>
        {open.map((c) =>
          c.value_cents > 0 ? <span key={c.stage} style={{ flex: c.value_cents / Math.max(total, 1), background: STAGE_COLOR[c.stage] }} /> : null,
        )}
        {total === 0 && <span style={{ flex: 1, background: "var(--line)" }} />}
      </div>
      <div className="keys">
        {open.map((c) => (
          <span key={c.stage}>
            <StageDot stage={c.stage} />
            {STAGE_LABEL[c.stage]}
            <b>{compactMoney(c.value_cents)}</b>
          </span>
        ))}
        <span className="tot">
          Open (USD)<b data-testid="open-value">{money(board.open.value_cents)}</b>
        </span>
        <span>
          Expected (USD)<b data-testid="open-expected">{money(board.open.expected_revenue_cents)}</b>
        </span>
      </div>
    </div>
  );
}

export function PipelinePage() {
  const meta = useMeta();
  const today = meta.data?.today ?? localToday();
  const query = usePipeline();
  const { move } = useMoveDeal(today);
  const toast = useToast();
  const [order, setOrder] = useState<Order | null>(null);
  const [activeId, setActiveId] = useState<number | null>(null);
  const [adding, setAdding] = useState<Stage | null>(null);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(KeyboardSensor, {
      coordinateGetter: boardCoordinates,
      // Space picks a card up and drops it (spec 4.8). Enter is left to open the deal.
      keyboardCodes: { start: ["Space"], cancel: ["Escape"], end: ["Space"] },
    }),
  );

  const lastOverId = useRef<UniqueIdentifier | null>(null);
  const movedToNewColumn = useRef(false);
  useEffect(() => {
    requestAnimationFrame(() => {
      movedToNewColumn.current = false;
    });
  }, [order]);

  const collisionDetection: CollisionDetection = useCallback(
    (args) => {
      const pointer = pointerWithin(args);
      const hits = pointer.length > 0 ? pointer : rectIntersection(args);
      let overId = getFirstCollision(hits, "id");
      if (overId != null) {
        if (typeof overId === "string" && overId.startsWith(COLUMN) && order) {
          // Over a column with cards: find the closest card in it.
          const ids = order[overId.slice(COLUMN.length) as Stage] ?? [];
          if (ids.length > 0) {
            overId =
              closestCenter({
                ...args,
                droppableContainers: args.droppableContainers.filter((c) => typeof c.id === "number" && ids.includes(c.id)),
              })[0]?.id ?? overId;
          }
        }
        lastOverId.current = overId;
        return [{ id: overId }];
      }
      // Just moved to a new column: the layout is still settling, so stay put.
      if (movedToNewColumn.current) lastOverId.current = activeId;
      return lastOverId.current != null ? [{ id: lastOverId.current }] : [];
    },
    [order, activeId],
  );

  const server = query.data;
  // While dragging, the board shows the order being dragged, with its totals.
  const board = useMemo(() => (server && order ? boardFromOrder(server, order, today) : server), [server, order, today]);
  const deals = useMemo(() => new Map(board?.columns.flatMap((c) => c.deals.map((d) => [d.id, d] as const)) ?? []), [board]);

  if (query.isPending) return <Loading />;
  if (query.isError || !board || !server) return <LoadError error={query.error} retry={() => query.refetch()} />;

  const findStage = (id: UniqueIdentifier, from: Order): Stage | undefined => {
    if (typeof id === "string" && id.startsWith(COLUMN)) return id.slice(COLUMN.length) as Stage;
    return (Object.keys(from) as Stage[]).find((s) => from[s].includes(Number(id)));
  };

  const commit = (id: number, stage: Stage, index: number) => {
    const original = server.columns.find((c) => c.deals.some((d) => d.id === id));
    const originalIndex = original?.deals.findIndex((d) => d.id === id);
    if (original?.stage === stage && originalIndex === index) return;
    const name = deals.get(id)?.name ?? "The deal";
    move(
      { id, stage, index },
      {
        // Only once the server has saved it (spec 3.6).
        onSuccess: () => original?.stage !== stage && toast(`${name} moved to ${STAGE_LABEL[stage]}`),
        onError: () => toast(`Couldn't move ${name}. The move wasn't saved. Check that Accountable is still running, then try again.`, { tone: "error" }),
      },
    );
  };

  const onDragStart = ({ active }: DragStartEvent) => {
    setActiveId(Number(active.id));
    setOrder(orderOf(server));
  };

  const onDragOver = ({ active, over }: DragOverEvent) => {
    if (!over || !order || over.id === active.id) return;
    const from = findStage(active.id, order);
    const to = findStage(over.id, order);
    if (!from || !to || from === to) return;
    movedToNewColumn.current = true;
    setOrder((prev) => {
      if (!prev) return prev;
      const id = Number(active.id);
      const target = prev[to].filter((x) => x !== id);
      const overIndex = typeof over.id === "string" ? target.length : target.indexOf(Number(over.id));
      const at = overIndex < 0 ? target.length : overIndex;
      return { ...prev, [from]: prev[from].filter((x) => x !== id), [to]: [...target.slice(0, at), id, ...target.slice(at)] };
    });
  };

  const onDragEnd = ({ active, over }: DragEndEvent) => {
    const current = order;
    setActiveId(null);
    setOrder(null);
    if (!over || !current) return;
    const id = Number(active.id);
    const stage = findStage(id, current);
    const overStage = findStage(over.id, current);
    if (!stage || !overStage) return;
    let column = current[stage];
    if (stage === overStage && typeof over.id === "number" && over.id !== id) {
      column = arrayMove(column, column.indexOf(id), column.indexOf(over.id));
    }
    commit(id, stage, column.indexOf(id));
  };

  const onDragCancel = () => {
    setActiveId(null);
    setOrder(null);
  };

  const label = (id: UniqueIdentifier) => deals.get(Number(id))?.name ?? "deal";
  const where = (id: UniqueIdentifier) => {
    const from = order ?? orderOf(board);
    const stage = findStage(id, from);
    if (!stage) return "";
    const position = typeof id === "number" ? from[stage].indexOf(id) + 1 : from[stage].length;
    return `${STAGE_LABEL[stage]}, position ${Math.max(position, 1)} of ${Math.max(from[stage].length, 1)}`;
  };
  const announcements: Announcements = {
    onDragStart: ({ active }) => `Picked up ${label(active.id)}. Use the arrow keys to move it, Space to drop it, Escape to cancel.`,
    onDragOver: ({ active, over }) => (over ? `${label(active.id)} is over ${where(over.id)}.` : `${label(active.id)} is not over a column.`),
    onDragEnd: ({ active, over }) => (over ? `Dropped ${label(active.id)} in ${where(over.id)}.` : `${label(active.id)} was dropped back where it was.`),
    onDragCancel: ({ active }) => `Moving ${label(active.id)} was cancelled.`,
  };

  const active = activeId !== null ? deals.get(activeId) : undefined;
  const empty = board.columns.every((c) => c.count === 0);

  return (
    <div className="pipe">
      <header className="pipe-head">
        <h1>Pipeline</h1>
        <Summary board={board} />
        <button className="btn btn-primary" onClick={() => setAdding("new")}>
          <Plus size={16} aria-hidden />
          Add deal
        </button>
      </header>
      {empty && (
        <div className="panel pipe-empty">
          <EmptyState icon={Columns3} text="No deals yet. Add one, and it shows up here as a card." action={<button className="btn btn-primary" onClick={() => setAdding("new")}>Add deal</button>} />
        </div>
      )}
      <DndContext
        sensors={sensors}
        collisionDetection={collisionDetection}
        onDragStart={onDragStart}
        onDragOver={onDragOver}
        onDragEnd={onDragEnd}
        onDragCancel={onDragCancel}
        accessibility={{
          announcements,
          screenReaderInstructions: {
            draggable: "To move a deal, press Space to pick it up, the arrow keys to move it, and Space again to drop it. Press Escape to cancel. Enter opens the deal.",
          },
        }}
      >
        <div className="board-scroll">
          <div className="board">
            {board.columns.map((column) => (
              <Column key={column.stage} column={column} onAdd={setAdding} onMove={(d, s) => commit(d.id, s, 0)} />
            ))}
          </div>
        </div>
        <DragOverlay dropAnimation={null}>{active ? <article className="card dragging"><CardBody deal={active} /></article> : null}</DragOverlay>
      </DndContext>
      <DealDialog open={adding !== null} onOpenChange={(o) => !o && setAdding(null)} stage={adding ?? undefined} />
    </div>
  );
}

