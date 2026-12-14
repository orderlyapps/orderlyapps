import { afterEach, beforeEach, expect, test, vi } from "vite-plus/test";
import { act, cleanup, renderHook, waitFor } from "@testing-library/react";
import { useMapImage } from "../src/feature/territory/use-map-image.ts";

const { getPublicUrl, from } = vi.hoisted(() => {
  const getPublicUrl = vi.fn(() => ({
    data: { publicUrl: "https://example.com/storage/v1/object/public/map/image.png" },
  }));
  return { getPublicUrl, from: vi.fn(() => ({ getPublicUrl })) };
});

vi.mock("../src/database/supabase/context.ts", () => ({
  getSupabase: () => ({ storage: { from } }),
}));

const createObjectURL = vi.fn(() => "blob:map-image");
const revokeObjectURL = vi.fn();
const fetchImage = vi.fn<typeof fetch>();

beforeEach(() => {
  vi.clearAllMocks();
  vi.stubGlobal("fetch", fetchImage);
  vi.spyOn(URL, "createObjectURL").mockImplementation(createObjectURL);
  vi.spyOn(URL, "revokeObjectURL").mockImplementation(revokeObjectURL);
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

test("keeps existing web image URLs without accessing storage", () => {
  const { result } = renderHook(() => useMapImage("https://example.com/map.png"));
  expect(result.current).toEqual({ src: "https://example.com/map.png", error: false });
  expect(from).not.toHaveBeenCalled();
  expect(fetchImage).not.toHaveBeenCalled();
});

test("loads public map images without authentication and releases the object URL on close", async () => {
  const blob = new Blob(["image"], { type: "image/png" });
  fetchImage.mockResolvedValue(new Response(blob));
  const { result, unmount } = renderHook(() =>
    useMapImage("storage://map/congregation/map/image.png"),
  );
  await waitFor(() => expect(result.current.src).toBe("blob:map-image"));
  expect(from).toHaveBeenCalledWith("map");
  expect(getPublicUrl).toHaveBeenCalledWith("congregation/map/image.png");
  expect(fetchImage).toHaveBeenCalledWith(
    "https://example.com/storage/v1/object/public/map/image.png",
    { credentials: "omit", signal: expect.any(AbortSignal) },
  );
  expect(createObjectURL).toHaveBeenCalled();
  unmount();
  expect(revokeObjectURL).toHaveBeenCalledWith("blob:map-image");
});

test("surfaces HTTP failures without using the storage reference as an image URL", async () => {
  fetchImage.mockResolvedValue(new Response(null, { status: 404 }));
  const { result } = renderHook(() => useMapImage("storage://map/congregation/map/image.png"));
  await waitFor(() => expect(result.current.error).toBe(true));
  expect(result.current.src).toBeNull();
});

test("handles rejected downloads", async () => {
  fetchImage.mockRejectedValue(new Error("Network unavailable"));
  const { result } = renderHook(() => useMapImage("storage://map/congregation/map/image.png"));
  await waitFor(() => expect(result.current.error).toBe(true));
  expect(result.current.src).toBeNull();
});

test("ignores a download that finishes after the selected image changes", async () => {
  let resolve!: (value: Response) => void;
  fetchImage.mockReturnValue(
    new Promise((done) => {
      resolve = done;
    }),
  );
  const { result, rerender } = renderHook(({ url }) => useMapImage(url), {
    initialProps: { url: "storage://map/congregation/map/image.png" },
  });
  rerender({ url: "https://example.com/other.png" });
  await act(async () => {
    resolve(new Response(new Blob(["image"])));
  });
  expect(result.current.src).toBe("https://example.com/other.png");
  expect(createObjectURL).not.toHaveBeenCalled();
});

test("aborts a pending request when the preview closes", () => {
  fetchImage.mockReturnValue(new Promise(() => {}));
  const { unmount } = renderHook(() => useMapImage("storage://map/congregation/map/image.png"));
  const signal = fetchImage.mock.calls[0][1]?.signal;
  expect(signal?.aborted).toBe(false);
  unmount();
  expect(signal?.aborted).toBe(true);
});

test("aborts the previous request when the image URL changes", () => {
  fetchImage.mockReturnValue(new Promise(() => {}));
  const { result, rerender } = renderHook(({ url }) => useMapImage(url), {
    initialProps: { url: "storage://map/congregation/map/image.png" },
  });
  const signal = fetchImage.mock.calls[0][1]?.signal;
  rerender({ url: "https://example.com/other.png" });
  expect(signal?.aborted).toBe(true);
  expect(result.current).toEqual({ src: "https://example.com/other.png", error: false });
});

test("releases the previous image when selecting another image", async () => {
  fetchImage.mockResolvedValue(new Response(new Blob(["image"])));
  const { result, rerender } = renderHook(({ url }) => useMapImage(url), {
    initialProps: { url: "storage://map/congregation/map/image.png" },
  });
  await waitFor(() => expect(result.current.src).toBe("blob:map-image"));
  rerender({ url: "https://example.com/other.png" });
  expect(result.current.src).toBe("https://example.com/other.png");
  expect(revokeObjectURL).toHaveBeenCalledWith("blob:map-image");
});
