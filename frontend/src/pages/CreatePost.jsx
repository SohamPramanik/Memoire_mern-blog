import { useSearchParams } from "react-router-dom";
import Editor from "../components/Editor";
export default function CreatePost() {
  const [params] = useSearchParams();
  return <Editor initialJourney={params.get("journey") || ""} />;
}
