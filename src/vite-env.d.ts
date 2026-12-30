/// <reference types="vite/client" />

declare module '*.vert?raw' {
  const src: string;
  export default src;
}

declare module '*.frag?raw' {
  const src: string;
  export default src;
}

declare module '*.glsl?raw' {
  const src: string;
  export default src;
}

declare module '*.md?raw' {
  const src: string;
  export default src;
}
