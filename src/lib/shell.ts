import { useOutletContext } from 'react-router-dom';

export interface ShellContext {
  openSidebar: () => void;
}

export const useShell = () => useOutletContext<ShellContext>();
