"use client";
import * as React from "react";

/** Tools rendered at the end of every page header (search, notifications) — provided by the app shell. */
export const HeaderToolsContext = React.createContext<{ tools: React.ReactNode; buildingName: string | null }>({ tools: null, buildingName: null });
export const useHeaderTools = () => React.useContext(HeaderToolsContext);
