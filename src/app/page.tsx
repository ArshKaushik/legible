import { redirect } from "next/navigation";

export default function Home() {
  // Becomes /jobs once the table lands in phase 3.
  redirect("/system");
}
