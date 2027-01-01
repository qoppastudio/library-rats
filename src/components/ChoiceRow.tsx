import { RadioGroupItem } from "@/components/ui/radio-group";

export function ChoiceRow({
  id,
  value,
  title,
  text,
}: {
  id: string;
  value: string;
  title: string;
  text: string;
}) {
  return (
    <label
      htmlFor={id}
      className="grid cursor-pointer grid-cols-[auto_minmax(0,1fr)] items-start gap-3 rounded-xl border p-3 has-[[data-state=checked]]:border-primary has-[[data-state=checked]]:bg-accent"
    >
      <RadioGroupItem id={id} value={value} className="mt-1" />
      <span>
        <span className="block font-medium">{title}</span>
        <span className="block text-sm text-muted-foreground">{text}</span>
      </span>
    </label>
  );
}
