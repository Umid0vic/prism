const portable = document.documentElement.hasAttribute('data-portable') || location.protocol === 'file:'
export const href = (path: string) => (portable ? '#' + path : path)
export const route = () =>
  ((portable ? location.hash.slice(1).split('?')[0]! : location.pathname) || '/').replace(/\/$/, '') ||
  '/'
export function navigate(path: string) {
  if (portable) location.hash = path
  else {
    history.pushState(null, '', path)
    dispatchEvent(new PopStateEvent('popstate'))
  }
}
