declare module 'pdf-parse' {
  function pdf(dataBuffer: Buffer): Promise<{ numpages: number; text: string }>;
  export default pdf;
}
