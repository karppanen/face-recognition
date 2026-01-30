"use client";
import FaceAttendance from "@/components/FaceAttendance";
import { SnackbarProvider } from "notistack";

export default function Home() {
  return (
    <div>
      <SnackbarProvider maxSnack={3} autoHideDuration={3000}>
        <FaceAttendance />
      </SnackbarProvider>
    </div>
  );
}
