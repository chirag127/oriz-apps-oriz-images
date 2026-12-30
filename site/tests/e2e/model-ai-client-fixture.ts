import { createOnDevice } from '@chirag127/oriz-ai';

declare global {
  interface Window {
    imagesModelFixture: { started: string[]; release: () => void };
  }
}

const started: string[] = [];
let release = () => {};
const hold = (id: string) => {
  const gate = Promise.withResolvers<void>();
  started.push(id);
  release = gate.resolve;
  return gate.promise;
};
window.imagesModelFixture = { started, release: () => release() };

const device = createOnDevice({
  transformers: async () => ({
    pipeline: async (_task, model) => {
      await hold(model);
      return async () => [];
    },
  }),
  tesseract: async () => ({
    createWorker: async (lang) => {
      await hold(lang);
      return { recognize: async () => ({ data: { text: 'synthetic text' } }), terminate: async () => undefined };
    },
  }),
});

export function getOnDevice() {
  return device;
}
