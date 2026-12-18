export type MusicLinkCheck = { ok: true; url: string } | { ok: false; reason: 'not_https' | 'streaming_service' | 'invalid' };

/**
 * Streaming services whose links are web pages, not audio files, and whose terms forbid playing their audio outside
 * their own players (D-B1). Refused by host name before anything is fetched. A host matches itself and its subdomains.
 */
const STREAMING_HOSTS: readonly string[] = [
  'youtube.com',
  'youtu.be',
  'youtube-nocookie.com',
  'spotify.com',
  'spotify.link',
  'spoti.fi',
  'music.apple.com',
  'itunes.apple.com',
  'soundcloud.com',
  'snd.sc',
  'facebook.com',
  'fb.com',
  'fb.watch',
  'fb.me',
  // The services' file hosts: a link to one of these is a stream of their catalogue, not a file the person owns.
  'sndcdn.com',
  'scdn.co',
  'googlevideo.com',
];

const AUDIO_EXTENSIONS: readonly string[] = ['mp3', 'm4a', 'aac', 'wav'];
/** Android's player reads Ogg; iPhone's does not (D-B1). */
const ANDROID_ONLY_EXTENSIONS: readonly string[] = ['ogg'];

export type MusicLinkOptions = { allowOgg?: boolean };

function isStreamingHost(host: string): boolean {
  return STREAMING_HOSTS.some((blocked) => host === blocked || host.endsWith(`.${blocked}`));
}

/** The lower-case extension of the path's last part, or null. A query string or fragment is not part of the path. */
export function findLinkExtension(pathname: string): string | null {
  const last = pathname.slice(pathname.lastIndexOf('/') + 1);
  const dot = last.lastIndexOf('.');
  return dot > 0 && dot < last.length - 1 ? last.slice(dot + 1).toLowerCase() : null;
}

/**
 * Whether a typed link may be added as a track: `https` only (`http` is refused by iOS and Android), not a streaming
 * service, and a path that ends in an audio extension. Pure; the player's own load check is the final word.
 * Returns the trimmed link as typed, so what is saved is what the person pasted.
 */
export function checkMusicLink(input: string, options: MusicLinkOptions = {}): MusicLinkCheck {
  const text = input.trim();
  if (text === '' || /\s/.test(text)) return { ok: false, reason: 'invalid' };
  let url: URL;
  try {
    url = new URL(text);
  } catch {
    return { ok: false, reason: /^http:\/\//i.test(text) ? 'not_https' : 'invalid' };
  }
  if (url.protocol === 'http:') return { ok: false, reason: 'not_https' };
  if (url.protocol !== 'https:') return { ok: false, reason: 'invalid' };
  const host = url.hostname.toLowerCase().replace(/\.$/, '');
  if (host === '' || url.username !== '' || url.password !== '') return { ok: false, reason: 'invalid' };
  if (isStreamingHost(host)) return { ok: false, reason: 'streaming_service' };
  const extension = findLinkExtension(url.pathname);
  const allowed = options.allowOgg ? [...AUDIO_EXTENSIONS, ...ANDROID_ONLY_EXTENSIONS] : AUDIO_EXTENSIONS;
  if (extension === null || !allowed.includes(extension)) return { ok: false, reason: 'invalid' };
  return { ok: true, url: text };
}

/** A track title from a link: its last path part without the extension, decoded, or the host when there is none. */
export function titleFromMusicLink(link: string, maxLength: number): string {
  const url = new URL(link);
  const last = url.pathname.slice(url.pathname.lastIndexOf('/') + 1);
  let decoded = last;
  try {
    decoded = decodeURIComponent(last);
  } catch {
    // A stray % is kept as typed.
  }
  const dot = decoded.lastIndexOf('.');
  const name = (dot > 0 ? decoded.slice(0, dot) : decoded).trim();
  return (name === '' ? url.hostname : name).slice(0, maxLength);
}
