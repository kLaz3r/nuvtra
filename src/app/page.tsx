import { redirect } from "next/navigation";

export default function HomePage() {
  // Signed-in users and guests both land on the feed; guests get the
  // read-only experience with auth prompts for restricted actions.
  redirect("/feed");
}
