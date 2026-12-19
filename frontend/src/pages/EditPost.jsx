import { useParams } from "react-router-dom";
import Editor from "../components/Editor";
import { useResource, mine } from "../services/stories";
import { Skeleton, State, Button } from "../components/UI";
export default function EditPost() {
  const { id } = useParams();
  const { data, loading, error, retry } = useResource("/posts/" + id);
  if (loading) return <Skeleton />;
  if (error || !mine(data?.author))
    return (
      <State
        title="Unable to edit this moment"
        error={error || "Only the author can edit this story."}
        retry={error ? retry : undefined}
      >
        <Button to="/profile">Back to profile</Button>
      </State>
    );
  return <Editor post={data} initialJourney={data.journey?._id || ""} />;
}
