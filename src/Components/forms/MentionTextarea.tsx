/**
 * @file MentionTextarea.tsx
 * @brief A text box that suggests people after "@".
 */

"use client";
import { useEffect, useId, useRef, useState } from "react";

import Avatar from "@/Components/shared/Avatar";
import { Textarea } from "@/Components/ui/textarea";
import { mentionBeingTyped } from "@/lib/mentions";
import { cn } from "@/lib/utils";

/** @brief A suggestion from /api/people. */
interface Person {
  username: string;
  name: string;
  image: string;
}

/**
 * @brief Everything a textarea accepts, except that `onChange` gets the text
 *   itself. Picking a suggestion changes it without an event.
 */
interface MentionTextareaProps
  extends Omit<React.ComponentProps<"textarea">, "value" | "onChange"> {
  value: string;
  onChange: (value: string) => void;
}

/** @brief How long typing has to pause before suggestions are loaded. */
const TYPING_PAUSE_MS = 150;

/**
 * @brief A text box that suggests people while a mention is typed.
 *
 * Arrow keys choose, Enter or Tab inserts, and Escape closes the list. Works
 * with React Hook Form's `field`.
 */
const MentionTextarea = ({
  value,
  onChange,
  onBlur,
  ref,
  ...props
}: MentionTextareaProps) => {
  const listId = useId();
  const box = useRef<HTMLTextAreaElement | null>(null);
  const [typed, setTyped] = useState<string | null>(null);
  const [people, setPeople] = useState<Person[]>([]);
  const [active, setActive] = useState(0);
  const isOpen = typed !== null && people.length > 0;

  useEffect(() => {
    if (typed === null) return;
    const request = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const response = await fetch(
          `/api/people?q=${encodeURIComponent(typed)}`,
          { signal: request.signal }
        );
        setPeople(response.ok ? await response.json() : []);
        setActive(0);
      } catch {
        // Typing continued, or offline: suggestions are only a help
      }
    }, TYPING_PAUSE_MS);
    return () => {
      clearTimeout(timer);
      request.abort();
    };
  }, [typed]);

  /** @brief Hides the suggestions. */
  const close = () => {
    setTyped(null);
    setPeople([]);
  };

  /**
   * @brief Opens or closes the suggestions, depending on the text before the
   *   cursor.
   */
  const lookForMention = ({ value, selectionStart }: HTMLTextAreaElement) => {
    const next = mentionBeingTyped(value.slice(0, selectionStart));
    if (next === null) close();
    else setTyped(next);
  };

  /**
   * @brief Puts the chosen username into the text, with the cursor behind it.
   */
  const pick = ({ username }: Person) => {
    const element = box.current!;
    const end = element.selectionStart;
    const start = end - typed!.length;
    const inserted = `${username} `;
    onChange(value.slice(0, start) + inserted + value.slice(end));
    close();
    // After React has put the new text in the box
    requestAnimationFrame(() => {
      element.focus();
      element.setSelectionRange(
        start + inserted.length,
        start + inserted.length
      );
    });
  };

  /** @brief Handles the keys that control the list, while it is open. */
  const onKeyDown = (event: React.KeyboardEvent) => {
    if (!isOpen) return;
    const step = { ArrowDown: 1, ArrowUp: -1 }[event.key];
    if (step) setActive((active + step + people.length) % people.length);
    else if (event.key === "Enter" || event.key === "Tab") pick(people[active]);
    else if (event.key === "Escape") close();
    else return;
    event.preventDefault();
  };

  return (
    <>
      <Textarea
        {...props}
        ref={(element) => {
          box.current = element;
          if (typeof ref === "function") ref(element);
          else if (ref) ref.current = element;
        }}
        value={value}
        onChange={(event) => {
          onChange(event.target.value);
          lookForMention(event.target);
        }}
        onKeyDown={onKeyDown}
        onBlur={(event) => {
          close();
          onBlur?.(event);
        }}
        aria-autocomplete="list"
        aria-controls={isOpen ? listId : undefined}
        aria-activedescendant={isOpen ? `${listId}-${active}` : undefined}
      />
      <span role="status" className="sr-only">
        {isOpen &&
          `${people.length} ${people.length === 1 ? "person" : "people"} found, use the arrow keys`}
      </span>
      {isOpen && (
        <ul
          id={listId}
          role="listbox"
          aria-label="People"
          className="mt-2 rounded-xl border bg-elevated p-1"
        >
          {people.map((person, index) => (
            <li
              key={person.username}
              id={`${listId}-${index}`}
              role="option"
              aria-selected={index === active}
              // Keeps the focus, and the cursor, in the text
              onMouseDown={(event) => event.preventDefault()}
              onClick={() => pick(person)}
              onMouseEnter={() => setActive(index)}
              className={cn(
                "flex h-12 cursor-pointer items-center gap-3 rounded-lg px-3",
                index === active && "bg-border"
              )}
            >
              <Avatar src={person.image} name={person.name} size={32} />
              <span className="min-w-0 text-sm leading-tight">
                <span className="block truncate font-semibold">
                  {person.name}
                </span>
                <span className="block truncate text-muted">
                  @{person.username}
                </span>
              </span>
            </li>
          ))}
        </ul>
      )}
    </>
  );
};

export default MentionTextarea;
