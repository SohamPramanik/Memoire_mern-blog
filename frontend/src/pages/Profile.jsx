import { useState, useEffect } from "react";
import { useSearchParams } from "react-router-dom";
import { PenLine, Plus } from "lucide-react";
import ProfileForm from "../components/ProfileForm";
import { useResource, likes, list, date } from "../services/stories";
import { Button, Avatar, Tabs, State, Skeleton } from "../components/UI";
import { StoryCard, JourneyCard } from "../components/Stories";
import JourneyForm from "../components/JourneyForm";
import "./Profile.css";

export default function Profile() {
  const profile = useResource("/auth/me"),
    user = profile.data?.user;
  const [editing, edit] = useState(false);
  useEffect(() => {
    if (
      user?.id &&
      localStorage.getItem("userId") === user.id &&
      localStorage.getItem("user") !== JSON.stringify(user)
    ) {
      localStorage.setItem("user", JSON.stringify(user));
      window.dispatchEvent(new Event("auth-change"));
    }
  }, [user]);
  const [params, set] = useSearchParams(),
    [creating, open] = useState(false);
  const tab = params.get("view") === "journeys" ? "journeys" : "moments";
  const moments = useResource("/posts/myposts"),
    collections = useResource("/journeys");
  if (profile.error || moments.error || collections.error)
    return (
      <State
        title="Couldn’t open your profile"
        error={profile.error || moments.error || collections.error}
        retry={() => {
          profile.retry();
          moments.retry();
          collections.retry();
        }}
      />
    );
  if (profile.loading || moments.loading || collections.loading)
    return <Skeleton />;
  const posts = list(moments.data),
    journeys = list(collections.data, "journeys");
  const solo = posts.filter((p) => !p.journey);
  const entries = new Map();
  for (const p of posts) {
    const id = p.journey?._id || p.journey;
    if (!entries.has(id)) entries.set(id, []);
    entries.get(id).push(p);
  }
  const first = posts.at(-1);
  const journeyButton = (
    <Button onClick={() => open(true)}>
      <Plus />
      Start a journey
    </Button>
  );
  const write = (
    <Button to="/create">
      <PenLine />
      Write a moment
    </Button>
  );
  return (
    <div className="wrap portfolio">
      <section className="identity">
        <div className="profile-cover" />
        <Avatar author={user} />
        <div className="profile-name">
          <h1>{user?.username || "My profile"}</h1>
          <Button kind="small outline" onClick={() => edit(true)}>
            <PenLine />
            Edit profile
          </Button>
          {user?.bio && <p>{user.bio}</p>}
          {first && (
            <p className="meta">Writing since {date(first.createdAt)}</p>
          )}
        </div>
        <div className="totals">
          {[
            [solo.length, "Moments"],
            [journeys.length, "Journeys"],
            [posts.reduce((n, p) => n + likes(p), 0), "Likes received"],
          ].map(([n, title]) => (
            <div key={title}>
              <strong>{n}</strong>
              {title}
            </div>
          ))}
        </div>
      </section>
      <div className="portfolio-bar between">
        <Tabs
          label="My writing"
          value={tab}
          items={[
            ["moments", "Moments"],
            ["journeys", "Journeys"],
          ]}
          onChange={(value) =>
            set({ view: value }, { preventScrollReset: true })
          }
        />
        {tab === "journeys" ? journeyButton : write}
      </div>
      {tab === "journeys" ? (
        journeys.length ? (
          <div className="grid">
            {journeys.map((j) => (
              <JourneyCard
                key={j._id}
                journey={j}
                entries={entries.get(j._id) || []}
                own
              />
            ))}
          </div>
        ) : (
          <State title="Make room for a longer story">
            <p>Start a journey to collect moments in a timeline.</p>
          </State>
        )
      ) : solo.length ? (
        <div className="grid">
          {solo.map((p) => (
            <StoryCard key={p._id} post={p} own />
          ))}
        </div>
      ) : (
        <State title="Your standalone moments will appear here">
          <p>
            Write about a place, a person, or a minute you wish you could hold
            on to.
          </p>
        </State>
      )}
      {editing && (
        <ProfileForm
          user={user}
          close={() => edit(false)}
          onSave={(next) => {
            profile.update(() => ({ user: next }));
            edit(false);
          }}
        />
      )}
      {creating && <JourneyForm close={() => open(false)} />}
    </div>
  );
}
