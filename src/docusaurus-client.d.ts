declare module '*.module.css' {
  const classes: { readonly [key: string]: string };
  export default classes;
}

declare module '@docusaurus/router' {
  export function useHistory(): {
    push(path: string): void;
  };
}

declare module '@docusaurus/useBaseUrl' {
  export default function useBaseUrl(url: string): string;
}

declare module '@docusaurus/useGlobalData' {
  export function usePluginData(pluginName: string, pluginId?: string): unknown;
}
