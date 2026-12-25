interface FilePickProps {
  label: string;
  accept: string;
  disabled?: boolean;
  onPick: (file: File) => void;
}

export function FilePick({ label, accept, disabled, onPick }: FilePickProps) {
  return (
    <div className="own-tracks">
      <label className="btn-secondary">
        {label}
        <input
          type="file"
          accept={accept}
          disabled={disabled}
          onChange={(e) => {
            const file = e.target.files?.[0];
            e.target.value = "";
            if (file) onPick(file);
          }}
        />
      </label>
    </div>
  );
}
