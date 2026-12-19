import { useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { Search, X, ArrowRight } from "lucide-react";
import { Button, Tabs, State, Skeleton } from "../components/UI";
import { StoryCard, JourneyCard } from "../components/Stories";
import { useResource, likes, list, signedIn } from "../services/stories";
import "./Blogs.css";

export default function Blogs() {
  const feed = useResource("/posts");
  const [params, setParams] = useSearchParams();
  const journeys = params.get("view") === "journeys";
  const directory = useResource(journeys ? "/journeys/public" : null);
  const source = journeys ? directory : feed;
  const [query, setQuery] = useState(""),
    [tag, setTag] = useState(""),
    [sort, setSort] = useState("latest"),
    [limit, more] = useState(8);
  const search = useRef();
  useEffect(() => {
    function focus(e) {
      if (
        e.key === "/" &&
        !e.ctrlKey &&
        !e.metaKey &&
        !e.altKey &&
        !e.target.matches("input,textarea,select")
      ) {
        e.preventDefault();
        search.current?.focus();
      }
    }
    window.addEventListener("keydown", focus);
    return () => window.removeEventListener("keydown", focus);
  }, []);
  const posts = useMemo(() => list(feed.data), [feed.data]);
  const tags = useMemo(
    () => [...new Set(posts.flatMap((p) => p.ai?.tags || []))].sort(),
    [posts],
  );
  const result = useMemo(() => {
    const term = query.trim().toLowerCase();
    const matches = (p) =>
      (!tag || p.ai?.tags?.includes(tag)) &&
      [
        p.title,
        p.author?.username,
        p.content,
        p.journey?.title,
        ...(p.ai?.tags || []),
      ]
        .join(" ")
        .toLowerCase()
        .includes(term);
    if (!journeys) {
      const rows = posts.filter(matches);
      return sort === "loved" ? rows.sort((a, b) => likes(b) - likes(a)) : rows;
    }
    const map = new Map();
    for (const p of posts) {
      const id = p.journey?._id;
      if (!id) continue;
      if (!map.has(id)) map.set(id, []);
      map.get(id).push(p);
    }
    const rows = list(directory.data, "journeys")
      .map((j) => ({ ...j, entries: map.get(j._id) || [] }))
      .filter(
        (j) =>
          matches({
            title: j.title,
            content: j.description,
            author: j.owner,
          }) || j.entries.some(matches),
      );
    return sort === "loved" ? rows.sort((a, b) => likes(b) - likes(a)) : rows;
  }, [directory.data, posts, journeys, query, tag, sort]);
  function filter(value) {
    setTag(value);
    more(8);
  }
  function clear() {
    setQuery("");
    filter("");
    search.current.focus();
  }
  function update(post) {
    feed.update((data) =>
      list(data).map((p) => (p._id === post._id ? post : p)),
    );
  }
  return (
    <div className="wrap section explore">
      <div className="discover">
        <h1>
          Explore <em>stories</em>
        </h1>
        <div className="search">
          <Search />
          <input
            ref={search}
            aria-label="Search moments and journeys"
            placeholder="Search stories, writers or topics"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              more(8);
            }}
            onKeyDown={(e) => {
              if (e.key === "Escape") clear();
            }}
          />
          {query ? (
            <button className="icon" onClick={clear} aria-label="Clear search">
              <X />
            </button>
          ) : (
            <kbd>/</kbd>
          )}
        </div>
      </div>
      <div className="between tools">
        <Tabs
          label="Story type"
          items={[
            ["moments", "Moments"],
            ["journeys", "Journeys"],
          ]}
          value={journeys ? "journeys" : "moments"}
          onChange={(v) => {
            setParams(v === "moments" ? {} : { view: v }, {
              preventScrollReset: true,
            });
            more(8);
          }}
        />
        <div className="row">
          {tags.length > 0 && (
            <select
              aria-label="Filter by topic"
              value={tag}
              onChange={(e) => filter(e.target.value)}
            >
              <option value="">All topics</option>
              {tags.map((t) => (
                <option key={t} value={t}>
                  #{t}
                </option>
              ))}
            </select>
          )}
          <select
            aria-label="Sort stories"
            value={sort}
            onChange={(e) => {
              setSort(e.target.value);
              more(8);
            }}
          >
            <option value="latest">Latest</option>
            <option value="loved">Most loved</option>
          </select>
        </div>
      </div>
      {source.loading ? (
        <Skeleton cards />
      ) : source.error ? (
        <State
          title="Couldn’t load stories"
          error={source.error}
          retry={source.retry}
        />
      ) : !result.length ? (
        <State
          title={
            query || tag
              ? "No stories match that search"
              : journeys
                ? "No journeys to show yet"
                : "The first page is yours"
          }
        >
          {query || tag ? (
            <Button onClick={clear}>Clear filters</Button>
          ) : (
            <Button
              to={
                signedIn()
                  ? journeys
                    ? "/create?journey=new"
                    : "/create"
                  : "/register"
              }
            >
              {journeys ? "Start a journey" : "Write a moment"}
            </Button>
          )}
        </State>
      ) : (
        <>
          <div className="grid">
            {result
              .slice(0, limit)
              .map((item) =>
                journeys ? (
                  <JourneyCard
                    key={item._id}
                    journey={item}
                    entries={item.entries}
                  />
                ) : (
                  <StoryCard
                    key={item._id}
                    post={item}
                    onChange={update}
                    tag={filter}
                  />
                ),
              )}
          </div>
          {result.length > limit && (
            <div className="load-more">
              <Button kind="outline" onClick={() => more((n) => n + 8)}>
                Show more {journeys ? "journeys" : "moments"} <ArrowRight />
              </Button>
            </div>
          )}
        </>
      )}
    </div>
  );
}
