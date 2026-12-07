"use client";

import { fetchHelper } from "@/api/fetch";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { useLocale } from "@/lib/i18n";
import { matchesSearch } from "@/utils/arabicSearch";
import { useQuery } from "@tanstack/react-query";
import { Check, ChevronsUpDown, Loader2, Search } from "lucide-react";
import { useMemo, useState } from "react";

export type PickerStore = {
  id: number;
  name: any;
  logo?: string | null;
  cityId?: number | null;
  isMart?: boolean;
  isKiosk?: boolean;
};

const localName = (name: any, locale: string) =>
  typeof name === "string" ? name : name?.[locale] || name?.ar || name?.en || "";

/** Every store (light list), loaded once and shared by all pickers on the page. */
export function useAllStores(cityId?: number | null) {
  const { data, isLoading } = useQuery({
    queryKey: ["storesPicker", "all", cityId ?? null],
    queryFn: () =>
      fetchHelper({ endPoint: ["storesPicker"], params: { limit: -1, ...(cityId ? { cityId } : {}) }, isLocalized: false }),
    staleTime: 60_000
  });
  const stores: PickerStore[] = Array.isArray((data as any)?.data) ? (data as any).data : [];
  return { stores, isLoading };
}

/**
 * Searchable store picker: every store is listed, and typing matches any part
 * of the name in any Arabic spelling (الاسناوي = الأسناوي) or the store number.
 */
export function StorePicker({
  value,
  onChange,
  allOption,
  excludeIds,
  cityId,
  placeholder,
  disabled
}: {
  value: string;
  onChange: (value: string, store: PickerStore | null) => void;
  allOption?: { value: string; label: string };
  excludeIds?: Set<number>;
  cityId?: number | null;
  placeholder?: string;
  disabled?: boolean;
}) {
  const locale = useLocale();
  const isAr = locale === "ar";
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const { stores, isLoading } = useAllStores(cityId);

  const list = useMemo(() => {
    const available = excludeIds ? stores.filter(s => !excludeIds.has(s.id)) : stores;
    return search.trim() ? available.filter(s => matchesSearch(search, s.name, String(s.id))) : available;
  }, [stores, excludeIds, search]);

  const selected = stores.find(s => String(s.id) === value);
  const label =
    allOption && value === allOption.value
      ? allOption.label
      : selected
      ? `${localName(selected.name, locale)} — #${selected.id}`
      : value && isLoading
      ? `#${value}`
      : placeholder ?? (isAr ? "اختار مطعم" : "Pick a store");

  const pick = (next: string, store: PickerStore | null) => {
    onChange(next, store);
    setOpen(false);
    setSearch("");
  };

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button type="button" variant="outline" role="combobox" disabled={disabled} className="w-full justify-between font-normal">
          <span className={`truncate ${!selected && !(allOption && value === allOption.value) ? "text-muted-foreground" : ""}`}>{label}</span>
          <ChevronsUpDown className="ms-2 h-4 w-4 shrink-0 opacity-50" />
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-[--radix-popover-trigger-width] min-w-[260px] p-2" align="start">
        <div className="flex items-center gap-2 border-b pb-2">
          <Search className="h-4 w-4 shrink-0 text-muted-foreground" />
          <Input
            autoFocus
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder={isAr ? "اكتب جزء من اسم المطعم أو رقمه..." : "Part of the store name or its number..."}
            className="h-8 border-0 p-0 shadow-none focus-visible:ring-0"
          />
          {isLoading && <Loader2 className="h-4 w-4 shrink-0 animate-spin text-muted-foreground" />}
        </div>
        <div className="max-h-72 overflow-y-auto pt-1">
          {allOption && !search.trim() && (
            <button
              type="button"
              onClick={() => pick(allOption.value, null)}
              className="flex w-full items-center justify-between rounded px-2 py-1.5 text-start text-sm hover:bg-muted"
            >
              {allOption.label}
              {value === allOption.value && <Check className="h-4 w-4" />}
            </button>
          )}
          {list.map(store => (
            <button
              key={store.id}
              type="button"
              onClick={() => pick(String(store.id), store)}
              className="flex w-full items-center gap-2 rounded px-2 py-1.5 text-start text-sm hover:bg-muted"
            >
              {store.logo ? <img src={store.logo} alt="" className="h-6 w-6 shrink-0 rounded object-cover" /> : null}
              <span className="flex-1 truncate">{localName(store.name, locale)}</span>
              <span className="text-xs text-muted-foreground">#{store.id}</span>
              {String(store.id) === value && <Check className="h-4 w-4 shrink-0" />}
            </button>
          ))}
          {!isLoading && list.length === 0 && (
            <div className="py-3 text-center text-xs text-muted-foreground">{isAr ? "مفيش مطعم بالاسم ده" : "No matching stores"}</div>
          )}
        </div>
        {!isLoading && (
          <div className="border-t pt-1 text-[11px] text-muted-foreground">
            {isAr ? `${list.length} من ${stores.length} مطعم` : `${list.length} of ${stores.length} stores`}
          </div>
        )}
      </PopoverContent>
    </Popover>
  );
}
