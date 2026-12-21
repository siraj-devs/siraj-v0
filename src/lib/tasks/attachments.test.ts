import { describe, expect, it } from "bun:test";
import {
  normalizeTaskAttachment,
  taskAttachmentLabel,
  taskAttachmentPath,
} from "./attachments";

describe("normalizeTaskAttachment", () => {
  it("treats an empty link as no attachment", () => {
    expect(normalizeTaskAttachment("  ", "ignored")).toEqual({
      ok: true,
      value: { attachment_url: null, attachment_name: null },
    });
  });

  it("keeps http(s) links and refuses other schemes", () => {
    expect(
      normalizeTaskAttachment("https://drive.google.com/file/d/abc/view", ""),
    ).toEqual({
      ok: true,
      value: {
        attachment_url: "https://drive.google.com/file/d/abc/view",
        attachment_name: null,
      },
    });
    expect(normalizeTaskAttachment("javascript:alert(1)", null).ok).toBe(false);
    expect(normalizeTaskAttachment("not a url", null).ok).toBe(false);
  });
});

describe("taskAttachmentPath", () => {
  it("returns the object path for class-tasks uploads only", () => {
    expect(
      taskAttachmentPath(
        "http://127.0.0.1:54321/storage/v1/object/public/class-tasks/12/1700-abc.pdf",
      ),
    ).toBe("12/1700-abc.pdf");
    expect(
      taskAttachmentPath(
        "http://127.0.0.1:54321/storage/v1/object/public/courses/x.png",
      ),
    ).toBeNull();
    expect(
      taskAttachmentPath("https://drive.google.com/file/d/abc"),
    ).toBeNull();
  });
});

describe("taskAttachmentLabel", () => {
  it("prefers the file name, then names Drive, then the host", () => {
    expect(taskAttachmentLabel("https://x.test/a.pdf", "ورد.pdf")).toBe(
      "ورد.pdf",
    );
    expect(
      taskAttachmentLabel("https://drive.google.com/file/d/abc", null),
    ).toBe("ملف Google Drive");
    expect(taskAttachmentLabel("https://youtu.be/abc", null)).toBe(
      "فيديو YouTube",
    );
    expect(
      taskAttachmentLabel("https://www.youtube.com/watch?v=abc", null),
    ).toBe("فيديو YouTube");
    expect(taskAttachmentLabel("https://www.example.com/page", null)).toBe(
      "example.com",
    );
  });
});
