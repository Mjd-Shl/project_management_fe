import { useEffect, useRef, useState } from "react";
import { searchUser } from "../../apis/search/globalSearchApi";
import type { SearchHistoryState } from "../../types/search";
import {
  clearRecentSearches,
  readRecentSearches,
  rememberSearch,
} from "../../services/search/recentSearches";

export function useSearchHistory(open: boolean, cycle: number, workspaceId: string) {
  const [state, setState] = useState<SearchHistoryState>({
    cycle: -1,
    userId: "",
    terms: [],
  });
  const owner = useRef<Promise<string | null> | null>(null);
  const user = useRef<string | null>(null);
  const requests = useRef(new Set<AbortController>());
  const session = useRef(0);
  const lookup = useRef(0);
  useEffect(() => {
    if (!open) return;
    const version = ++lookup.current;
    const account = session.current;
    const controller = new AbortController();
    const active = requests.current;
    active.add(controller);
    owner.current = searchUser(controller.signal)
      .then((id) => {
        if (controller.signal.aborted || account !== session.current || !id)
          return null;
        if (version === lookup.current) {
          user.current = id;
          setState({
            cycle,
            userId: id,
            terms: readRecentSearches(workspaceId, id),
          });
        }
        return id;
      })
      .catch(() => null)
      .finally(() => active.delete(controller));
    // Identity can finish after closing or reopening. A committed query is saved
    // under that request's user, without delaying navigation or replacing a newer history.
  }, [open, cycle, workspaceId]);
  useEffect(() => {
    const active = requests.current;
    const invalidate = () => {
      session.current++;
      lookup.current++;
      active.forEach((request) => request.abort());
    };
    const clear = () => {
      invalidate();
      if (user.current) clearRecentSearches(workspaceId, user.current);
      user.current = null;
      owner.current = null;
      setState({ cycle: -1, userId: "", terms: [] });
    };
    window.addEventListener("auth:signout", clear);
    return () => {
      invalidate();
      window.removeEventListener("auth:signout", clear);
    };
  }, [workspaceId]);
  function remember(term: string) {
    const account = session.current;
    void owner.current?.then((id) => {
      if (id && account === session.current) {
        const terms = rememberSearch(workspaceId, id, term);
        setState((previous) =>
          previous.userId === id ? { ...previous, terms } : previous,
        );
      }
    });
  }
  return {
    terms: state.cycle === cycle ? state.terms : [],
    remember,
    clear: () => {
      // Pending identity lookups must not restore history after an explicit clear.
      session.current++;
      lookup.current++;
      requests.current.forEach((request) => request.abort());
      if (user.current) clearRecentSearches(workspaceId, user.current);
      setState({ cycle, userId: user.current ?? "", terms: [] });
    },
  };
}
