import { keepPreviousData, QueryClient, queryOptions } from "@tanstack/react-query";
import { createTRPCClient, httpBatchLink } from "@trpc/client";
import { createTRPCOptionsProxy } from "@trpc/tanstack-react-query";

import { pollFetch } from "./poll-fetch";

import type { AppRouter } from "@ming-her/api/router";

// Every query already polls each second. Growing pauses between retries only delay the recovery.
export const queryClient = new QueryClient({ defaultOptions: { queries: { retryDelay: 1000 } } });
export const trpcClient = createTRPCClient<AppRouter>({
  // Every procedure is a read. A mutation would need its own link with the plain fetch.
  links: [httpBatchLink({ url: "/trpc", fetch: pollFetch })],
});
export const trpc = createTRPCOptionsProxy<AppRouter>({ client: trpcClient, queryClient });
export type RouterContext = { queryClient: QueryClient; trpc: typeof trpc };
export type LiveData = NonNullable<Awaited<ReturnType<typeof trpcClient.live.query>>>;

export function liveQuery(conversationId: string | undefined) {
  return queryOptions({
    queryKey: ["live", conversationId],
    // The Worker answers null while nothing has changed since the version this tab sent.
    queryFn: async ({ client, queryKey }) => {
      const previous = client.getQueryData<LiveData>(queryKey);
      const since = previous?.version ?? undefined;
      const next = await trpcClient.live.query({ conversationId, since });
      return (next ?? previous) as LiveData;
    },
    refetchInterval: 1000,
    placeholderData: keepPreviousData,
  });
}
