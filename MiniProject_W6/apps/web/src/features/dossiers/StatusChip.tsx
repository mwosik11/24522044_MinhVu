const LABEL = { open: 'Open', verified: 'Verified', closed: 'Closed' } as const;

/** Dossier status as a word; the chip colour only repeats what the word says (WCAG 1.4.1). */
export function StatusChip({ status }: { status: keyof typeof LABEL }) {
  return (
    <span className="chip" data-status={status}>
      {LABEL[status]}
    </span>
  );
}
