import { afterEach, beforeEach, expect, test, vi } from "vite-plus/test";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import type { ReactNode } from "react";
import { MapImagePreview } from "../../../apps/proclaimer/src/content/pages/ministry/door-to-door/door-to-door-header/components/map-modal/components/map-image-preview/MapImagePreview.tsx";

const { image } = vi.hoisted(() => ({
  image: { src: "https://example.com/map.png" as string | null, error: false },
}));

vi.mock("@amodeo/proclaimer/feature/territory", () => ({ useMapImage: () => image }));
vi.mock("@amodeo/proclaimer/ui/components/layout/space/Space", () => ({ Space: () => null }));
vi.mock("@ionic/react", () => ({
  IonButton: ({ children, onClick }: { children: ReactNode; onClick: () => void }) => (
    <button onClick={onClick}>{children}</button>
  ),
  IonIcon: () => null,
}));
vi.mock("react-zoom-pan-pinch", () => ({
  TransformWrapper: ({ children }: { children: ReactNode }) => <div>{children}</div>,
  TransformComponent: ({ children }: { children: ReactNode }) => <div>{children}</div>,
}));

beforeEach(() => {
  image.src = "https://example.com/map.png";
  image.error = false;
});
afterEach(cleanup);

test.each(["https://example.com/map.png", "blob:map-image"])(
  "shows an error when %s cannot render",
  (src) => {
    image.src = src;
    render(<MapImagePreview url={src} on_dismiss={() => {}} />);
    fireEvent.error(screen.getByAltText(""));
    expect(screen.getByRole("alert").textContent).toContain("Unable to load map image");
  },
);

test("clears rendering errors when the resolved image source changes", () => {
  const { rerender } = render(
    <MapImagePreview url="https://example.com/map.png" on_dismiss={() => {}} />,
  );
  fireEvent.error(screen.getByAltText(""));
  expect(screen.getByRole("alert")).toBeTruthy();
  image.src = "https://example.com/other.png";
  rerender(<MapImagePreview url={image.src} on_dismiss={() => {}} />);
  expect(screen.queryByRole("alert")).toBeNull();
  expect(screen.getByAltText("").getAttribute("src")).toBe(image.src);
  image.src = "https://example.com/map.png";
  rerender(<MapImagePreview url={image.src} on_dismiss={() => {}} />);
  expect(screen.queryByRole("alert")).toBeNull();
  expect(screen.getByAltText("").getAttribute("src")).toBe(image.src);
});

test("shows loading and fetch errors before an image is available", () => {
  image.src = null;
  const { rerender } = render(
    <MapImagePreview url="storage://map/image.png" on_dismiss={() => {}} />,
  );
  expect(screen.getByRole("status").textContent).toContain("Loading map image");
  image.error = true;
  rerender(<MapImagePreview url="storage://map/image.png" on_dismiss={() => {}} />);
  expect(screen.getByRole("alert").textContent).toContain("Unable to load map image");
});
