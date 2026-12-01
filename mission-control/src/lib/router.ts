import { useEffect, useState } from "react";

/** Hash routes: "#/" is the station map, "#/revenue" opens the Revenue Bay, etc. */
export const useRoute = () => {
  const get = () => window.location.hash.replace(/^#\/?/, "").split("?")[0] || "";
  const [route, setRoute] = useState(get);
  useEffect(() => {
    const on = () => setRoute(get());
    window.addEventListener("hashchange", on);
    return () => window.removeEventListener("hashchange", on);
  }, []);
  return route;
};
export const go = (room: string) => {
  window.location.hash = room ? `/${room}` : "/";
};
