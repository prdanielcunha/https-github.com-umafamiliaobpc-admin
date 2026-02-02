
"use client";

import dynamic from "next/dynamic";
import React from "react";

// Dynamically import App with ssr: false to prevent HashRouter hydration errors
const App = dynamic(() => import("../App"), { ssr: false });

export default function ClientWrapper() {
  return <App />;
}
