import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildYoutubeEmbedUrl,
  DEFAULT_INTRO_YOUTUBE_ID,
  DEFAULT_INTRO_YOUTUBE_SI,
  formatVideoTime,
  getYoutubeThumbnailCandidates,
} from './youtubeEmbed';

test('buildYoutubeEmbedUrl uses requested video ID and si parameter with YouTube controls disabled', () => {
  const url = buildYoutubeEmbedUrl(DEFAULT_INTRO_YOUTUBE_ID, { origin: 'http://localhost:3000' });
  const parsed = new URL(url);

  assert.equal(parsed.origin, 'https://www.youtube.com');
  assert.equal(parsed.pathname, `/embed/${DEFAULT_INTRO_YOUTUBE_ID}`);
  assert.equal(parsed.searchParams.get('si'), DEFAULT_INTRO_YOUTUBE_SI);
  assert.equal(parsed.searchParams.get('controls'), '0');
  assert.equal(parsed.searchParams.get('disablekb'), '1');
  assert.equal(parsed.searchParams.get('fs'), '0');
  assert.equal(parsed.searchParams.get('enablejsapi'), '1');
  assert.equal(parsed.searchParams.get('rel'), '0');
  assert.equal(parsed.searchParams.get('origin'), 'http://localhost:3000');
});

test('buildYoutubeEmbedUrl supports custom video IDs without injecting default si', () => {
  const url = buildYoutubeEmbedUrl('abc123XYZ', { controls: 1, autoplay: true });
  const parsed = new URL(url);

  assert.equal(parsed.pathname, '/embed/abc123XYZ');
  assert.equal(parsed.searchParams.get('si'), null);
  assert.equal(parsed.searchParams.get('controls'), '1');
  assert.equal(parsed.searchParams.get('autoplay'), '1');
});

test('getYoutubeThumbnailCandidates orders high-res YouTube thumbnail URLs with clean fallbacks', () => {
  const candidates = getYoutubeThumbnailCandidates(DEFAULT_INTRO_YOUTUBE_ID);
  assert.deepEqual(candidates, [
    'https://i.ytimg.com/vi/qEKDTRoVwlw/maxresdefault.jpg',
    'https://i.ytimg.com/vi/qEKDTRoVwlw/sddefault.jpg',
    'https://i.ytimg.com/vi/qEKDTRoVwlw/hqdefault.jpg',
  ]);
});

test('formatVideoTime formats elapsed and duration seconds cleanly', () => {
  assert.equal(formatVideoTime(0), '0:00');
  assert.equal(formatVideoTime(9), '0:09');
  assert.equal(formatVideoTime(65.8), '1:05');
  assert.equal(formatVideoTime(-3), '0:00');
});
