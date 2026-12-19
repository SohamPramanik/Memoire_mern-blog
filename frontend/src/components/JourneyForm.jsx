import { useState } from "react";
import { useNavigate } from "react-router-dom";
import API, { requestError } from "../services/api";
import { notify } from "../services/stories";
import { Modal, Button, Field, Alert } from "./UI";

export default function JourneyForm({ journey, close, onSave }) {
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [dirty, setDirty] = useState(false),
    [discard, setDiscard] = useState(false);
  function cancel() {
    if (!dirty || discard) close();
    else setDiscard(true);
  }
  async function save(e) {
    e.preventDefault();
    const fields = Object.fromEntries(new FormData(e.currentTarget));
    if (!fields.title.trim()) return setError("Give your journey a title.");
    fields.isPublic = fields.isPublic === "true";
    setBusy(true);
    setError("");
    try {
      const { data } = journey
        ? await API.put("/journeys/" + journey._id, fields)
        : await API.post("/journeys", fields);
      close();
      if (journey) onSave(data.journey);
      else navigate("/journeys/" + data.journey._id);
      notify(journey ? "Journey updated." : "Journey created.");
    } catch (err) {
      setError(requestError(err, "Couldn’t save your journey."));
    } finally {
      setBusy(false);
    }
  }
  return (
    <Modal
      title={journey ? "Edit journey" : "Start a journey"}
      close={cancel}
      busy={busy}
    >
      <form
        onSubmit={save}
        onChange={() => {
          setDirty(true);
          setDiscard(false);
        }}
        className="stack"
      >
        <Field
          name="title"
          label="Journey title"
          placeholder="Name this collection"
          required
          maxLength={100}
          defaultValue={journey?.title}
        />
        <Field
          as="textarea"
          name="description"
          label="Description (optional)"
          placeholder="What connects these moments?"
          maxLength={500}
          defaultValue={journey?.description}
        />
        <Field
          as="select"
          name="isPublic"
          label="Visibility"
          defaultValue={String(journey?.isPublic ?? true)}
          hint="A private journey hides all its moments. Making it public reveals only public entries."
        >
          <option value="true">Public</option>
          <option value="false">Only me</option>
        </Field>
        <Alert>
          {discard ? "Discard your changes to this journey?" : error}
        </Alert>
        <div className="row">
          <Button kind="outline" disabled={busy} onClick={cancel}>
            {discard ? "Discard" : "Cancel"}
          </Button>
          {discard ? (
            <Button onClick={() => setDiscard(false)}>Keep editing</Button>
          ) : (
            <Button type="submit" busy={busy}>
              {journey ? "Save changes" : "Create journey"}
            </Button>
          )}
        </div>
      </form>
    </Modal>
  );
}
