import { useCallback, useEffect, useState } from "react";
import API, { requestError } from "./api";

export const signedIn = () => Boolean(localStorage.getItem("token"));
export const mine = (author) =>
  Boolean(author) && (author._id || author) === localStorage.getItem("userId");
export const date = (value, short = false) =>
  value && !Number.isNaN(Date.parse(value))
    ? new Date(value).toLocaleDateString("en-US", {
        month: short ? "short" : "long",
        day: "numeric",
        year: "numeric",
      })
    : "";
export const words = (text) => text?.trim().match(/\S+/g)?.length || 0;
export const minutes = (text) => Math.max(1, Math.round(words(text) / 200));
export const notify = (message) =>
  window.dispatchEvent(new CustomEvent("memoire-notice", { detail: message }));
export const likes = (p) => p.likesCount ?? p.likes?.length ?? 0;
export const comments = (p) => p.commentsCount ?? p.comments?.length ?? 0;
export const list = (data, key = "posts") =>
  Array.isArray(data) ? data : data?.[key] || [];

export function useResource(url) {
  const [state, setState] = useState({});
  const [version, setVersion] = useState(0);
  const retry = useCallback(() => setVersion((n) => n + 1), []);
  useEffect(() => {
    if(!url)return;
    const controller = new AbortController();
    // Let a discarded StrictMode render cancel before dispatch.
    Promise.resolve().then(async () => {
      if (controller.signal.aborted) return;
      try {
        const { data } = await API.get(url, { signal: controller.signal });
        if (!controller.signal.aborted) setState({ url, version, data });
      } catch (error) {
        if (!controller.signal.aborted)
          setState({
            url,
            version,
            error: requestError(error, "Couldn’t load this page."),
          });
      }
    });
    return () => controller.abort();
  }, [url, version]);
  const update = useCallback(
    (fn) => setState((prev) => ({ ...prev, data: fn(prev.data) })),
    [],
  );
  return state.url === url && state.version === version
    ? { ...state, retry, update }
    : { loading: true, retry, update };
}
