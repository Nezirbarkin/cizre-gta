declare module 'three/examples/jsm/libs/meshopt_simplifier.module.js' {
  export const MeshoptSimplifier: {
    ready: Promise<void>;
    /** Üçgen dizinlerini azaltır; [yeni dizinler, hata] döndürür. */
    simplify(dizin: Uint32Array, konumlar: Float32Array, adim: number, hedefAdet: number, hedefHata: number, bayraklar?: string[]): [Uint32Array, number];
  };
}
