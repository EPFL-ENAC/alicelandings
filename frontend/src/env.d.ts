/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_DATA_URL: string;
  readonly VITE_PARAMETERS_URL?: string;
  readonly VITE_STYLE_URL?: string;
}
