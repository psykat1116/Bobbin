/**
 * @file AccountTabs.tsx
 * @brief The tabs on profile and community pages.
 */

import type { TabItem } from "@/Constant/menu";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "../ui/tabs";

/**
 * @brief Shows one panel at a time. The first tab is open at the start.
 *
 * @param props `counts` and `panels` are keyed by the tab's value. A tab
 *   without a count shows none.
 */
const AccountTabs = ({
  tabs,
  counts = {},
  panels,
}: {
  tabs: TabItem[];
  counts?: Record<string, number>;
  panels: Record<string, React.ReactNode>;
}) => (
  <Tabs defaultValue={tabs[0].value} className="mt-8">
    <TabsList>
      {tabs.map(({ value, label, icon: Icon }) => (
        <TabsTrigger key={value} value={value}>
          <Icon aria-hidden className="size-4 max-xs:hidden" />
          {label}
          {value in counts && (
            <span className="tabular-nums text-muted">
              {counts[value].toLocaleString("en-US", { notation: "compact" })}
            </span>
          )}
        </TabsTrigger>
      ))}
    </TabsList>
    {tabs.map(({ value }) => (
      <TabsContent key={value} value={value} className="mt-6">
        {panels[value]}
      </TabsContent>
    ))}
  </Tabs>
);

export default AccountTabs;
