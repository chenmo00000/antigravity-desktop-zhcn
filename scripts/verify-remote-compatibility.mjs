import { loadCompatibilityManifest } from "../src/lib/installation.mjs";
import {
  mergeCompatibilityManifests,
  verifyTrackedRemoteCompatibility,
} from "../src/lib/remote-compatibility.mjs";

const [localManifest, remoteDocument] = await Promise.all([
  loadCompatibilityManifest(),
  verifyTrackedRemoteCompatibility(),
]);
const localOnlyHashes = new Set(localManifest.targets
  .filter((target) => target.localOnly === true)
  .map((target) => target.appAsarSha256));
for (const target of remoteDocument.targets) {
  if (localOnlyHashes.has(target.appAsarSha256)) {
    throw new Error(`${target.appVersion} 需要新版工具，不能加入旧便携包可读取的远程清单。`);
  }
}
const merged = mergeCompatibilityManifests(localManifest, remoteDocument);
console.log(`远程兼容性签名验证通过：序号 ${remoteDocument.sequence}`);
console.log(`签名清单目标: ${remoteDocument.targets.length}`);
console.log(`合并后目标: ${merged.targets.length}`);
