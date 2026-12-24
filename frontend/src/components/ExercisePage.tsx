import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { ArrowLeft } from "lucide-react";

interface ExercisePageProps {
  crumb: string;
  title: string;
  children: ReactNode;
}

export function ExercisePage({ crumb, title, children }: ExercisePageProps) {
  return (
    <div className="exercise-page">
      <Link to="/" className="exercise-back">
        <ArrowLeft className="icon" size={15} />
        Retour aux modules
      </Link>

      <p className="exercise-crumb">{crumb}</p>
      <h1 className="exercise-title">{title}</h1>
      {children}
    </div>
  );
}
