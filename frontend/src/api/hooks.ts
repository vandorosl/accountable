import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useRef } from "react";
import { boardFromOrder, moveCard, orderOf, putBack } from "../lib/pipeline";
import type { Stage } from "../lib/stages";
import { api } from "./client";
import type {
  ActivityItem,
  Contact,
  ContactDetail,
  Dashboard,
  Deal,
  DealDetail,
  Meta,
  Organization,
  OrganizationDetail,
  Pipeline,
} from "./types";

export const keys = {
  meta: ["meta"] as const,
  dashboard: ["dashboard"] as const,
  pipeline: ["pipeline"] as const,
  organizations: ["organizations"] as const,
  organization: (id: number) => ["organization", id] as const,
  contacts: ["contacts"] as const,
  contact: (id: number) => ["contact", id] as const,
  deals: ["deals"] as const,
  deal: (id: number) => ["deal", id] as const,
};

export const useMeta = () => useQuery({ queryKey: keys.meta, queryFn: () => api.get<Meta>("/meta") });
export const useDashboard = () =>
  useQuery({ queryKey: keys.dashboard, queryFn: () => api.get<Dashboard>("/dashboard") });
export const usePipeline = () =>
  useQuery({ queryKey: keys.pipeline, queryFn: () => api.get<Pipeline>("/pipeline") });
export const useOrganizations = () =>
  useQuery({ queryKey: keys.organizations, queryFn: () => api.get<Organization[]>("/organizations") });
export const useContacts = () =>
  useQuery({ queryKey: keys.contacts, queryFn: () => api.get<Contact[]>("/contacts") });
export const useDeals = () => useQuery({ queryKey: keys.deals, queryFn: () => api.get<Deal[]>("/deals") });

export const useOrganization = (id: number, enabled = true) =>
  useQuery({
    queryKey: keys.organization(id),
    queryFn: () => api.get<OrganizationDetail>(`/organizations/${id}`),
    enabled,
  });
export const useContact = (id: number, enabled = true) =>
  useQuery({
    queryKey: keys.contact(id),
    queryFn: () => api.get<ContactDetail>(`/contacts/${id}`),
    enabled,
  });
export const useDeal = (id: number, enabled = true) =>
  useQuery({ queryKey: keys.deal(id), queryFn: () => api.get<DealDetail>(`/deals/${id}`), enabled });

/**
 * Any change can show up on several screens (lists, record pages, pipeline, dashboard, the
 * sidebar reminder), so every change marks all cached data as stale. With one user's data this
 * is cheap, and only what's on screen is fetched again.
 */
function useSaver<TVars, TResult>(fn: (vars: TVars) => Promise<TResult>) {
  const client = useQueryClient();
  return useMutation({ mutationFn: fn, onSuccess: () => client.invalidateQueries() });
}

export type RecordKind = "organization" | "contact" | "deal" | "activity";
const PATHS: Record<RecordKind, string> = {
  organization: "/organizations",
  contact: "/contacts",
  deal: "/deals",
  activity: "/activities",
};

export function useCreate<T>(kind: RecordKind) {
  return useSaver((body: Record<string, unknown>) => api.post<T>(PATHS[kind], body));
}

export function useUpdate<T>(kind: RecordKind) {
  return useSaver(({ id, body }: { id: number; body: Record<string, unknown> }) =>
    api.patch<T>(`${PATHS[kind]}/${id}`, body),
  );
}

export function useDelete(kind: RecordKind) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => api.delete(`${PATHS[kind]}/${id}`),
    onSuccess: (_data, id) => {
      // Everything else may show it; the record itself is gone, so don't fetch it again.
      const gone = (key: readonly unknown[]) => key[0] === kind && key[1] === id;
      return client.invalidateQueries({ predicate: (q) => !gone(q.queryKey) });
    },
  });
}

