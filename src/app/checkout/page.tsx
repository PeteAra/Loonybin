import type { Metadata } from "next";
import { CheckoutForm } from "@/components/CheckoutForm";

export const metadata: Metadata = {
  title: "Checkout · The Loony'Bin",
  description: "Guest details for a stay at The Loony'Bin on Lake Minnewawa.",
};

export default function CheckoutPage() {
  return <CheckoutForm />;
}
