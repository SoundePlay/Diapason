import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import type { ModuleId } from "../api/types";
import { ScoreBadge } from "./ScoreBadge";

interface ExercisePageProps {
  moduleId: ModuleId;
  crumb: string;
  title: string;
  children: ReactNode;
}

export function ExercisePage({ moduleId, crumb, title, children }: ExercisePageProps) {
  return (
    <div className="exercise-page">
      <Link to="/" className="exercise-back">
        <ArrowLeft className="icon" size={15} />
        Retour aux modules
      </Link>

      <div className="exercise-header">
        <p className="exercise-crumb">{crumb}</p>
        <ScoreBadge moduleId={moduleId} />
      </div>
      <h1 className="exercise-title">{title}</h1>
      {children}
    </div>
  );
}
