import type { Metadata } from "next";
import { Suspense } from "react";
import { Spinner } from "@/components/ui";
import { BookRoom } from "./BookRoom";

export const metadata: Metadata = { title: "Book a Room" };

export default function BookPage() {
  return (
    <Suspense fallback={<Spinner />}>
      <BookRoom />
    </Suspense>
  );
}
