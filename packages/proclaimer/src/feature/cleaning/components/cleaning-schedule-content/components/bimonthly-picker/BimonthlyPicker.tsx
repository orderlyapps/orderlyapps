import { Select } from "@amodeo/proclaimer/ui/components/inputs/select/Select";
import { format } from "date-fns";
import {
  formatDateToYyyyMmDd,
  getFirstMondayOfMonth,
  getLastMondayOfMonth,
  type MonthRange,
} from "../../../../utils/month-range.ts";

type BimonthlyPickerProps = {
  readonly value?: string;
  readonly onValueChange?: (value: MonthRange) => void;
  readonly label?: string;
};

type BimonthlyOption = {
  readonly value: string;
  readonly label: string;
  readonly range: MonthRange;
};

function getBimonthlyOptions(): BimonthlyOption[] {
  const now = new Date();
  const currentPairIndex = Math.floor(now.getMonth() / 2);
  const options: BimonthlyOption[] = [];

  for (let i = 0; i < 2; i++) {
    const pairIndex = currentPairIndex + i;
    const year = now.getFullYear() + Math.floor(pairIndex / 6);
    const monthIndex = (pairIndex % 6) * 2;

    const firstMonday = getFirstMondayOfMonth(year, monthIndex);
    const lastMonday = getLastMondayOfMonth(year, monthIndex + 1);

    const firstMonthName = format(new Date(year, monthIndex, 1), "MMM");
    const secondMonthName = format(new Date(year, monthIndex + 1, 1), "MMM");
    const yearSuffix = format(new Date(year, monthIndex, 1), " yyyy");

    const value = `${year}-${String(monthIndex + 1).padStart(2, "0")}`;
    const label = `${firstMonthName} – ${secondMonthName}${yearSuffix}${i === 0 ? " (Current)" : " (Next)"}`;

    options.push({
      value,
      label,
      range: {
        firstMonday: formatDateToYyyyMmDd(firstMonday),
        lastMonday: formatDateToYyyyMmDd(lastMonday),
      },
    });
  }

  return options;
}

export function BimonthlyPicker({ value, onValueChange, label }: BimonthlyPickerProps) {
  const options = getBimonthlyOptions();

  const handleChange = (selectedValue: string | string[] | null) => {
    if (!selectedValue || Array.isArray(selectedValue)) return;
    const option = options.find((o) => o.value === selectedValue);
    if (option) {
      onValueChange?.(option.range);
    }
  };

  const selectOptions = options.map(({ value, label }) => ({ value, label }));

  return (
    <Select
      label={label ?? "Select Period"}
      value={value ?? null}
      options={selectOptions}
      on_change={handleChange}
      interface_type="popover"
      placeholder="Select bimonthly period"
    />
  );
}
