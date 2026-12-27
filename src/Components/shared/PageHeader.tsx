/**
 * @file PageHeader.tsx
 * @brief The heading of a page.
 */

/** @brief Shows the title of a page, and a line about it if needed. */
const PageHeader = ({
  title,
  description,
}: {
  title: string;
  description?: string;
}) => (
  <header className="mb-6 px-4 sm:px-0">
    <h1 className="text-2xl font-bold tracking-tight wrap-anywhere">{title}</h1>
    {description && <p className="mt-1 text-sm text-muted">{description}</p>}
  </header>
);

export default PageHeader;