/** Mark a follow-up done or not done. Takes it off the dashboard straight away. */
export function useSetDone() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({ id, done }: { id: number; done: boolean }) =>
      api.patch<ActivityItem>(`/activities/${id}`, { done }),
    onMutate: async ({ id, done }) => {
      await client.cancelQueries({ queryKey: keys.dashboard });
      const previous = client.getQueryData<Dashboard>(keys.dashboard);
      if (previous && done) {
        const removed = previous.follow_ups.find((f) => f.id === id);
        const counts = { ...previous.follow_up_counts };
        if (removed?.follow_up_state === "overdue") counts.overdue -= 1;
        if (removed?.follow_up_state === "upcoming") counts.upcoming -= 1;
        client.setQueryData<Dashboard>(keys.dashboard, {
          ...previous,
          follow_ups: previous.follow_ups.filter((f) => f.id !== id),
          follow_up_counts: counts,
        });
      }
      return { previous };
    },
    onError: (_e, { id }, context) => {
      // Put back only this follow-up, so another one ticked since stays gone.
      const original = context?.previous?.follow_ups.find((f) => f.id === id);
      const current = client.getQueryData<Dashboard>(keys.dashboard);
      if (!original || !current || current.follow_ups.some((f) => f.id === id)) return;
      const index = context!.previous!.follow_ups.indexOf(original);
      const follow_ups = [...current.follow_ups];
      follow_ups.splice(Math.min(index, follow_ups.length), 0, original);
      const counts = { ...current.follow_up_counts };
      if (original.follow_up_state === "overdue") counts.overdue += 1;
      if (original.follow_up_state === "upcoming") counts.upcoming += 1;
      client.setQueryData<Dashboard>(keys.dashboard, { ...current, follow_ups, follow_up_counts: counts });
    },
    onSettled: () => client.invalidateQueries(),
  });
}

interface MoveVars {
  id: number;
  stage: Stage;
  index: number;
}

/**
 * Move a deal on the board. The board and its totals change at once, before the server answers;
 * a failure puts the card back (spec 3.6). Once the server answers, its order of the columns is
 * taken as the truth (plan, risk 1).
 */
export function useMoveDeal(today: string) {
  const client = useQueryClient();
  // Moves still waiting for the server. While another is pending, its own optimistic change
  // must survive, so a reply doesn't overwrite the board wholesale.
  const pending = useRef(0);
  const mutation = useMutation({
    mutationFn: ({ id, stage, index }: MoveVars) =>
      api.post<{ deal: Deal; columns: Partial<Record<Stage, number[]>> }>(`/deals/${id}/move`, { stage, index }),
    onSettled: () => client.invalidateQueries(),
  });
  const move = (vars: MoveVars, handlers: { onSuccess?: () => void; onError?: (error: unknown) => void } = {}) => {
    const before = client.getQueryData<Pipeline>(keys.pipeline);
    const from = before?.columns.find((c) => c.deals.some((d) => d.id === vars.id));
    const fromIndex = from?.deals.findIndex((d) => d.id === vars.id) ?? 0;
    const original = from?.deals[fromIndex];
    void client.cancelQueries({ queryKey: keys.pipeline });
    if (before) client.setQueryData(keys.pipeline, moveCard(before, vars.id, vars.stage, vars.index, today));
    pending.current += 1;
    // mutateAsync, not mutate(vars, callbacks): TanStack Query runs per-call callbacks only for
    // the latest call, so a second move started before the first answers would swallow the
    // first one's success, rollback and error.
    mutation.mutateAsync(vars).then(
      ({ columns }) => {
        pending.current -= 1;
        const board = client.getQueryData<Pipeline>(keys.pipeline);
        if (board && pending.current === 0) {
          client.setQueryData(keys.pipeline, boardFromOrder(board, { ...orderOf(board), ...columns }, today));
        }
        handlers.onSuccess?.();
      },
      (error: unknown) => {
        pending.current -= 1;
        // Put back only this card, so a move made since stays where it was put.
        const board = client.getQueryData<Pipeline>(keys.pipeline);
        if (board && original) client.setQueryData(keys.pipeline, putBack(board, original, fromIndex, today));
        handlers.onError?.(error);
      },
    );
  };
  return { move, isPending: mutation.isPending };
}
