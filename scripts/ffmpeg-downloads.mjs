const MAC_FFMPEG_RELEASE = 'https://github.com/eugeneware/ffmpeg-static/releases/download/b6.1.1';

const MAC_FFMPEG_ASSETS = {
  arm64: 'ffmpeg-darwin-arm64',
  x64: 'ffmpeg-darwin-x64',
};

// Build "essentials" do gyan.dev: o binário ffmpeg.exe é real (sem link
// simbólico), ao contrário do build "shared" do BtbN, cujo ffmpeg.exe é um
// link para bin/ffmpeg.exe que o Expand-Archive do PowerShell não resolve.
const WINDOWS_FFMPEG_ESSENTIALS_URL =
  'https://www.gyan.dev/ffmpeg/builds/ffmpeg-release-essentials.7z';

// Build "shared" do BtbN: mantido como fallback, mas o ffmpeg.exe é link
// simbólico e pode não sobreviver à extração no Windows.
const WINDOWS_FFMPEG_SHARED_URL =
  'https://github.com/BtbN/FFmpeg-Builds/releases/download/latest/ffmpeg-master-latest-win64-gpl-shared.zip';

export function getWindowsFfmpegSources() {
  return [
    { label: 'gyan.dev essentials', url: WINDOWS_FFMPEG_ESSENTIALS_URL, archiveType: '7z' },
    { label: 'BtbN GitHub Releases', url: WINDOWS_FFMPEG_SHARED_URL, archiveType: 'zip' },
  ];
}

export function getMacFfmpegUrl(arch) {
  if (!Object.hasOwn(MAC_FFMPEG_ASSETS, arch)) {
    throw new Error(`Unsupported macOS FFmpeg architecture: ${arch}`);
  }
  const asset = MAC_FFMPEG_ASSETS[arch];
  return `${MAC_FFMPEG_RELEASE}/${asset}`;
}
