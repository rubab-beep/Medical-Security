import { createContext, useContext } from "react";

export const ThemeContext = createContext({ dark: true, setDark: () => {} });

export function ThemeProvider({ children, value }) {
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme() {
  return useContext(ThemeContext);
}
