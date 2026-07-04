import { render, screen } from "@testing-library/react";
import LandingPage from "@/app/page";

jest.mock("@/components/layout/api-status-badge", () => ({
  ApiStatusBadge: () => <span>API status</span>,
}));

describe("LandingPage", () => {
  it("renders the hero headline", () => {
    render(<LandingPage />);
    expect(
      screen.getByRole("heading", { name: /WhatsApp-first CRM for growing businesses/i }),
    ).toBeInTheDocument();
  });

  it("renders the start free trial CTA", () => {
    render(<LandingPage />);
    expect(screen.getByRole("link", { name: /start free trial/i })).toHaveAttribute("href", "/register");
  });
});
