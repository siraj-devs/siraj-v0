/**
 * Opens the host screen in a new tab.
 * Call `reserveHostTab` synchronously inside the click, before any await,
 * so the browser still treats it as a user gesture.
 */
export function reserveHostTab(): Window | null {
  return window.open("about:blank", "_blank");
}

export function navigateHostTab(tab: Window | null, url: string) {
  if (tab && !tab.closed) {
    tab.opener = null;
    tab.location.replace(url);
    return;
  }
  window.open(url, "_blank", "noopener,noreferrer");
}

export function closeHostTab(tab: Window | null) {
  if (tab && !tab.closed) tab.close();
}
