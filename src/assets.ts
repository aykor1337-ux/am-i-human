/// <reference types="vite/client" />

// Public assets need the project subpath when the game is hosted on Pages.
export const assetUrl = (path: string) => `${import.meta.env.BASE_URL}assets/${path.replace(/^\/+/, "")}`;
