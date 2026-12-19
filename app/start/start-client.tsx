"use client";

// Everywhere else the tour is loaded when somebody opens it (`lazy-tour.tsx`).
// Here it is what the address is for: named with the page, its script and
// styles come with the rest instead of after them.
import "@/components/boks/onboarding/tour";

export { ReaderFeed } from "../boks-client";
