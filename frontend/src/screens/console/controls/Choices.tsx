interface ChoicesProps<T> {
  options: (readonly [label: string, value: T])[];
  value: T;
  disabled?: boolean;
  onPick: (value: T) => void;
}

export function Choices<T>({ options, value, disabled, onPick }: ChoicesProps<T>) {
  return options.map(([label, option]) => (
    <button
      key={label}
      type="button"
      className={`cs-in${value === option ? " active" : ""}`}
      aria-pressed={value === option}
      disabled={disabled}
      onClick={() => onPick(option)}
    >
      {label}
    </button>
  ));
}
