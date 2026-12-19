import { useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowRight,
  PenLine,
  BookOpen,
  Route,
  ArrowUpRight,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import { Button, State, Skeleton, Tabs } from "../components/UI";
import { Spotlight, StoryCard } from "../components/Stories";
import { list, likes, signedIn, useResource } from "../services/stories";
import { DEMO_MOMENTS, STORY } from "./examples";
import "./Home.css";

function ReadingSample() {
  const [mode, setMode] = useState("journey"),
    [index, set] = useState(0);
  const entries = mode === "journey" ? STORY : DEMO_MOMENTS;
  const entry = entries[index];
  return (
    <section className="sample">
      <div className="wrap sample-grid">
        <div className="stack">
          <span className="kicker">Inside Memoire</span>
          <h2>
            {mode === "journey" ? "My College Journey" : "Moments from a life"}
          </h2>
          <Tabs
            label="Read an example"
            value={mode}
            items={[
              ["moment", "Sample moments"],
              ["journey", "Sample journey"],
            ]}
            onChange={(next) => {
              set(0);
              setMode(next);
            }}
          />
          <div className="row">
            <Button
              className="icon"
              kind="outline"
              aria-label="Previous example"
              disabled={!index}
              onClick={() => set(index - 1)}
            >
              <ChevronLeft />
            </Button>
            <span>
              {index + 1} of {entries.length}
            </span>
            <Button
              className="icon"
              kind="outline"
              aria-label="Next example"
              disabled={index === entries.length - 1}
              onClick={() => set(index + 1)}
            >
              <ChevronRight />
            </Button>
          </div>
        </div>
        <article className="stack" aria-live="polite">
          <small>
            {entry.date} · {entry.mood}
          </small>
          <h3>{entry.title}</h3>
          {[entry.body].flat().map((line) => (
            <p key={line}>{line}</p>
          ))}
        </article>
      </div>
    </section>
  );
}

export default function Home() {
  const feed = useResource("/posts");
  const visible = list(feed.data).filter((p) => !p.locked);
  const feature = visible
    .slice(0, 12)
    .reduce((best, p) => (!best || likes(p) > likes(best) ? p : best), null);
  const recent = visible.filter((p) => p !== feature).slice(0, 3);
  return (
    <>
      <section className="hero">
        <img
          src="/coast.webp"
          fetchPriority="high"
          alt="A writer overlooking the sea at sunset"
        />
        <div className="wrap">
          <div className="hero-copy">
            <span className="kicker">A place for personal stories</span>
            <h1>
              Small moments.
              <br />
              <em>Lasting stories.</em>
            </h1>
            <p>
              Capture a memory, tell a story, or weave a lifetime of moments
              into a journey.
            </p>
            <div className="row">
              <Button to={signedIn() ? "/create" : "/register"}>
                <PenLine />
                Start writing
              </Button>
              <Link to="/blogs" className="link">
                Explore stories <ArrowRight />
              </Link>
            </div>
          </div>
        </div>
      </section>
      <section aria-label="Ways to tell your story" className="wrap formats">
        <Link to="/blogs">
          <BookOpen />
          <h2>Moments</h2>
          <p>
            One memory, one story.
            <br />A little piece of life.
          </p>
          <span className="link">
            Read moments <ArrowUpRight />
          </span>
        </Link>
        <Link to="/blogs?view=journeys">
          <Route />
          <h2>Journeys</h2>
          <p>
            Connected moments that
            <br />
            unfold over time.
          </p>
          <span className="link">
            Explore journeys <ArrowUpRight />
          </span>
        </Link>
      </section>
      <section aria-label="Community stories" className="wrap community">
        {feed.loading ? (
          <Skeleton cards />
        ) : feed.error ? (
          <State
            error={feed.error}
            title="Couldn’t load community stories"
            retry={feed.retry}
          />
        ) : feature ? (
          <>
            <Spotlight post={feature} />
            {!!recent.length && (
              <>
                <div className="between">
                  <h2>Recent stories</h2>
                  <Link to="/blogs" className="link">
                    View all <ArrowRight />
                  </Link>
                </div>
                <div className={"grid " + (recent.length < 3 ? "pair" : "")}>
                  {recent.map((post) => (
                    <StoryCard
                      key={post._id}
                      post={post}
                      onChange={(next) =>
                        feed.update((data) =>
                          list(data).map((p) =>
                            p._id === post._id ? next : p,
                          ),
                        )
                      }
                    />
                  ))}
                </div>
              </>
            )}
          </>
        ) : (
          <State title="Be the first to share a moment">
            <Button to={signedIn() ? "/create" : "/register"}>
              Write a story
            </Button>
          </State>
        )}
      </section>
      <ReadingSample />
    </>
  );
}
