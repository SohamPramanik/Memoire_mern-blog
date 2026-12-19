import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { ArrowLeft, ArrowUpRight, PenLine, Plus, Trash2 } from "lucide-react";
import { Button, State, Confirm, Tip, Skeleton, Badge } from "../components/UI";
import { Byline, Media, Gallery } from "../components/Stories";
import JourneyForm from "../components/JourneyForm";
import { useResource, date, minutes, mine, notify } from "../services/stories";
import API, { requestError, mediaUrl } from "../services/api";
import "./JourneyPage.css";

export default function JourneyPage() {
  const { id } = useParams(),
    nav = useNavigate();
  const { data, error, retry, loading, update } = useResource(
    "/journeys/" + id,
  );
  const [editing, edit] = useState(false),
    [deleting, ask] = useState(false),
    [busy, wait] = useState(false),
    [problem, report] = useState("");
  if (loading) return <Skeleton />;
  if (error || !data?.journey)
    return (
      <State title="Journey unavailable" error={error} retry={retry}>
        <Link className="link" to="/blogs">
          Back to Explore
        </Link>
      </State>
    );
  const { journey, moments = [] } = data;
  const owner = mine(journey.owner);
  const cover =
    journey.coverImage ||
    moments.find((p) => mediaUrl(p.media) && p.media?.type !== "video")?.media;
  async function remove() {
    wait(true);
    try {
      await API.delete("/journeys/" + id);
      nav("/profile", { replace: true });
      notify("Journey deleted. Its moments are now standalone.");
    } catch (err) {
      report(requestError(err, "Couldn’t delete this journey."));
      wait(false);
    }
  }
  return (
    <div className="wrap journey">
      <Link
        className="link"
        to={owner ? "/profile?view=journeys" : "/blogs?view=journeys"}
      >
        <ArrowLeft />
        {owner ? "My journeys" : "Explore journeys"}
      </Link>
      <div className="journey-lead">
        <header className="stack">
          <div className="row">
            <span className="kicker">Journey</span>
            {journey.isPublic === false && <Badge>Only me</Badge>}
          </div>
          <h1>{journey.title}</h1>
          {journey.description && <p>{journey.description}</p>}
          <Byline author={journey.owner}>
            {moments.length} {moments.length === 1 ? "moment" : "moments"} ·
            Started {date(journey.createdAt, true)}
          </Byline>
          {owner && (
            <div className="row">
              <Button to={"/create?journey=" + id}>
                <Plus />
                Add entry
              </Button>
              <Button kind="outline" onClick={() => edit(true)}>
                <PenLine />
                Edit journey
              </Button>
              <Tip label="Delete journey">
                <Button
                  kind="icon"
                  aria-label="Delete journey"
                  onClick={() => ask(true)}
                >
                  <Trash2 />
                </Button>
              </Tip>
            </div>
          )}
        </header>
        <figure>
          {cover ? (
            <Media media={cover} title={journey.title} eager />
          ) : (
            <img src="/hill.webp" alt="" />
          )}
        </figure>
      </div>
      {moments.length ? (
        <section className="timeline">
          <h2>Along the way</h2>
          <ol>
            {moments.map((post, i) => (
              <li key={post._id}>
                <span className="ordinal">
                  {String(i + 1).padStart(2, "0")}
                </span>
                <article className="entry-copy">
                  {post.locked ? (
                    <>
                      <small>{date(post.createdAt)}</small>
                      <h3>{post.title}</h3>
                      <Link className="link" to="/login">
                        Sign in to read beyond the latest three moments{" "}
                        <ArrowUpRight />
                      </Link>
                    </>
                  ) : (
                    <>
                      <Byline author={post.author}>
                        {date(post.createdAt)} · {minutes(post.content)} min
                        read
                      </Byline>
                      <h3>
                        <Link to={"/post/" + post._id}>{post.title}</Link>
                      </h3>
                      <p>{post.content}</p>
                      {mediaUrl(post.media) && <Gallery post={post} />}
                      <div className="between">
                        <Link className="link" to={"/post/" + post._id}>
                          Read moment <ArrowUpRight />
                        </Link>
                        {mine(post.author) && (
                          <Link className="link" to={"/edit/" + post._id}>
                            <PenLine />
                            Edit entry
                          </Link>
                        )}
                      </div>
                    </>
                  )}
                </article>
              </li>
            ))}
          </ol>
        </section>
      ) : (
        <State title="No moments yet">
          {owner && <p>Add the first entry to begin your timeline.</p>}
        </State>
      )}
      {editing && (
        <JourneyForm
          journey={journey}
          close={() => edit(false)}
          onSave={(next) =>
            update((old) => ({
              ...old,
              journey: { ...next, owner: journey.owner },
            }))
          }
        />
      )}
      {deleting && (
        <Confirm
          title="Delete this journey?"
          close={() => ask(false)}
          confirm="Delete journey"
          busy={busy}
          error={problem}
          action={remove}
        >
          The collection will be removed. Its moments will stay on your profile
          as standalone posts.
          {journey.isPublic === false ? " They will remain private." : ""}
        </Confirm>
      )}
    </div>
  );
}
