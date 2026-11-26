// React 18 exposes this runtime entry point but @types/react-dom omits its alias.
declare module "react-dom/server.browser" {
  export { renderToStaticMarkup } from "react-dom/server";
}
