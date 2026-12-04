const urls = import.meta.glob<string>('./assets/shark-city/*.png', { eager: true, query: '?url', import: 'default' });
const images = new Map<string, HTMLImageElement>();
let loading: Promise<unknown> | undefined;

export function loadSharkScenery() {
  loading ??= Promise.allSettled(Object.entries(urls).map(async ([path, url]) => {
    const image = new Image();
    image.src = url;
    await image.decode();
    images.set(path.slice(path.lastIndexOf('/') + 1, -4), image);
  }));
  return loading;
}

export function sharkScenery(name: string) {
  return images.get(name);
}
