export class PendingSave {
  private save: (() => void) | null = null;

  flush = () => {
    this.save?.();
    this.save = null;
  };

  schedule(save: () => void) {
    this.save = save;
    const timer = setTimeout(this.flush, 400);
    return () => clearTimeout(timer);
  }
}
