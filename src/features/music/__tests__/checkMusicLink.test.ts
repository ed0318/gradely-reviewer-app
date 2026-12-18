import { describe, expect, it } from 'vitest';
import { checkMusicLink, titleFromMusicLink } from '../checkMusicLink';

describe('checkMusicLink', () => {
  it.each(['https://example.com/song.mp3', 'https://cdn.example.org/a/b/track.M4A', 'https://example.com/x.aac?token=1#t=30', 'https://example.com/song%20one.wav'])('accepts %s', (link) => {
    expect(checkMusicLink(link)).toEqual({ ok: true, url: link });
  });

  it('returns the link trimmed, as pasted', () => {
    expect(checkMusicLink('  https://example.com/song.mp3 \n')).toEqual({ ok: true, url: 'https://example.com/song.mp3' });
  });

  it('refuses http, which iOS and Android block', () => {
    expect(checkMusicLink('http://example.com/song.mp3')).toEqual({ ok: false, reason: 'not_https' });
    expect(checkMusicLink('HTTP://example.com/song.mp3')).toEqual({ ok: false, reason: 'not_https' });
  });

  it.each([
    'https://www.youtube.com/watch?v=abc.mp3',
    'https://youtu.be/abc',
    'https://music.youtube.com/watch?v=abc',
    'https://open.spotify.com/track/abc',
    'https://spotify.link/abc',
    'https://music.apple.com/ph/album/x/1',
    'https://soundcloud.com/a/b',
    'https://m.facebook.com/watch/?v=1',
    'https://fb.watch/abc',
  ])('refuses the streaming service %s by host', (link) => {
    expect(checkMusicLink(link)).toEqual({ ok: false, reason: 'streaming_service' });
  });

  it.each(['https://cf-media.sndcdn.com/abc.mp3', 'https://p.scdn.co/mp3-preview/abc.mp3', 'https://rr1---sn-abc.googlevideo.com/videoplayback/a.m4a', 'https://sndcdn.com/a.mp3'])(
    'refuses the streaming service file host %s',
    (link) => {
      expect(checkMusicLink(link)).toEqual({ ok: false, reason: 'streaming_service' });
    },
  );

  it('does not mistake a look-alike host for a streaming service', () => {
    expect(checkMusicLink('https://notyoutube.com/song.mp3')).toEqual({ ok: true, url: 'https://notyoutube.com/song.mp3' });
    expect(checkMusicLink('https://notsndcdn.com/song.mp3')).toMatchObject({ ok: true });
    expect(checkMusicLink('https://example.com/youtube.com/song.mp3')).toMatchObject({ ok: true });
  });

  it('refuses a page that is not an audio file', () => {
    for (const link of ['https://example.com/', 'https://example.com/page.html', 'https://example.com/song', 'https://example.com/song.mp3.exe', 'https://example.com/.mp3']) {
      expect(checkMusicLink(link)).toEqual({ ok: false, reason: 'invalid' });
    }
  });

  it('refuses text that is not a web address, other schemes and credentials in the link', () => {
    for (const link of ['', '   ', 'song.mp3', 'ftp://example.com/song.mp3', 'file:///song.mp3', 'javascript:alert(1)', 'https://user:pw@example.com/song.mp3', 'https://exa mple.com/a.mp3']) {
      expect(checkMusicLink(link)).toEqual({ ok: false, reason: 'invalid' });
    }
  });

  it('reads Ogg only where the phone plays it', () => {
    expect(checkMusicLink('https://example.com/song.ogg')).toEqual({ ok: false, reason: 'invalid' });
    expect(checkMusicLink('https://example.com/song.ogg', { allowOgg: true })).toMatchObject({ ok: true });
  });
});

describe('titleFromMusicLink', () => {
  it('is the last path part, decoded, without the extension', () => {
    expect(titleFromMusicLink('https://example.com/music/Study%20Mix.mp3?x=1', 120)).toBe('Study Mix');
  });

  it('falls back to the host when the path has no name, and cuts to the limit', () => {
    expect(titleFromMusicLink('https://example.com/.mp3', 120)).toBe('.mp3');
    expect(titleFromMusicLink(`https://example.com/${'a'.repeat(300)}.mp3`, 120)).toHaveLength(120);
  });

  it('keeps a stray percent sign as typed', () => {
    expect(titleFromMusicLink('https://example.com/100%.mp3', 120)).toBe('100%');
  });
});
