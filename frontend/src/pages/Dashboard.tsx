import { ArrowRight, CalendarCheck, ChartColumn, ChartSpline, Columns3, Handshake, History, Plus, SquarePen } from "lucide-react";
import { useState } from "react";
import { Link, useNavigate } from "react-router";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  LabelList,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
  type TooltipContentProps,
} from "recharts";
import type { NameType, ValueType } from "recharts/types/component/DefaultTooltipContent";
import { useDashboard, useSetDone } from "../api/hooks";
import type { ActivityItem, Dashboard as DashboardData } from "../api/types";
import { ActivityDialog, TypeIcon } from "../components/activity";
import { OverdueBadge, StageDot } from "../components/Badges";
import { EmptyState } from "../components/EmptyState";
import { DealDialog } from "../components/forms";
import { PageHeader } from "../components/Layout";
import { LoadError, Loading } from "../components/Status";
import { StageChangeText } from "../components/Timeline";
import { useToast } from "../components/Toasts";
import { compactMoney, longDate, money, monthLabel, percent, plural, shortDate } from "../lib/format";
import { countTicks } from "../lib/axis";
import { funnelBands } from "../lib/funnel";
import { STAGE_COLOR, STAGE_HEX } from "../lib/stages";

type Add = () => void;

/** The button an empty panel offers, to add the first record it would show (spec Q-3). */
function AddButton({ kind, onClick }: { kind: "deal" | "activity"; onClick: Add }) {
  return (
    <button className="btn btn-secondary btn-sm" onClick={onClick}>
      {kind === "deal" ? <Plus size={14} aria-hidden /> : <SquarePen size={14} aria-hidden />}
      {kind === "deal" ? "Add deal" : "Log activity"}
    </button>
  );
}

const AXIS = { fontFamily: "JetBrains Mono, monospace", fontSize: 11, fill: "#4A6872" };

function Headline({ data }: { data: DashboardData }) {
  const h = data.headline;
  const figures = [
    { label: "Open pipeline (USD)", value: money(h.open_pipeline_cents), note: `${plural(h.open_count, "open deal")}`, id: "open" },
    { label: "Expected revenue (USD)", value: money(h.expected_revenue_cents), note: "Value × probability of close", id: "expected" },
    {
      label: "Won this month (USD)",
      value: money(h.won_this_month_cents),
      note: h.won_this_month_count ? plural(h.won_this_month_count, "deal") : "No deals won yet this month",
      id: "won",
    },
    {
      label: "Win rate, last 12 months",
      value: percent(h.win_rate),
      note: h.won_12 + h.lost_12 ? `${h.won_12} won, ${h.lost_12} lost` : "No deals closed yet",
      id: "winrate",
    },
  ];
  return (
    <section className="panel kpis" aria-label="Headline figures">
      {figures.map((f) => (
        <div key={f.id} className="kpi">
          <div className="label">{f.label}</div>
          <div className="fig" data-testid={`kpi-${f.id}`}>
            {f.value}
          </div>
          <div className="note">{f.note}</div>
        </div>
      ))}
    </section>
  );
}

function RevenueTooltip({ active, payload }: TooltipContentProps<ValueType, NameType>) {
  if (!active || !payload?.length) return null;
  const row = payload[0].payload as { month: string; won_cents: number; won_count: number };
  return (
    <div className="chart-tip">
      <div className="tip-t">{monthLabel(row.month)} {row.month.slice(0, 4)}</div>
      <div className="tip-v">{money(row.won_cents)}</div>
      <div className="tip-s">{plural(row.won_count, "deal")} won</div>
    </div>
  );
}

