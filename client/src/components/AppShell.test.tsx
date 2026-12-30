// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { Chat, User } from "@shared/schema";
import { AppShell } from "./AppShell";

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;

const user = { id: "u1", name: "Sam", grade: "6" } as User;
const chats = [
  { id: "c1", title: "Fractions", updatedAt: new Date() },
  { id: "c2", title: "Volcanoes", updatedAt: new Date() },
] as unknown as Chat[];

let root: Root;
let host: HTMLElement;

function render(props: Partial<Parameters<typeof AppShell>[0]> = {}) {
  // The sidebar's rename/delete dialog asks the server whether a parent PIN is needed.
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false, queryFn: async () => ({ required: false }) } },
  });
  act(() => {
    root.render(
      <QueryClientProvider client={queryClient}>
        <AppShell currentUser={user} onLogout={() => {}} {...props}>
          <p>page body</p>
        </AppShell>
      </QueryClientProvider>,
    );
  });
}

const byText = (scope: ParentNode, text: string) =>
  Array.from(scope.querySelectorAll<HTMLElement>("a,button")).filter((el) => el.textContent?.trim() === text);
const click = (el: Element) => act(() => el.dispatchEvent(new MouseEvent("click", { bubbles: true })));
const drawer = () => document.querySelector<HTMLElement>('[role="dialog"]');

beforeEach(() => {
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
});

afterEach(() => {
  act(() => root.unmount());
  document.body.innerHTML = "";
});

describe("AppShell", () => {
  it("shows the page and the links to each screen", () => {
    render();
    expect(host.textContent).toContain("page body");
    expect(byText(host, "Chat")[0].getAttribute("href")).toBe("/");
    expect(byText(host, "SOL practice")[0].getAttribute("href")).toBe("/sol-assessment");
    const game = byText(host, "Math Blast")[0];
    expect(game.getAttribute("href")).toBe("https://mmorrisj.github.io/MathBlast/");
    expect(game.getAttribute("target")).toBe("_blank");
    const profile = host.querySelector('a[href="/profile"]')!;
    expect(profile.textContent).toContain("Sam");
    expect(profile.textContent).toContain("Grade 6");
  });

  it("switches user from the sidebar", () => {
    const onLogout = vi.fn();
    render({ onLogout });
    click(byText(host, "Switch User")[0]);
    expect(onLogout).toHaveBeenCalledOnce();
  });

  it("keeps a very long name from widening the sidebar", () => {
    render({ currentUser: { ...user, name: "A".repeat(60) } as User });
    const name = Array.from(host.querySelectorAll("a[href='/profile'] *")).find(
      (el) => el.textContent === "A".repeat(60),
    )!;
    expect(name.className).toContain("truncate");
  });

  it("lists recent chats and opens the one that is clicked", () => {
    const onSelectChat = vi.fn();
    render({ chats, selectedChatId: "c1", onSelectChat });
    const row = byText(host, "Volcanoes")[0];
    expect(row.firstElementChild!.className).toContain("truncate");
    click(row);
    expect(onSelectChat).toHaveBeenCalledWith("c2");
    expect(byText(host, "Fractions")[0].getAttribute("aria-current")).toBe("page");
  });

  it("links New chat to the chat page when the page has no chat of its own", () => {
    render();
    expect(byText(host, "New chat")[0].getAttribute("href")).toBe("/");
  });

  it("calls onNewChat when the page supplies it", () => {
    const onNewChat = vi.fn();
    render({ onNewChat });
    click(byText(host, "New chat")[0]);
    expect(onNewChat).toHaveBeenCalledOnce();
  });

  it("keeps the slide-over menu closed until asked, and closes it on Escape", () => {
    render({ chats, onSelectChat: () => {} });
    expect(drawer()).toBeNull();
    click(host.querySelector('button[aria-label="Open menu"]')!);
    expect(drawer()).not.toBeNull();
    expect(byText(drawer()!, "Volcanoes")).toHaveLength(1);
    act(() => {
      document.activeElement!.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
    });
    expect(drawer()).toBeNull();
  });

  it("closes the slide-over menu after a chat is picked from it", () => {
    render({ chats, onSelectChat: () => {} });
    click(host.querySelector('button[aria-label="Open menu"]')!);
    click(byText(drawer()!, "Volcanoes")[0]);
    expect(drawer()).toBeNull();
  });

  it("has a close button in the slide-over menu, and none in the fixed sidebar", async () => {
    render();
    expect(host.querySelector('button[aria-label="Close menu"]')).toBeNull();
    click(host.querySelector('button[aria-label="Open menu"]')!);
    click(drawer()!.querySelector('button[aria-label="Close menu"]')!);
    expect(drawer()).toBeNull();
    // Focus goes back to the button that opened the menu, a moment after it closes.
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 20));
    });
    expect(document.activeElement?.getAttribute("aria-label")).toBe("Open menu");
  });

  it("gives every recent chat an options button", () => {
    render({ chats, onSelectChat: () => {} });
    const sidebar = host.querySelector("aside")!;
    for (const chat of chats) {
      expect(sidebar.querySelector(`button[aria-label="Options for ${chat.title}"]`)).not.toBeNull();
    }
  });
});
