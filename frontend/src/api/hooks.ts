import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { moveCard } from "../lib/pipeline";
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
    onError: (_e, _v, context) => {
      if (context?.previous) client.setQueryData(keys.dashboard, context.previous);
    },
    onSettled: () => client.invalidateQueries(),
  });
}

/**
 * Move a deal on the board. The board and its totals change at once, before the server answers;
 * a failure puts them back (spec 3.6).
 */
export function useMoveDeal(today: string) {
  const client = useQueryClient();
  const mutation = useMutation({
    mutationFn: ({ id, stage, index }: { id: number; stage: Stage; index: number }) =>
      api.post<{ deal: Deal; columns: Record<string, number[]> }>(`/deals/${id}/move`, { stage, index }),
    onSettled: () => client.invalidateQueries(),
  });
  const move = (vars: { id: number; stage: Stage; index: number }, onFail?: (error: unknown) => void) => {
    const previous = client.getQueryData<Pipeline>(keys.pipeline);
    void client.cancelQueries({ queryKey: keys.pipeline });
    if (previous) client.setQueryData(keys.pipeline, moveCard(previous, vars.id, vars.stage, vars.index, today));
    mutation.mutate(vars, {
      onError: (error) => {
        if (previous) client.setQueryData(keys.pipeline, previous);
        onFail?.(error);
      },
    });
  };
  return { move, isPending: mutation.isPending };
}