function RevenueChart({ data, onAddDeal }: { data: DashboardData; onAddDeal: Add }) {
  const rows = data.months.map((m) => ({ ...m, dollars: m.won_cents / 100 }));
  const total = data.months.reduce((s, m) => s + m.won_cents, 0);
  const last = rows.length - 1;
  return (
    <section className="panel" aria-label="Revenue won">
      <div className="panel-head">
        <h2>Revenue won</h2>
        <span className="sub">Last 12 months, by close date · {money(total)} in all</span>
      </div>
      {data.months.every((m) => m.won_count === 0) ? (
        <EmptyState icon={ChartSpline} text="No deals won in the last 12 months. Won deals show up here by month." compact action={<AddButton kind="deal" onClick={onAddDeal} />} />
      ) : (
      <div className="chart-box" style={{ height: 240 }}>
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={rows} margin={{ top: 22, right: 56, left: 4, bottom: 0 }} accessibilityLayer>
            <CartesianGrid vertical={false} stroke="#E1E9EB" />
            <XAxis dataKey="month" tickFormatter={monthLabel} tick={AXIS} axisLine={false} tickLine={false} interval={0} />
            <YAxis tickFormatter={(v: number) => compactMoney(v * 100)} tick={AXIS} axisLine={false} tickLine={false} width={52} />
            <Tooltip content={RevenueTooltip} cursor={{ stroke: "#CDD8DB", strokeDasharray: "3 3" }} />
            <Area
              type="linear"
              dataKey="dollars"
              stroke="#06D6A0"
              strokeWidth={2.5}
              fill="#06D6A0"
              fillOpacity={0.12}
              dot={{ r: 3.5, fill: "#fff", stroke: "#06D6A0", strokeWidth: 2 }}
              activeDot={{ r: 5, fill: "#06D6A0", stroke: "#fff", strokeWidth: 2 }}
              isAnimationActive={false}
            >
              <LabelList
                dataKey="dollars"
                content={({ x, y, index, value }) =>
                  index === last ? (
                    <text x={Number(x) + 10} y={Number(y) + 4} className="endlabel">
                      {compactMoney(Number(value) * 100)}
                    </text>
                  ) : null
                }
              />
            </Area>
          </AreaChart>
        </ResponsiveContainer>
      </div>
      )}
    </section>
  );
}

