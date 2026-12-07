// Compatibility names preserve the original script order and combat code.
const GOLDEN_MEDIA = {
  images: Object.fromEntries(Object.entries(RiftAssets.group('images')).map(([key, v]) => [key, v.src])),
  audio: RIFT_PACK.audio,
  music: RiftAssets.url('music.main')
};
