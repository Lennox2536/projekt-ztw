import { createConsumer } from "@rails/actioncable";
import { useRef } from "react";

// One consumer per browser tab — created once, shared across the app.
// /cable is proxied to ws://backend:3000/cable by Vite in development.
let sharedConsumer: ReturnType<typeof createConsumer> | null = null;

function getConsumer() {
  if (!sharedConsumer) sharedConsumer = createConsumer("/cable");
  return sharedConsumer;
}

export function useActionCable() {
  const ref = useRef(getConsumer());
  return ref.current;
}
