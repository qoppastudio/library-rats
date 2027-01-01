import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";

export function SwitchRow({
  id,
  checked,
  onChange,
  title,
  text,
}: {
  id: string;
  checked: boolean;
  onChange: (value: boolean) => void;
  title: string;
  text: string;
}) {
  return (
    <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 rounded-xl border p-3">
      <Label htmlFor={id} className="block cursor-pointer space-y-1">
        <span className="block font-medium">{title}</span>
        <span className="block text-sm font-normal text-muted-foreground">{text}</span>
      </Label>
      <Switch id={id} checked={checked} onCheckedChange={onChange} />
    </div>
  );
}
