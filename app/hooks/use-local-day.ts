"use client";

import { useEffect, useState } from "react";
import { getTodayDateOnly } from "../lib/tasks";

export function useLocalDay() {
  const [day, setDay] = useState("");
  useEffect(() => {
    let timer: number;
    function refresh() {
      window.clearTimeout(timer);
      const now = new Date();
      setDay(getTodayDateOnly(now));
      const tomorrow = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
      timer = window.setTimeout(refresh, tomorrow.getTime() - now.getTime() + 100);
    }
    refresh();
    window.addEventListener("focus", refresh);
    return () => { window.clearTimeout(timer); window.removeEventListener("focus", refresh); };
  }, []);
  return day;
}
