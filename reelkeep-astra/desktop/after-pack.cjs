// electron-builder needs Wine to stamp a Windows exe on Linux/Mac. This does the
// same in plain JavaScript, so the icon and names are right wherever it is built.
const fs = require('fs');
const path = require('path');

exports.default = async function afterPack(ctx) {
  if (ctx.electronPlatformName !== 'win32') return;
  const ResEdit = await import('resedit');
  const pngToIco = require('png-to-ico');
  const { productName, version } = ctx.packager.appInfo;
  const file = path.join(ctx.appOutDir, `${productName}.exe`);
  const exe = ResEdit.NtExecutable.from(fs.readFileSync(file));
  const res = ResEdit.NtExecutableResource.from(exe);
  const ico = ResEdit.Data.IconFile.from(await pngToIco(path.join(__dirname, 'build', 'icon.png')));
  const group = ResEdit.Resource.IconGroupEntry.fromEntries(res.entries)[0];
  ResEdit.Resource.IconGroupEntry.replaceIconsForResource(res.entries, group.id, group.lang, ico.icons.map((i) => i.data));
  const info = ResEdit.Resource.VersionInfo.fromEntries(res.entries)[0];
  const [a, b, c] = version.split('.').map(Number);
  info.setFileVersion(a, b, c, 0); info.setProductVersion(a, b, c, 0);
  const lang = info.getAllLanguagesForStringValues()[0];
  info.setStringValues(lang, { ProductName: productName, FileDescription: productName, CompanyName: 'Reelkeep', LegalCopyright: '', OriginalFilename: `${productName}.exe`, InternalName: productName });
  info.outputToResourceEntries(res.entries);
  res.outputResource(exe);
  fs.writeFileSync(file, Buffer.from(exe.generate()));
};
