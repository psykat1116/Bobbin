/**
 * @file SearchBar.tsx
 * @brief The search field on the Search and Communities pages.
 */

import Form from "next/form";
import { Search } from "lucide-react";

import { Input } from "@/Components/ui/input";
import { Button } from "@/Components/ui/button";

/**
 * @brief Searches by opening the page again with the text in `?q=`.
 *
 * @param props `action` is the page to open. `defaultValue` is the current
 *   search. `params` is what else to keep in the address.
 */
const SearchBar = ({
  action,
  label,
  defaultValue,
  params = {},
}: {
  action: string;
  label: string;
  defaultValue: string;
  params?: Record<string, string>;
}) => (
  <Form action={action} role="search" className="mb-6 flex gap-2 px-4 sm:px-0">
    {Object.entries(params).map(([name, value]) => (
      <input key={name} type="hidden" name={name} value={value} />
    ))}
    <div className="relative flex-1">
      <Search
        aria-hidden
        className="pointer-events-none absolute left-4 top-1/2 size-5 -translate-y-1/2 text-muted"
      />
      <Input
        key={defaultValue}
        type="search"
        name="q"
        aria-label={label}
        placeholder={label}
        defaultValue={defaultValue}
        className="rounded-full pl-12"
      />
    </div>
    <Button type="submit">Search</Button>
  </Form>
);

export default SearchBar;
