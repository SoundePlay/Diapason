import type { LucideIcon } from "lucide-react";

export function PanelButton({ active, icon: Icon, label, onClick }: { active: boolean; icon: LucideIcon; label: string; onClick: () => void }) {
  return (
    <button type="button" className={`panel-btn${active ? " active" : ""}`} onClick={onClick}>
      <Icon className="icon" size={16} />
      {label}
    </button>
  );
}
