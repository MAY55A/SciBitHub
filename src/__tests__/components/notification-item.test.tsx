import { describe, expect, it } from "vitest";
import { parseNotification } from "@/src/components/notifications/notification-item";
import { Notification } from "@/src/types/models";

describe("parseNotification", () => {
  it("links a forum topic title to the /forum-topics route", () => {
    const notification = {
      id: "n1",
      message_template: "{user.username} replied to your topic: {forum_topic.title} ↩ .",
      user: { id: "u1", username: "alice" },
      forum_topic: { id: "t42", title: "My topic" },
    } as unknown as Notification;

    const hrefs = (parseNotification(notification) as any[])
      .filter((part) => typeof part === "object" && part !== null && "props" in part)
      .map((part) => part.props.href);

    expect(hrefs).toContain("/forum-topics/t42");
  });
});
