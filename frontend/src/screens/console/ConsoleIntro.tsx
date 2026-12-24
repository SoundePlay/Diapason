import { Link } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import { Help } from "./help/Help";

export function ConsoleIntro() {
  return (
    <>
      <Link to="/" className="exercise-back">
        <ArrowLeft className="icon" size={15} />
        Retour aux modules
      </Link>
      <p className="exercise-crumb">Console · Multipiste</p>
      <h1 className="exercise-title">Une petite table de mixage, comme une SQ6</h1>
      <div className="console-intro">
        <Help topic="table" label="Comment marche la table" />
      </div>
    </>
  );
}