function PipelineByStage({ data, onAddDeal }: { data: DashboardData; onAddDeal: Add }) {
  const navigate = useNavigate();
  const total = data.pipeline_by_stage.reduce((s, r) => s + r.value_cents, 0);
  return (
    <section className="panel" aria-label="Pipeline by stage">
      <div className="panel-head">
        <h2>Pipeline by stage</h2>
        <Link to="/pipeline" className="sub-link">
          Open pipeline <ArrowRight size={13} aria-hidden className="ic" />
        </Link>
      </div>
      {data.pipeline_by_stage.every((r) => r.count === 0) ? (
        <EmptyState icon={Columns3} text="No open deals. Add one to see the pipeline by stage." compact action={<AddButton kind="deal" onClick={onAddDeal} />} />
      ) : (
      <>
      <div className="stack" aria-hidden>
        {data.pipeline_by_stage.map((r) =>
          r.value_cents > 0 ? <span key={r.stage} style={{ flex: r.value_cents / Math.max(total, 1), background: STAGE_COLOR[r.stage] }} /> : null,
        )}
        {total === 0 && <span style={{ flex: 1, background: "var(--line)" }} />}
      </div>
      <table className="stage-list">
        <thead>
          <tr>
            <th>Stage</th>
            <th className="right">Deals</th>
            <th className="right">Value (USD)</th>
            <th className="right">Expected (USD)</th>
          </tr>
        </thead>
        <tbody>
          {data.pipeline_by_stage.map((r) => (
            <tr key={r.stage} onClick={() => navigate("/pipeline")}>
              <td>
                <Link to="/pipeline" className="sl-name">
                  <StageDot stage={r.stage} />
                  {r.label}
                </Link>
              </td>
              <td className="right mono">{r.count}</td>
              <td className="right mono">{money(r.value_cents)}</td>
              <td className="right mono muted">{money(r.expected_revenue_cents)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      </>
      )}
    </section>
  );
}

function Funnel({ data, onAddDeal }: { data: DashboardData; onAddDeal: Add }) {
  const values = data.funnel.map((f) => f.value_cents);
  const bands = funnelBands(values);
  const width = 330;
  const height = bands.length * 44;
  const labelX = 190 + 18;
  return (
    <section className="panel" aria-label="Funnel">
      <div className="panel-head">
        <h2>Funnel</h2>
        <span className="sub">Deals created in the last 12 months</span>
      </div>
      {values[0] === 0 ? (
        <EmptyState icon={Handshake} text="No deals created in the last 12 months." compact action={<AddButton kind="deal" onClick={onAddDeal} />} />
      ) : (
        <svg
          className="funnel-shape"
          viewBox={`0 0 ${width} ${height}`}
          role="img"
          aria-label={`Funnel: value of deals created in the last 12 months that reached each stage. ${data.funnel
            .map((f) => `${f.label} ${money(f.value_cents)}`)
            .join(", ")}.`}
        >
          {data.funnel.map((f, i) => (
            <g key={f.stage}>
              <polygon points={bands[i].points} fill={STAGE_HEX[f.stage]} stroke={STAGE_HEX[f.stage]} strokeWidth={3} strokeLinejoin="round" />
              <text x={labelX} y={bands[i].y + 17} className="fs-name">
                {f.label}
              </text>
              <text x={labelX} y={bands[i].y + 34} className="fs-val">
                {money(f.value_cents)}
              </text>
              <text x={width - 2} y={bands[i].y + 34} className="fs-pct" textAnchor="end">
                {Math.round(bands[i].share)}%
              </text>
            </g>
          ))}
        </svg>
      )}
    </section>
  );
}

function WonLostChart({ data, onAddDeal }: { data: DashboardData; onAddDeal: Add }) {
  const won = data.months.reduce((s, m) => s + m.won_count, 0);
  const lost = data.months.reduce((s, m) => s + m.lost_count, 0);
  // Whole, evenly spaced ticks with little headroom (see countTicks).
  const ticks = countTicks(Math.max(0, ...data.months.map((m) => Math.max(m.won_count, m.lost_count))));
  return (
    <section className="panel" aria-label="Deals won and lost">
      <div className="panel-head">
        <h2>Deals won and lost</h2>
        <div className="legend">
          <span>
            <span className="dot" style={{ background: "var(--sea-green)" }} />
            Won {won}
          </span>
          <span>
            <span className="dot" style={{ background: "var(--slate)" }} />
            Lost {lost}
          </span>
        </div>
      </div>
      {won + lost === 0 ? (
        <EmptyState icon={ChartColumn} text="No deals closed in the last 12 months. Won and lost deals show up here by month." compact action={<AddButton kind="deal" onClick={onAddDeal} />} />
      ) : (
      <div className="chart-box" style={{ height: 200 }}>
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data.months} margin={{ top: 8, right: 8, left: -18, bottom: 0 }} barGap={3} accessibilityLayer>
            <CartesianGrid vertical={false} stroke="#E1E9EB" />
            <XAxis dataKey="month" tickFormatter={monthLabel} tick={AXIS} axisLine={false} tickLine={false} interval={0} />
            <YAxis allowDecimals={false} domain={[0, ticks.at(-1)!]} ticks={ticks} interval={0} tick={AXIS} axisLine={false} tickLine={false} />
            <Tooltip
              cursor={{ fill: "rgba(205,216,219,.3)" }}
              content={({ active, payload }) => {
                if (!active || !payload?.length) return null;
                const m = payload[0].payload as DashboardData["months"][number];
                return (
                  <div className="chart-tip">
                    <div className="tip-t">{monthLabel(m.month)} {m.month.slice(0, 4)}</div>
                    <div className="tip-s">
                      {m.won_count} won ({money(m.won_cents)}) · {m.lost_count} lost ({money(m.lost_cents)})
                    </div>
                  </div>
                );
              }}
            />
            <Bar dataKey="won_count" name="Won" fill="#06D6A0" radius={[4, 4, 0, 0]} maxBarSize={14} isAnimationActive={false} />
            <Bar dataKey="lost_count" name="Lost" fill="#5B7A85" radius={[4, 4, 0, 0]} maxBarSize={14} isAnimationActive={false} />
          </BarChart>
        </ResponsiveContainer>
      </div>
      )}
    </section>
  );
}

function linkFor(item: { contact: ActivityItem["contact"]; deal: ActivityItem["deal"] }) {
  if (item.deal)
    return (
      <>
        <span className="muted">Deal · </span>
        <Link to={`/deals/${item.deal.id}`}>{item.deal.name}</Link>
      </>
    );
  if (item.contact)
    return (
      <>
        <span className="muted">Contact · </span>
        <Link to={`/contacts/${item.contact.id}`}>{item.contact.name}</Link>
      </>
    );
  return null;
}

function FollowUps({ data, onLog }: { data: DashboardData; onLog: Add }) {
  const setDone = useSetDone();
  const toast = useToast();
  // mutateAsync, not mutate(vars, callbacks): the rows share this hook, and TanStack Query runs
  // per-call callbacks only for the latest call, so a second tick would swallow the first's toast.
  const markDone = (item: ActivityItem) =>
    setDone.mutateAsync({ id: item.id, done: true }).then(
      () =>
        toast(`Marked done: ${item.description}`, {
          action: {
            label: "Undo",
            onClick: () =>
              setDone
                .mutateAsync({ id: item.id, done: false })
                .catch(() => toast("Couldn't undo. The follow-up is still marked done. Check that Accountable is still running, then try again.", { tone: "error" })),
          },
        }),
      () => toast("Couldn't mark the follow-up done. Check that Accountable is still running, then try again.", { tone: "error" }),
    );
  const { overdue, upcoming } = data.follow_up_counts;
  return (
    <section className="panel" aria-label="Follow-ups">
      <div className="panel-head">
        <h2>Follow-ups</h2>
        <div className="chips">
          {overdue > 0 && <span className="badge b-alert">{overdue} overdue</span>}
          <span className="tag">{upcoming} upcoming</span>
        </div>
      </div>
      {data.follow_ups.length === 0 ? (
        <EmptyState icon={CalendarCheck} text="Nothing to follow up in the next two weeks." compact action={<AddButton kind="activity" onClick={onLog} />} />
      ) : (
        <ul>
          {data.follow_ups.map((f) => (
            <li key={f.id} className="fu" data-testid={`follow-up-${f.id}`}>
              <input type="checkbox" className="check" aria-label={`Mark done: ${f.description}`} onChange={() => markDone(f)} />
              <TypeIcon type={f.type} />
              <div className="fu-main">
                <div className="fu-text" title={f.description}>
                  {f.description}
                </div>
                <div className="fu-link">{linkFor(f)}</div>
              </div>
              <div className="fu-date">
                {f.follow_up_state === "overdue" && <OverdueBadge />}
                <span className={`mono ${f.follow_up_state === "overdue" ? "alert-text" : "muted"}`}>{shortDate(f.follow_up_date!)}</span>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function RecentActivity({ data, onLog }: { data: DashboardData; onLog: Add }) {
  return (
    <section className="panel" aria-label="Recent activity">
      <div className="panel-head">
        <h2>Recent activity</h2>
      </div>
      {data.recent_activity.length === 0 ? (
        <EmptyState icon={History} text="Nothing has happened yet. Log an activity to see it here." compact action={<AddButton kind="activity" onClick={onLog} />} />
      ) : (
        <ul>
          {data.recent_activity.map((item) => (
            <li key={`${item.kind}${item.id}`} className="ac">
              {item.kind === "activity" ? (
                <TypeIcon type={item.type} />
              ) : (
                <span className="ti ti-stage">
                  <ArrowRight size={14} aria-hidden />
                </span>
              )}
              <div className="ac-main">
                {item.kind === "activity" ? (
                  <>
                    <div className="ac-text">{item.description}</div>
                    <div className="ac-rec">{linkFor(item)}</div>
                  </>
                ) : (
                  <>
                    <div className="ac-text quiet">
                      <StageChangeText item={item} />
                    </div>
                    <div className="ac-rec">{linkFor({ contact: null, deal: item.deal })}</div>
                  </>
                )}
              </div>
              <span className="ac-when muted mono">{shortDate(item.at)}</span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

export function Dashboard() {
  const query = useDashboard();
  const [dialog, setDialog] = useState<"deal" | "activity" | null>(null);
  const close = (o: boolean) => !o && setDialog(null);
  const addDeal = () => setDialog("deal");
  const logActivity = () => setDialog("activity");

  return (
    <>
      <PageHeader
        title="Dashboard"
        sub={query.data ? longDate(query.data.today) : undefined}
        actions={
          <>
            <button className="btn btn-secondary" onClick={() => setDialog("activity")}>
              <SquarePen size={16} aria-hidden />
              Log activity
            </button>
            <button className="btn btn-primary" onClick={() => setDialog("deal")}>
              <Plus size={16} aria-hidden />
              Add deal
            </button>
          </>
        }
      />
      {query.isPending ? (
        <Loading />
      ) : query.isError ? (
        <LoadError error={query.error} retry={() => query.refetch()} />
      ) : (
        <div className="layout">
          <div className="stack-col">
            <Headline data={query.data} />
            <RevenueChart data={query.data} onAddDeal={addDeal} />
            <div className="two">
              <PipelineByStage data={query.data} onAddDeal={addDeal} />
              <Funnel data={query.data} onAddDeal={addDeal} />
            </div>
            <WonLostChart data={query.data} onAddDeal={addDeal} />
          </div>
          <div className="stack-col rail">
            <FollowUps data={query.data} onLog={logActivity} />
            <RecentActivity data={query.data} onLog={logActivity} />
          </div>
        </div>
      )}
      <DealDialog open={dialog === "deal"} onOpenChange={close} />
      <ActivityDialog open={dialog === "activity"} onOpenChange={close} />
    </>
  );
}
