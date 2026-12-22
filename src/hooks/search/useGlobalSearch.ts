import { useEffect, useRef, useState } from "react";
import { searchWorkspace } from "../../apis/search/globalSearchApi";
import { normalizeSearchQuery } from "../../schemas/search/globalSearchSchema";
import type { SearchResults } from "../../types/search";

const empty: SearchResults = { projects: [], tasks: [] };
export function useGlobalSearch(
  query: string,
  revision: number,
  open: boolean,
  workspaceId: string,
) {
  const [retry, setRetry] = useState(0);
  const key = JSON.stringify([query, revision, retry, open, workspaceId]);
  const latest = useRef(0);
  const [state, setState] = useState({ key: "", data: empty, error: "" });
  const term = normalizeSearchQuery(query);
  useEffect(() => {
    const version = ++latest.current;
    if (!open || !term) return;
    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      void searchWorkspace(term, controller.signal, workspaceId)
        .then((data) => {
          if (!controller.signal.aborted && version === latest.current)
            setState({ key, data, error: "" });
        })
        .catch((error) => {
          if (!controller.signal.aborted && version === latest.current)
            setState({
              key,
              data: empty,
              error:
                error instanceof Error
                  ? error.message
                  : "Could not search. Try again.",
            });
        });
    }, 250);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [key, open, term, workspaceId]);
  return {
    key,
    term,
    data: open && !!term && state.key === key ? state.data : empty,
    error: open && !!term && state.key === key ? state.error : "",
    searching: open && !!term && state.key !== key,
    retry: () => setRetry((value) => value + 1),
  };
}
