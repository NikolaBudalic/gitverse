import { useState } from "react";
import { QueryClient, useQuery, useInfiniteQuery } from "@tanstack/react-query";
import type { RepositoryName } from "../../adapters/github/address";
import {
  createRepositoryReader,
  type Progress,
  type RepositoryPreview,
} from "../../adapters/github/resolve";

function timed(signal: AbortSignal) {
  return AbortSignal.any([signal, AbortSignal.timeout(30_000)]);
}

export function useRepository(target: RepositoryName) {
  // Contain both the query cache and the request budget in this import.
  const [reader] = useState(() => createRepositoryReader(target));
  const [client] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            retry: false,
            networkMode: "always",
            staleTime: Infinity,
            gcTime: 0,
            refetchOnWindowFocus: false,
            refetchOnReconnect: false,
          },
        },
      }),
  );
  const [selection, setSelection] = useState<{
    name?: string;
    generation: number;
  }>({ generation: 0 });
  const [previous, setPrevious] = useState<RepositoryPreview>();
  const [progress, setProgress] = useState<Progress>({ step: "metadata" });

  const preview = useQuery(
    {
      queryKey: ["preview", selection.generation, selection.name],
      queryFn: async ({ signal }) => {
        // Skip a discarded Strict Mode mount before consuming a GitHub request.
        await Promise.resolve();
        signal.throwIfAborted();
        return reader.preview({
          ...(selection.name ? { branchName: selection.name } : {}),
          signal: timed(signal),
          onProgress: setProgress,
        });
      },
    },
    client,
  );

  const branches = useInfiniteQuery(
    {
      queryKey: ["branches"],
      enabled: false,
      initialPageParam: 1,
      queryFn: ({ pageParam, signal }) =>
        reader.listBranches(pageParam, timed(signal)),
      getNextPageParam: (page) => page.nextPage,
    },
    client,
  );

  function select(name?: string) {
    void client.cancelQueries({ queryKey: ["preview"] });
    if (preview.data) setPrevious(preview.data);
    const next = name ?? reader.defaultBranch;
    setProgress(next ? { step: "branch", name: next } : { step: "metadata" });
    setSelection((current) => ({
      ...(name ? { name } : {}),
      generation: current.generation + 1,
    }));
  }

  const defaultBranch = reader.defaultBranch;
  const names = new Set(defaultBranch ? [defaultBranch] : []);
  for (const page of branches.data?.pages ?? [])
    for (const name of page.names) names.add(name);
  return {
    defaultBranch,
    names: [...names],
    selected: selection.name ?? defaultBranch,
    visible: preview.data ?? previous,
    previous: !preview.data && !!previous,
    usage: reader.usage,
    progress,
    loading: preview.isFetching,
    error: preview.error,
    cancelled: preview.isPending && !preview.isFetching,
    select,
    retry: () => select(selection.name),
    cancel: () => void client.cancelQueries({ queryKey: ["preview"] }),
    pages: {
      loaded: !!branches.data,
      loading: branches.isFetching,
      error: branches.error,
      more: branches.hasNextPage,
      load: () => void branches.fetchNextPage({ cancelRefetch: false }),
      cancel: () => void client.cancelQueries({ queryKey: ["branches"] }),
    },
  };
}
