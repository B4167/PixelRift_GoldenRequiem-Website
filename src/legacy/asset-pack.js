'use strict';
// Metadata stays in the manifest; binary resources are ordinary files.
const RIFT_PACK = {
  vfx: RiftAssets.group('vfx'),
  audio: RiftAssets.group('audio'),
  environment: Object.fromEntries(Object.entries(RiftAssets.group('environment')).map(([key, v]) => [key, v.src]))
};
