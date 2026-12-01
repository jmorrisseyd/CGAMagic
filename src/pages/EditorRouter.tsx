import { Navigate, useParams } from "react-router-dom";
import { isLibraryId } from "../library";
import { getSet } from "../storage/sets";
import { Editor } from "./Editor";
import { GridEditor } from "./GridEditor";
import { MixGapEditor } from "./MixGapEditor";
import { MultiChoiceEditor } from "./MultiChoiceEditor";

/** Sends /edit/:setId to whichever authoring screen the set kind needs. */
export function EditorRouter() {
  const { setId } = useParams<{ setId: string }>();
  const set = setId ? getSet(setId) : undefined;
  if (!set) return <Navigate to="/" replace />;
  // Library sets are read-only; they're changed by copying them from the
  // home page, so an edit link to one just opens it to play.
  if (isLibraryId(set.id)) return <Navigate to={`/play/${set.id}`} replace />;

  switch (set.kind) {
    case "match":
      return <Editor />;
    case "grid":
      return <GridEditor />;
    case "multichoice":
      return <MultiChoiceEditor />;
    case "mixgap":
      return <MixGapEditor />;
    default:
      return <Navigate to="/" replace />;
  }
}
