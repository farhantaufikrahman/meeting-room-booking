import type { Metadata } from "next";
import { ManageRooms } from "./ManageRooms";

export const metadata: Metadata = { title: "Manage Rooms" };

export default function ManageRoomsPage() {
  return <ManageRooms />;
}
